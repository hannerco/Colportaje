// «Copiar resumen» de Hacer inventario (BR-GOAL-05, RQ-TOT-06): el texto para mandarle al líder por WhatsApp.
import { copy } from '@/copy/es';
import { formatCOP } from '@/domain/money';
import type { Stocktake, StocktakeScope } from '@/domain/stocktake';
import type { LocalDate } from '@/domain/time';

const m = copy.stocktake.message;

/** «29 de noviembre de 2026», sin hora. */
const longDate = (date: LocalDate): string => {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  return copy.ui.calendar.day(day, copy.ui.calendar.months[month - 1]!, year);
};

/**
 * Saludo con el alcance y la fecha; una línea por título con vendidos y en inventario (al líder no le interesa el
 * total por título); la línea de total; Precio colportor y Precio público siempre, aunque estén ocultos en la pantalla;
 * y la línea «Ojo» solo si hay libros con novedad.
 */
export const buildStocktakeMessage = (view: Stocktake, scope: StocktakeScope, today: LocalDate): string => {
  const lines = [
    m.greeting(m.scope[scope], longDate(today)),
    '',
    ...view.rows.map((row) => m.line(row.name, m.counts(row.sold, row.onHand))),
    '',
    m.total(m.counts(view.totals.sold, view.totals.onHand)),
    '',
    m.colportor(formatCOP(view.colportorTotal)),
    m.public(formatCOP(view.publicTotal)),
  ];
  if (view.flaggedCount > 0) lines.push('', m.flagged(view.flaggedCount, view.flaggedTitles.join(', ')));
  return lines.join('\n');
};
