// Ronda 44 (ADR-0056, BR-CUS-18) · Clientes sin guardar: cada quien ve y borra solo los suyos, gana lo más nuevo, no se
// revive el de un cliente ya guardado y «Guardar cliente» lo borra en la misma transacción.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  asAnon,
  asUser,
  assertDatabaseReachable,
  createUser,
  inTransaction,
  pool,
  type Tx,
} from './helpers/db';

beforeAll(assertDatabaseReachable);
afterAll(() => pool.end());

type Outcome = { ok: true; rows: Record<string, unknown>[] } | { ok: false; code: string };

const call = (tx: Tx, user: string | null, sql: string, params: unknown[] = []) => {
  const run = async (): Promise<Outcome> => {
    await tx.query('savepoint fn');
    try {
      const { rows } = await tx.query(sql, params);
      await tx.query('release savepoint fn');
      return { ok: true, rows };
    } catch (error) {
      await tx.query('rollback to savepoint fn');
      const e = error as { message: string; code?: string };
      return { ok: false, code: e.code === '42501' ? '42501' : e.message.split(':')[0]! };
    }
  };
  return user === null ? asAnon(tx, run) : asUser(tx, user, run);
};

const saveDraft = (tx: Tx, user: string | null, id: string, data: object, editedAt: string) =>
  call(tx, user, 'select public.save_customer_draft($1, $2::jsonb, $3::timestamptz) as outcome', [
    id,
    JSON.stringify(data),
    editedAt,
  ]);

const drafts = (tx: Tx, user: string) =>
  call(tx, user, 'select id, data, edited_at from public.customer_draft order by edited_at desc');

describe('customer_draft (ronda 44)', () => {
  it('guarda, actualiza con lo más nuevo y no deja que algo viejo lo pise', async () => {
    await inTransaction(async (tx) => {
      const ana = await createUser(tx);
      const id = randomUUID();
      expect(await saveDraft(tx, ana, id, { name: 'María' }, '2026-12-08T10:00:00Z')).toEqual({
        ok: true,
        rows: [{ outcome: 'saved' }],
      });
      expect(await saveDraft(tx, ana, id, { name: 'María Gómez' }, '2026-12-08T10:05:00Z')).toEqual({
        ok: true,
        rows: [{ outcome: 'saved' }],
      });
      // Un equipo que estuvo sin señal sube algo escrito antes: no pisa lo más nuevo.
      expect(await saveDraft(tx, ana, id, { name: 'Mar' }, '2026-12-08T09:59:00Z')).toEqual({
        ok: true,
        rows: [{ outcome: 'stale' }],
      });
      const result = await drafts(tx, ana);
      expect(result.ok && result.rows.map((r) => r.data)).toEqual([{ name: 'María Gómez' }]);
    });
  });

  it('cada quien ve y descarta solo los suyos; anon no puede nada', async () => {
    await inTransaction(async (tx) => {
      const ana = await createUser(tx);
      const beto = await createUser(tx);
      const id = randomUUID();
      await saveDraft(tx, ana, id, { name: 'María' }, '2026-12-08T10:00:00Z');

      expect(await drafts(tx, beto)).toEqual({ ok: true, rows: [] });
      // Beto no puede escribir encima del de Ana (mismo id).
      expect(await saveDraft(tx, beto, id, { name: 'Otro' }, '2026-12-09T10:00:00Z')).toEqual({
        ok: true,
        rows: [{ outcome: 'stale' }],
      });
      expect(await call(tx, beto, 'delete from public.customer_draft where id = $1', [id])).toEqual({
        ok: true,
        rows: [],
      });
      const still = await drafts(tx, ana);
      expect(still.ok && still.rows.map((r) => r.data)).toEqual([{ name: 'María' }]);

      expect((await saveDraft(tx, null, randomUUID(), {}, '2026-12-08T10:00:00Z')).ok).toBe(false);
      expect((await call(tx, null, 'select * from public.customer_draft')).ok).toBe(false);

      // «Descartar»: Ana lo borra.
      await call(tx, ana, 'delete from public.customer_draft where id = $1', [id]);
      expect(await drafts(tx, ana)).toEqual({ ok: true, rows: [] });
    });
  });

  it('«Guardar cliente» lo borra en la misma transacción y después no se puede revivir', async () => {
    await inTransaction(async (tx) => {
      const ana = await createUser(tx);
      const id = randomUUID();
      await saveDraft(tx, ana, id, { name: 'María' }, '2026-12-08T10:00:00Z');
      const saved = await call(
        tx,
        ana,
        `select public.save_new_customer($1::jsonb, '[]'::jsonb, null, null) as id`,
        [JSON.stringify({ id, name: 'María Gómez' })],
      );
      expect(saved).toEqual({ ok: true, rows: [{ id }] });
      expect(await drafts(tx, ana)).toEqual({ ok: true, rows: [] });
      // Otro equipo que aún tenía el borrador lo sube tarde: no vuelve.
      expect(await saveDraft(tx, ana, id, { name: 'María' }, '2026-12-08T11:00:00Z')).toEqual({
        ok: true,
        rows: [{ outcome: 'customer' }],
      });
      expect(await drafts(tx, ana)).toEqual({ ok: true, rows: [] });
    });
  });

  it('un usuario inactivo no puede guardar borradores', async () => {
    await inTransaction(async (tx) => {
      const ana = await createUser(tx, { isActive: false });
      expect(await saveDraft(tx, ana, randomUUID(), {}, '2026-12-08T10:00:00Z')).toEqual({
        ok: false,
        code: 'FORBIDDEN',
      });
    });
  });
});
