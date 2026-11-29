'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import { copy } from '@/copy/es';
import { DEFAULT_STOCKTAKE_SCOPE, STOCKTAKE_SCOPES, type StocktakeScope } from '@/domain/stocktake';
import { todayBogota } from '@/domain/time';
import { buildStocktakeMessage, StocktakeScreen, useStocktake } from '@/features/inventory';
import { ROUTES, ShellScreen, useAppShell } from '@/features/shell';
import { systemClock } from '@/lib/clock';
import { useToast } from '@/ui/molecules/Toast';

const t = copy.stocktake;
/** El alcance va en la URL (`?libros=religiosos`): «atrás» y recargar vuelven al mismo. Culturales no se escribe. */
const SCOPE_PARAM = 'libros';
const SCOPE_SLUGS: Record<StocktakeScope, string> = {
  cultural: 'culturales',
  religious: 'religiosos',
  all: 'todos',
};
const scopeFromSlug = (slug: string | null): StocktakeScope =>
  STOCKTAKE_SCOPES.find((scope) => SCOPE_SLUGS[scope] === slug) ?? DEFAULT_STOCKTAKE_SCOPE;

/** Contenedor de Hacer inventario (F-22, ADR-0053). Funciona sin conexión con lo último leído: se ve y se copia. */
function StocktakeRoute() {
  const shell = useAppShell();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const toast = useToast();
  const scope = scopeFromSlug(searchParams.get(SCOPE_PARAM));
  const stocktake = useStocktake(scope);
  const [today] = useState(() => todayBogota(systemClock));
  const view = stocktake.data;
  const canCopy = Boolean(view && view.rows.length > 0);

  const setScope = (next: StocktakeScope) => {
    const query = new URLSearchParams(searchParams.toString());
    if (next === DEFAULT_STOCKTAKE_SCOPE) query.delete(SCOPE_PARAM);
    else query.set(SCOPE_PARAM, SCOPE_SLUGS[next]);
    const text = query.toString();
    // Sin ir al servidor (también sin conexión); `useSearchParams` se entera igual.
    window.history.replaceState(null, '', text ? `${pathname}?${text}` : pathname);
  };

  const copySummary = async () => {
    if (!view) return;
    try {
      await navigator.clipboard.writeText(buildStocktakeMessage(view, scope, today));
      toast.show({ message: t.copied, tone: 'success' });
    } catch {
      toast.show({ message: t.copyFailed, tone: 'error' });
    }
  };

  const copiesHref = useMemo(
    () => (titleName: string) => `${ROUTES.copies}?${new URLSearchParams({ q: titleName }).toString()}`,
    [],
  );

  return (
    <ShellScreen
      nav={{
        ...shell.nav,
        fab: { icon: 'copy', label: t.copySummary, onClick: () => void copySummary(), disabled: !canCopy },
      }}
    >
      <StocktakeScreen
        view={view}
        loading={stocktake.isPending}
        error={stocktake.isError}
        onRetry={() => void stocktake.refetch()}
        scope={scope}
        onScopeChange={setScope}
        onCopySummary={() => void copySummary()}
        copiesHref={copiesHref}
        flaggedHref={`${ROUTES.inventory}?por-resolver`}
        banner={shell.offlineBanner}
      />
    </ShellScreen>
  );
}

export default function StocktakePage() {
  return (
    <Suspense>
      <StocktakeRoute />
    </Suspense>
  );
}
