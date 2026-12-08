/**
 * Cómo terminó el intento de renovar la entrada (la sesión de Supabase Auth):
 * - `token`: se renovó; es la nueva llave para reenviar la petición.
 * - `network`: no hubo señal para renovar; la sesión sigue en el teléfono y se puede reintentar.
 * - `signed_out`: ya no hay sesión (se cerró o la revocaron); hay que volver a entrar.
 */
export type SessionRenewal = { token: string } | { network: true } | { signedOut: true };

export type SessionAwareFetchDeps = {
  /** El `fetch` real. */
  baseFetch: typeof fetch;
  /** Renueva la sesión (en el navegador: `auth.refreshSession()`). */
  renew: () => Promise<SessionRenewal>;
};

/**
 * Lo que responde la base cuando no hay sesión: un 401 con la forma de error de PostgREST (`PGRST302`, «acceso
 * anónimo no permitido») y de Storage (`statusCode`), para que los adaptadores lo traduzcan a `SESSION_EXPIRED`.
 */
export const NO_SESSION_CODE = 'PGRST302';

const noSessionResponse = () =>
  new Response(
    JSON.stringify({
      code: NO_SESSION_CODE,
      details: null,
      hint: null,
      message: 'Sin sesión: no se envía la petición como anónimo',
      statusCode: '401',
      error: 'Unauthorized',
    }),
    { status: 401, headers: { 'Content-Type': 'application/json' } },
  );

/** Solo las peticiones de datos (PostgREST y Storage) exigen sesión; las de Auth pasan tal cual. */
const isDataRequest = (url: string): boolean => /\/(rest|storage)\/v1\//.test(url);

/** Sin sesión, supabase-js manda la llave pública como `Bearer`: la petición llegaría como anónimo. */
const isAnonymous = (headers: Headers): boolean => {
  const authorization = headers.get('Authorization');
  return !authorization || authorization === `Bearer ${headers.get('apikey')}`;
};

/** Un cuerpo de flujo (stream) se consume al enviarlo y no se puede reenviar. */
const canResend = (init: RequestInit | undefined): boolean =>
  !(typeof ReadableStream !== 'undefined' && init?.body instanceof ReadableStream);

const withToken = (init: RequestInit | undefined, headers: Headers, token: string): RequestInit => {
  const next = new Headers(headers);
  next.set('Authorization', `Bearer ${token}`);
  return { ...init, headers: next };
};

/**
 * 2026-12-08: `fetch` del cliente de Supabase que **nunca manda una petición de datos como anónimo**.
 *
 * La entrada dura 1 hora y se renueva sola, pero en el celular la renovación se pausa con la app en segundo plano
 * (pantalla bloqueada, cámara abierta). Si al volver la renovación falla, supabase-js manda la petición sin usuario y
 * la base responde 401 (`42501 permission denied` o `PGRST303 JWT expired`); antes eso se perdía sin aviso y el
 * colportor perdía el cliente que estaba creando. Ahora:
 * - si la petición iba a salir sin sesión, primero se renueva la entrada y se envía con ella;
 * - si la base rechaza la llave (401: vencida o reloj del teléfono adelantado), se renueva una vez y se reenvía;
 * - si no hay señal para renovar, falla como fallo de red (`NETWORK_ERROR`: «Vuelve a intentarlo», todo sigue escrito);
 * - si ya no hay sesión, responde 401 `PGRST302` sin enviar nada (`SESSION_EXPIRED`).
 * Reenviar no duplica: toda acción es idempotente (R4, AF-91). Varias peticiones a la vez comparten una sola renovación.
 */
export function createSessionAwareFetch({ baseFetch, renew }: SessionAwareFetchDeps): typeof fetch {
  let renewing: Promise<SessionRenewal> | null = null;
  const renewOnce = () => {
    renewing ??= renew().finally(() => {
      renewing = null;
    });
    return renewing;
  };

  return async (input, init) => {
    // Supabase llama con la URL como texto; una `Request` armada (no la usa) pasa sin cambios.
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : null;
    if (url === null || !isDataRequest(url)) return baseFetch(input, init);
    const headers = new Headers(init?.headers);

    if (isAnonymous(headers)) {
      const renewal = await renewOnce();
      if ('token' in renewal) return baseFetch(input, withToken(init, headers, renewal.token));
      if ('network' in renewal) throw new TypeError('Failed to fetch');
      return noSessionResponse();
    }

    const response = await baseFetch(input, init);
    if (response.status !== 401 || !canResend(init)) return response;
    const renewal = await renewOnce();
    if ('token' in renewal) return baseFetch(input, withToken(init, headers, renewal.token));
    if ('network' in renewal) throw new TypeError('Failed to fetch');
    return response;
  };
}
