import { describe, expect, it } from 'vitest';
import type { CopyStatus } from './copy';
import { buildStocktake, type StocktakeCopy } from './stocktake';
import type { Title } from './title';

type TitleRef = Pick<Title, 'id' | 'name' | 'imageUrl' | 'category'>;
const title = (id: string, name: string, category: Title['category'] = 'cultural'): TitleRef => ({
  id,
  name,
  imageUrl: null,
  category,
});
const copies = (
  titleId: string,
  status: CopyStatus,
  n: number,
  publicPrice: number | null = 100_000,
  colportorPrice = 80_000,
): StocktakeCopy[] =>
  Array.from({ length: n }, () => ({
    titleId,
    status,
    publicPriceSnapshot: publicPrice,
    colportorPriceSnapshot: colportorPrice,
  }));

const TITLES = [
  title('a', 'El lenguaje del amor'),
  title('b', 'Familias felices, no perfectas'),
  title('r', 'Biblia Forro HSM', 'religious'),
  title('m', 'Salud en casa', 'minibook'),
];

describe('Hacer inventario (BR-COPY-14, BR-GOAL-07, ADR-0053)', () => {
  it('RQ-TOT-05: 6 vendidos y 1 perdido a 100.000/80.000 → Vendidos 7, Precio colportor 560.000, Precio público 700.000', () => {
    const view = buildStocktake([...copies('a', 'sold', 6), ...copies('a', 'lost', 1)], TITLES, 'cultural');
    expect(view.rows).toEqual([
      expect.objectContaining({ titleId: 'a', sold: 7, lost: 1, onHand: 0, flagged: 0, total: 7 }),
    ]);
    expect(view.colportorTotal).toBe(560_000);
    expect(view.publicTotal).toBe(700_000);
  });

  it('RQ-TOT-01: el libro con novedad cuenta en En inventario y la fila cuadra (6 · 4 · 10)', () => {
    const view = buildStocktake(
      [...copies('a', 'sold', 6), ...copies('a', 'in_stock', 3), ...copies('a', 'flagged', 1)],
      TITLES,
      'cultural',
    );
    expect(view.rows[0]).toMatchObject({ sold: 6, onHand: 4, flagged: 1, total: 10 });
    expect(view.flaggedCount).toBe(1);
    expect(view.flaggedTitles).toEqual(['El lenguaje del amor']);
  });

  it('RQ-TOT-01: los devueltos al líder se restan (10 recibidos, 2 devueltos → 6 · 2 · 8) y no suman dinero', () => {
    const view = buildStocktake(
      [
        ...copies('a', 'sold', 6),
        ...copies('a', 'in_stock', 2),
        ...copies('a', 'returned_to_leader', 2, 999, 999),
      ],
      TITLES,
      'cultural',
    );
    expect(view.rows[0]).toMatchObject({ sold: 6, onHand: 2, total: 8 });
    expect(view.colportorTotal).toBe(6 * 80_000);
  });

  it('identidad: Total = Vendidos + En inventario = sold + lost + in_stock + flagged, por fila y al pie', () => {
    const view = buildStocktake(
      [
        ...copies('a', 'sold', 2),
        ...copies('a', 'lost', 1),
        ...copies('a', 'in_stock', 3),
        ...copies('a', 'flagged', 2),
        ...copies('b', 'sold', 1),
        ...copies('b', 'in_stock', 1),
      ],
      TITLES,
      'cultural',
    );
    for (const row of view.rows) expect(row.total).toBe(row.sold + row.onHand);
    expect(view.totals).toEqual({ sold: 4, onHand: 6, total: 10 });
  });

  it('BR-GOAL-04: el selector filtra por categoría; «Todos» mezcla culturales y religiosos; nunca minibooks', () => {
    const all = [
      ...copies('a', 'sold', 1),
      ...copies('r', 'sold', 3),
      ...copies('m', 'sold', 5, null, 1_500),
    ];
    expect(buildStocktake(all, TITLES, 'cultural').rows.map((r) => r.titleId)).toEqual(['a']);
    expect(buildStocktake(all, TITLES, 'religious').rows.map((r) => r.titleId)).toEqual(['r']);
    const mixed = buildStocktake(all, TITLES, 'all');
    expect(mixed.rows.map((r) => r.titleId)).toEqual(['r', 'a']);
    expect(mixed.totals.sold).toBe(4);
  });

  it('BR-GOAL-05: del más vendido al menos vendido; a igual venta, por nombre; solo títulos con Total > 0', () => {
    const view = buildStocktake(
      [...copies('b', 'sold', 2), ...copies('a', 'sold', 2), ...copies('r', 'returned_to_leader', 3)],
      TITLES,
      'all',
    );
    expect(view.rows.map((r) => r.name)).toEqual(['El lenguaje del amor', 'Familias felices, no perfectas']);
  });

  it('sin ejemplares: tabla vacía, totales y cifras en 0', () => {
    const view = buildStocktake([], TITLES, 'cultural');
    expect(view.rows).toEqual([]);
    expect(view.totals).toEqual({ sold: 0, onHand: 0, total: 0 });
    expect(view.colportorTotal).toBe(0);
    expect(view.publicTotal).toBe(0);
  });

  it('un ejemplar sin su título no se muestra ni suma', () => {
    const view = buildStocktake(copies('desconocido', 'sold', 1), TITLES, 'all');
    expect(view.rows).toEqual([]);
    expect(view.colportorTotal).toBe(0);
  });
});
