// 2026-12-08 · «Guardar cliente» cargaba, se apagaba y no decía nada: la entrada había vencido con la app en segundo
// plano, la renovación falló y supabase-js mandó el guardado como anónimo (42501). Ahora se renueva antes de enviar y,
// si no se puede, la acción devuelve un error con aviso; nunca se pierde en silencio.
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AppSupabaseClient } from '@/adapters/supabase/client';
import { renewSession } from '@/adapters/supabase/client';
import { createSupabaseCustomerRepository } from '@/adapters/supabase/customer-repository';
import { createSessionAwareFetch } from '@/adapters/supabase/session-fetch';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/adapters/supabase/database.types';
import type { NewCustomerDraft } from '@/domain/new-customer';
import { saveNewCustomer } from '@/features/customers/use-cases/customer-data';
import { createUser } from '../../scripts/lib/create-user';
import { fakeConnectivity } from '../support/fake-connectivity';
import { adminClient, anonClient, localApi, uniqueEmail } from './helpers/local-supabase';

const DB_URL = process.env.SUPABASE_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const pool = new pg.Pool({ connectionString: DB_URL, max: 2 });
const admin = adminClient();
const password = 'clave-local-123';
let owner: string;
let signedIn: AppSupabaseClient;

beforeAll(async () => {
  const email = uniqueEmail('sesion-vencida');
  owner = (await createUser(admin, { email, fullName: 'Sesión vencida', password })).userId;
  signedIn = anonClient();
  const { error } = await signedIn.auth.signInWithPassword({ email, password });
  if (error) throw error;
});

afterAll(async () => {
  await pool.query('delete from public.customer where owner_id = $1', [owner]);
  await admin.auth.admin.deleteUser(owner);
  await pool.end();
});

const draft = (): NewCustomerDraft => ({
  id: randomUUID(),
  name: 'Cliente de prueba',
  phone: '',
  address: '',
  info: '',
  avatarEmoji: null,
  location: null,
  books: [],
  downPayment: null,
  plan: [],
});

const save = (client: AppSupabaseClient, value: NewCustomerDraft) =>
  saveNewCustomer(
    { customers: createSupabaseCustomerRepository(() => client), connectivity: fakeConnectivity() },
    value,
  );

/** Un cliente como el de la app: sus peticiones de datos nunca salen como anónimo. */
const sessionAwareClient = (): AppSupabaseClient => {
  const { url, anonKey } = localApi();
  let client: AppSupabaseClient | null = null;
  const sessionFetch = createSessionAwareFetch({
    baseFetch: (input, init) => fetch(input, init),
    renew: () => (client ? renewSession(client.auth) : Promise.resolve({ signedOut: true })),
  });
  client = createClient<Database>(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: sessionFetch },
  });
  return client;
};

describe('guardar sin sesión (2026-12-08)', () => {
  it('antes del arreglo la base responde 42501; ahora la acción lo devuelve como UNEXPECTED, sin lanzar', async () => {
    const result = await save(anonClient(), draft());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('UNEXPECTED');
  });

  it('el cliente de la app sin sesión no envía nada y devuelve SESSION_EXPIRED', async () => {
    const value = draft();
    const result = await save(sessionAwareClient(), value);
    expect(result).toEqual({ ok: false, error: { code: 'SESSION_EXPIRED', retryable: false } });
    const { rowCount } = await pool.query('select 1 from public.customer where id = $1', [value.id]);
    expect(rowCount).toBe(0);
  });

  it('si la petición iba a salir como anónimo, renueva la entrada con Supabase Auth y guarda', async () => {
    const { url, anonKey } = localApi();
    const value = draft();
    const sessionFetch = createSessionAwareFetch({
      baseFetch: (input, init) => fetch(input, init),
      renew: () => renewSession(signedIn.auth),
    });
    const response = await sessionFetch(`${url}/rest/v1/rpc/save_new_customer`, {
      method: 'POST',
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_customer: { id: value.id, name: value.name },
        p_books: [],
        p_down: null,
        p_plan: null,
      }),
    });
    expect(response.status).toBe(200);
    const { rows } = await pool.query('select owner_id from public.customer where id = $1', [value.id]);
    expect(rows).toEqual([{ owner_id: owner }]);
  });
});
