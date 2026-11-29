// Hacer inventario: el cuadre con el líder (F-22, BR-COPY-14, BR-GOAL-04/05/07, ADR-0053 rondas 39 y 42).
// Todo se deriva de los ejemplares; nada se guarda.
import type { CopyStatus } from './copy';
import type { COP } from './money';
import { compareEs, compareIds } from './text';
import type { Title } from './title';

/** Lo que Hacer inventario necesita de un ejemplar no eliminado. */
export type StocktakeCopy = {
  readonly titleId: string;
  readonly status: CopyStatus;
  /** Nulo solo en minibooks (BR-TIT-04), que aquí no cuentan. */
  readonly publicPriceSnapshot: COP | null;
  readonly colportorPriceSnapshot: COP;
};

/** El selector (BR-GOAL-04): abre en Culturales. */
export type StocktakeScope = 'cultural' | 'religious' | 'all';
export const STOCKTAKE_SCOPES: readonly StocktakeScope[] = ['cultural', 'religious', 'all'];
export const DEFAULT_STOCKTAKE_SCOPE: StocktakeScope = 'cultural';

export type StocktakeRow = {
  readonly titleId: string;
  readonly name: string;
  readonly imageUrl: string | null;
  /** Vendidos = `sold` + `lost` (el perdido es una venta con descuento, BR-GOAL-07). */
  readonly sold: number;
  /** De los vendidos, cuántos están perdidos (marca en Vendidos). */
  readonly lost: number;
  /** En inventario = `in_stock` + `flagged`. */
  readonly onHand: number;
  /** De los que están en inventario, cuántos tienen novedad (marca en En inventario). */
  readonly flagged: number;
  /** Total = Vendidos + En inventario. */
  readonly total: number;
};

export type Stocktake = {
  readonly rows: readonly StocktakeRow[];
  readonly totals: { readonly sold: number; readonly onHand: number; readonly total: number };
  /** Precio colportor = Σ precio colportor de vendidos y perdidos. */
  readonly colportorTotal: COP;
  /** Precio público = Σ precio público de vendidos y perdidos, sin aumentos ni descuentos. */
  readonly publicTotal: COP;
  /** Ejemplares con novedad del alcance (aviso de arriba). */
  readonly flaggedCount: number;
  /** Títulos con novedad, en el orden de la tabla (línea «Ojo» del resumen). */
  readonly flaggedTitles: readonly string[];
};

const inScope = (scope: StocktakeScope, category: Title['category']) =>
  category !== 'minibook' && (scope === 'all' || category === scope);

/**
 * El cuadre del alcance elegido. No cuentan los minibooks, los devueltos al líder ni los eliminados (que no deben
 * llegar). Solo salen los títulos con Total > 0, del más vendido al menos vendido; a igual venta, por nombre.
 * Un ejemplar cuyo título no llegó en `titles` se omite.
 */
export const buildStocktake = (
  copies: readonly StocktakeCopy[],
  titles: readonly Pick<Title, 'id' | 'name' | 'imageUrl' | 'category'>[],
  scope: StocktakeScope,
): Stocktake => {
  const byId = new Map(titles.filter((t) => inScope(scope, t.category)).map((t) => [t.id, t]));
  const counts = new Map<string, { sold: number; lost: number; inStock: number; flagged: number }>();
  let colportorTotal = 0;
  let publicTotal = 0;
  for (const copy of copies) {
    if (!byId.has(copy.titleId) || copy.status === 'returned_to_leader') continue;
    const c = counts.get(copy.titleId) ?? { sold: 0, lost: 0, inStock: 0, flagged: 0 };
    if (copy.status === 'sold' || copy.status === 'lost') {
      if (copy.status === 'sold') c.sold += 1;
      else c.lost += 1;
      colportorTotal += copy.colportorPriceSnapshot;
      publicTotal += copy.publicPriceSnapshot ?? 0;
    } else if (copy.status === 'in_stock') c.inStock += 1;
    else c.flagged += 1;
    counts.set(copy.titleId, c);
  }
  const rows = [...counts.entries()]
    .map(([titleId, c]): StocktakeRow => {
      const title = byId.get(titleId)!;
      const sold = c.sold + c.lost;
      const onHand = c.inStock + c.flagged;
      return {
        titleId,
        name: title.name,
        imageUrl: title.imageUrl,
        sold,
        lost: c.lost,
        onHand,
        flagged: c.flagged,
        total: sold + onHand,
      };
    })
    .filter((r) => r.total > 0)
    .sort((a, b) => b.sold - a.sold || compareEs(a.name, b.name) || compareIds(a.titleId, b.titleId));
  const sum = (key: 'sold' | 'onHand' | 'total' | 'flagged') => rows.reduce((acc, r) => acc + r[key], 0);
  return {
    rows,
    totals: { sold: sum('sold'), onHand: sum('onHand'), total: sum('total') },
    colportorTotal,
    publicTotal,
    flaggedCount: sum('flagged'),
    flaggedTitles: rows.filter((r) => r.flagged > 0).map((r) => r.name),
  };
};
