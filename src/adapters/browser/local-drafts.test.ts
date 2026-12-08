import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { emptyDraftData } from '@/domain/customer-draft';
import { localDate } from '@/domain/time';
import type { LocalCustomerDraft } from '@/repositories';
import { createIndexedDbLocalDrafts } from './local-drafts';

const ID = '7d1f3c1e-8f7b-4b8a-9d55-6f0e3c2a1b01';
const PAY = '7d1f3c1e-8f7b-4b8a-9d55-6f0e3c2a1b02';

const draft = (over: Partial<LocalCustomerDraft> = {}): LocalCustomerDraft => ({
  id: ID,
  ownerId: 'u1',
  editedAt: new Date('2026-12-08T15:00:00Z'),
  data: {
    ...emptyDraftData({ downPaymentId: PAY, method: 'transfer', today: localDate('2026-12-08') }),
    name: 'María',
  },
  syncedEditedAt: null,
  discarded: false,
  uploads: {},
  ...over,
});

const stores = (n: number) => ({ drafts: `test-drafts-${n}`, photos: `test-draft-photos-${n}` });

describe('clientes sin guardar en el teléfono (ronda 44)', () => {
  it('guarda, lee con sus fechas y lo borra', async () => {
    const local = createIndexedDbLocalDrafts(stores(1));
    await local.put(draft({ syncedEditedAt: new Date('2026-12-08T14:00:00Z') }));
    const [read] = await local.list();
    expect(read).toEqual(draft({ syncedEditedAt: new Date('2026-12-08T14:00:00Z') }));
    expect(await local.get(ID)).toEqual(read);
    await local.remove(ID);
    expect(await local.list()).toEqual([]);
  });

  it('sobrevive a cerrar la app (otra instancia lee lo mismo), fotos incluidas', async () => {
    await createIndexedDbLocalDrafts(stores(2)).put(draft());
    await createIndexedDbLocalDrafts(stores(2)).putPhoto({
      draftId: ID,
      photoId: 'f1',
      file: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }),
    });
    const reopened = createIndexedDbLocalDrafts(stores(2));
    expect((await reopened.list()).map((d) => d.data.name)).toEqual(['María']);
    const photo = await reopened.getPhoto('f1');
    expect(photo?.type).toBe('image/jpeg');
    expect([...new Uint8Array(await photo!.arrayBuffer())]).toEqual([1, 2, 3]);
  });

  it('borrar el cliente sin guardar borra también sus fotos; cerrar sesión borra todo', async () => {
    const local = createIndexedDbLocalDrafts(stores(3));
    await local.put(draft());
    await local.putPhoto({ draftId: ID, photoId: 'f1', file: new Blob(['a']) });
    await local.putPhoto({ draftId: 'otro', photoId: 'f2', file: new Blob(['b']) });
    await local.remove(ID);
    expect(await local.getPhoto('f1')).toBeNull();
    expect(await local.getPhoto('f2')).not.toBeNull();
    await local.put(draft());
    await local.clear();
    expect(await local.list()).toEqual([]);
    expect(await local.getPhoto('f2')).toBeNull();
  });

  it('actualiza en un solo paso: lee lo guardado y deja lo nuevo, o nada si no cambia', async () => {
    const local = createIndexedDbLocalDrafts(stores(6));
    await local.put(draft());
    const synced = new Date('2026-12-08T15:00:00Z');
    expect(
      await local.update(ID, (current) => current && { ...current, syncedEditedAt: synced }),
    ).toMatchObject({
      syncedEditedAt: synced,
    });
    expect(await local.update(ID, () => null)).toMatchObject({ syncedEditedAt: synced });
    expect(await local.update('nuevo', (current) => current)).toBeNull();
    expect((await local.list()).map((d) => d.id)).toEqual([ID]);
  });

  it('lo que otra versión dejó con otra forma se ignora', async () => {
    const local = createIndexedDbLocalDrafts(stores(4));
    await local.put(draft());
    await local.put({ ...draft(), id: 'roto', data: { version: 99 } as never });
    expect((await local.list()).map((d) => d.id)).toEqual([ID]);
  });

  it('si IndexedDB no responde, queda en memoria mientras la app siga abierta', async () => {
    const local = createIndexedDbLocalDrafts(stores(5), 0);
    await local.put(draft());
    expect((await local.list()).map((d) => d.id)).toEqual([ID]);
  });
});
