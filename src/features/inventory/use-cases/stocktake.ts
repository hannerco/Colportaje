// Hacer inventario (F-22, ADR-0053): lee una vez los ejemplares y sus títulos; el alcance del selector se calcula
// en el teléfono con buildStocktake (sin red: cambiar de Culturales a Todos no vuelve a pedir nada).
import type { AppError } from '@/domain/shared/errors';
import { ok, type Result } from '@/domain/shared/result';
import type { StocktakeCopy } from '@/domain/stocktake';
import type { Title } from '@/domain/title';
import type { CopyRepository, TitleRepository } from '@/repositories';

export type StocktakeData = { readonly copies: StocktakeCopy[]; readonly titles: Title[] };

export type StocktakeDeps = { readonly copies: CopyRepository; readonly titles: TitleRepository };

/** Los ejemplares y sus títulos, también los desactivados (un título desactivado igual se vendió). */
export async function loadStocktakeData(deps: StocktakeDeps): Promise<Result<StocktakeData, AppError>> {
  const copies = await deps.copies.listForStocktake();
  if (!copies.ok) return copies;
  const titles = await deps.titles.getMany([...new Set(copies.value.map((c) => c.titleId))]);
  if (!titles.ok) return titles;
  return ok({ copies: copies.value, titles: titles.value });
}
