import { describe, expect, it } from 'vitest';
import { buildStocktake, type StocktakeCopy } from '@/domain/stocktake';
import { localDate } from '@/domain/time';
import type { Title } from '@/domain/title';
import { buildStocktakeMessage } from './stocktake-message';

const titles: Pick<Title, 'id' | 'name' | 'imageUrl' | 'category'>[] = [
  { id: 'a', name: 'Me casaría de nuevo contigo', imageUrl: null, category: 'cultural' },
  { id: 'b', name: 'Familias felices, no perfectas', imageUrl: null, category: 'cultural' },
  { id: 'c', name: 'Psiconutrición', imageUrl: null, category: 'cultural' },
];
const n = (titleId: string, status: StocktakeCopy['status'], count: number): StocktakeCopy[] =>
  Array.from({ length: count }, () => ({
    titleId,
    status,
    publicPriceSnapshot: 100_000,
    colportorPriceSnapshot: 50_000,
  }));
const today = localDate('2026-11-29');

describe('Copiar resumen (BR-GOAL-05, RQ-TOT-06)', () => {
  it('saludo, una línea por título sin el total, línea de total, las dos cifras y la línea «Ojo»', () => {
    const view = buildStocktake(
      [
        ...n('a', 'sold', 6),
        ...n('b', 'sold', 3),
        ...n('b', 'in_stock', 1),
        ...n('b', 'flagged', 1),
        ...n('c', 'sold', 1),
        ...n('c', 'in_stock', 2),
      ],
      titles,
      'cultural',
    );
    expect(buildStocktakeMessage(view, 'cultural', today)).toBe(
      [
        'Hola, líder. Este es mi inventario de Culturales al 29 de noviembre de 2026:',
        '',
        '• Me casaría de nuevo contigo: 6 vendidos, 0 en inventario',
        '• Familias felices, no perfectas: 3 vendidos, 2 en inventario',
        '• Psiconutrición: 1 vendido, 2 en inventario',
        '',
        'Total: 10 vendidos, 4 en inventario',
        '',
        'Precio colportor: $500.000',
        'Precio público: $1.000.000',
        '',
        'Ojo: 1 libro con novedad (Familias felices, no perfectas)',
      ].join('\n'),
    );
  });

  it('sin novedades no hay línea «Ojo»; «Todos» no nombra el alcance', () => {
    const view = buildStocktake(n('a', 'sold', 1), titles, 'all');
    const text = buildStocktakeMessage(view, 'all', today);
    expect(text.split('\n')[0]).toBe('Hola, líder. Este es mi inventario al 29 de noviembre de 2026:');
    expect(text).not.toContain('Ojo');
    expect(text.endsWith('Precio público: $100.000')).toBe(true);
  });

  it('el perdido no se menciona: cuenta como vendido (BR-COPY-11)', () => {
    const view = buildStocktake([...n('a', 'sold', 1), ...n('a', 'lost', 1)], titles, 'cultural');
    const text = buildStocktakeMessage(view, 'cultural', today);
    expect(text).toContain('• Me casaría de nuevo contigo: 2 vendidos, 0 en inventario');
    expect(text.toLowerCase()).not.toContain('perdid');
  });
});
