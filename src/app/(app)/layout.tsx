'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useTransition, type ReactNode } from 'react';
import { useSession } from '@/features/auth';
import {
  NewCustomerGateProvider,
  useStartNewCustomer,
  type NewCustomerGateRoutes,
} from '@/features/customers';
import {
  AppShellProvider,
  BootScreen,
  InstallGate,
  PREFETCH_ROUTES,
  ROUTES,
  useClientSideLinks,
} from '@/features/shell';
import { RouteProgress } from '@/ui/atoms/RouteProgress';

/** Ronda 44: «Nuevo cliente» pregunta primero si hay clientes sin guardar. */
const GATE_ROUTES: NewCustomerGateRoutes = {
  newCustomer: ({ name, another }) =>
    another ? ROUTES.newCustomerAnother(name) : name ? ROUTES.newCustomerNamed(name) : ROUTES.newCustomer,
  continueDraft: ROUTES.continueCustomerDraft,
};

/** El armazón con el «Nuevo cliente» de la navegación que pregunta por los clientes sin guardar. */
function GatedShell({
  pathname,
  navigate,
  children,
}: {
  pathname: string;
  navigate: (href: string) => void;
  children: ReactNode;
}) {
  const start = useStartNewCustomer();
  const onNewCustomer = useCallback(() => start(), [start]);
  return (
    <AppShellProvider pathname={pathname} navigate={navigate} onNewCustomer={onNewCustomer}>
      {children}
    </AppShellProvider>
  );
}

/** Rutas de la app (HU-PAN-BASE-01): exigen sesión y dan a cada pantalla la navegación y el estado de conexión. */
export default function AppLayout({ children }: { children: ReactNode }) {
  const session = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const signedOut = session.status === 'signed_out' || session.status === 'expired';

  // R3 del alcance: sin sesión se va a Iniciar sesión (HU-PAN-BASE-02).
  useEffect(() => {
    if (signedOut) router.replace(ROUTES.signIn);
  }, [signedOut, router]);

  // #98: el cambio de pantalla va en una transición: mientras llega, la barra de progreso de arriba lo muestra.
  const [navigating, startNavigation] = useTransition();
  const navigate = useCallback((href: string) => startNavigation(() => router.push(href)), [router]);
  // 2026-11-25: todo enlace interno navega sin recargar la página (con la misma barra de progreso).
  useClientSideLinks(navigate);

  // #96: con sesión, se traen de fondo las pantallas de los módulos (cuando el navegador está libre). Se repite al
  // cambiar de pantalla y al volver a la app, porque lo traído vence a los 5 minutos. Así tocar un módulo no deja la
  // pantalla congelada esperando al servidor (en producción, 0,4–2 s por cambio).
  const signedIn = session.status === 'signed_in';
  useEffect(() => {
    if (!signedIn) return;
    const run = () => PREFETCH_ROUTES.forEach((href) => router.prefetch(href));
    const idle =
      typeof window.requestIdleCallback === 'function'
        ? window.requestIdleCallback(run, { timeout: 2000 })
        : window.setTimeout(run, 300);
    const onVisible = () => document.visibilityState === 'visible' && run();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [signedIn, router, pathname]);

  // Ronda 37: mientras se abre la sesión, la pantalla de arranque con el logo.
  if (session.status !== 'signed_in') return <BootScreen />;
  return (
    <NewCustomerGateProvider navigate={navigate} routes={GATE_ROUTES}>
      <GatedShell pathname={pathname} navigate={navigate}>
        <RouteProgress active={navigating} />
        {children}
        <InstallGate />
      </GatedShell>
    </NewCustomerGateProvider>
  );
}
