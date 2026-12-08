import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { PublicEnv } from '@/lib/env';
import type { Database } from './database.types';
import { COMMON_ERROR_CODES } from '@/domain/shared/errors';
import { mapAuthError } from './errors';
import { createSessionAwareFetch, type SessionRenewal } from './session-fetch';

export type AppSupabaseClient = SupabaseClient<Database>;

/** Se pide el cliente al usarlo, no al construir los repositorios: así el build no exige variables. */
export type GetSupabaseClient = () => AppSupabaseClient;

/** Renueva la entrada: la nueva llave, «sin señal» (se puede reintentar) o «sin sesión» (hay que volver a entrar). */
export const renewSession = async (auth: AppSupabaseClient['auth']): Promise<SessionRenewal> => {
  const { data, error } = await auth.refreshSession();
  if (data.session) return { token: data.session.access_token };
  if (error && mapAuthError(error).code === COMMON_ERROR_CODES.NETWORK_ERROR) return { network: true };
  return { signedOut: true };
};

/**
 * Cliente del navegador; guarda la sesión en cookies (SECURITY.md). Sus peticiones de datos nunca salen como anónimo:
 * si la entrada venció con la app en segundo plano, se renueva antes de enviarlas (`createSessionAwareFetch`).
 */
export const createSupabaseBrowserClient = (env: PublicEnv): AppSupabaseClient => {
  let client: AppSupabaseClient | null = null;
  const sessionFetch = createSessionAwareFetch({
    baseFetch: (input, init) => fetch(input, init),
    renew: () => (client ? renewSession(client.auth) : Promise.resolve({ signedOut: true })),
  });
  client = createBrowserClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    global: { fetch: sessionFetch },
  });
  return client;
};
