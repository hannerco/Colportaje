import { describe, expect, it, vi } from 'vitest';
import { createSessionAwareFetch, NO_SESSION_CODE, type SessionRenewal } from './session-fetch';

const ANON = 'llave-publica';
const OLD = 'token-vencido';
const NEW = 'token-nuevo';
const RPC = 'https://x.supabase.co/rest/v1/rpc/save_new_customer';
const body = JSON.stringify({ p_customer: { id: 'c1' } });

const init = (token: string | null): RequestInit => ({
  method: 'POST',
  body,
  headers: { apikey: ANON, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
});

const ok = () => new Response('{}', { status: 200 });
const unauthorized = (code: string) => new Response(JSON.stringify({ code }), { status: 401 });

const authOf = (call: unknown[]) => new Headers((call[1] as RequestInit).headers).get('Authorization');

const setup = (responses: Response[], renewal: SessionRenewal) => {
  const baseFetch = vi.fn<typeof fetch>(async () => responses.shift() ?? ok());
  const renew = vi.fn(async () => renewal);
  return { baseFetch, renew, fetch: createSessionAwareFetch({ baseFetch, renew }) };
};

describe('createSessionAwareFetch (2026-12-08: «Guardar cliente» sin sesión)', () => {
  it('con sesión válida envía la petición tal cual, sin renovar', async () => {
    const { fetch, baseFetch, renew } = setup([], { token: NEW });
    expect((await fetch(RPC, init(OLD))).status).toBe(200);
    expect(baseFetch).toHaveBeenCalledTimes(1);
    expect(renew).not.toHaveBeenCalled();
  });

  it('nunca envía una petición de datos como anónimo: primero renueva y la manda con la nueva llave', async () => {
    const { fetch, baseFetch, renew } = setup([], { token: NEW });
    expect((await fetch(RPC, init(ANON))).status).toBe(200);
    expect(renew).toHaveBeenCalledTimes(1);
    expect(baseFetch).toHaveBeenCalledTimes(1);
    expect(authOf(baseFetch.mock.calls[0]!)).toBe(`Bearer ${NEW}`);
    expect((baseFetch.mock.calls[0]![1] as RequestInit).body).toBe(body);
  });

  it('sin señal para renovar falla como fallo de red (NETWORK_ERROR: se puede reintentar) y no envía nada', async () => {
    const { fetch, baseFetch } = setup([], { network: true });
    await expect(fetch(RPC, init(ANON))).rejects.toThrow(TypeError);
    expect(baseFetch).not.toHaveBeenCalled();
  });

  it('sin sesión responde 401 PGRST302 sin enviar nada (SESSION_EXPIRED)', async () => {
    const { fetch, baseFetch } = setup([], { signedOut: true });
    const response = await fetch(RPC, init(null));
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ code: NO_SESSION_CODE, statusCode: '401' });
    expect(baseFetch).not.toHaveBeenCalled();
  });

  it('si la base rechaza la llave (vencida), renueva una vez y reenvía la misma petición', async () => {
    const { fetch, baseFetch, renew } = setup([unauthorized('PGRST303')], { token: NEW });
    expect((await fetch(RPC, init(OLD))).status).toBe(200);
    expect(renew).toHaveBeenCalledTimes(1);
    expect(baseFetch).toHaveBeenCalledTimes(2);
    expect(authOf(baseFetch.mock.calls[1]!)).toBe(`Bearer ${NEW}`);
  });

  it('reenvía solo una vez: si vuelve a rechazarla, devuelve ese 401', async () => {
    const { fetch, baseFetch } = setup([unauthorized('PGRST303'), unauthorized('PGRST303')], { token: NEW });
    expect((await fetch(RPC, init(OLD))).status).toBe(401);
    expect(baseFetch).toHaveBeenCalledTimes(2);
  });

  it('si la llave fue rechazada y no hay señal para renovar, es un fallo de red', async () => {
    const { fetch } = setup([unauthorized('PGRST303')], { network: true });
    await expect(fetch(RPC, init(OLD))).rejects.toThrow(TypeError);
  });

  it('Storage también exige sesión', async () => {
    const { fetch, renew } = setup([], { token: NEW });
    await fetch('https://x.supabase.co/storage/v1/object/photos/a.webp', init(ANON));
    expect(renew).toHaveBeenCalledTimes(1);
  });

  it('las peticiones de Auth (renovar, entrar) pasan sin tocarse', async () => {
    const { fetch, baseFetch, renew } = setup([unauthorized('x')], { token: NEW });
    const response = await fetch('https://x.supabase.co/auth/v1/token?grant_type=refresh_token', init(ANON));
    expect(response.status).toBe(401);
    expect(renew).not.toHaveBeenCalled();
    expect(baseFetch).toHaveBeenCalledTimes(1);
  });

  it('varias peticiones sin sesión a la vez comparten una sola renovación', async () => {
    let resolve!: (value: SessionRenewal) => void;
    const renew = vi.fn(() => new Promise<SessionRenewal>((r) => (resolve = r)));
    const baseFetch = vi.fn<typeof fetch>(async () => ok());
    const fetch = createSessionAwareFetch({ baseFetch, renew });
    const pending = [fetch(RPC, init(ANON)), fetch(RPC, init(ANON))];
    resolve({ token: NEW });
    await Promise.all(pending);
    expect(renew).toHaveBeenCalledTimes(1);
    expect(baseFetch).toHaveBeenCalledTimes(2);
  });
});
