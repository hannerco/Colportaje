/**
 * Lo que muestra el buscador mientras se escribe. Las listas guardan el texto en la URL (`?q=`) y Next aplica ese cambio
 * en una transición, o sea, **después** de la tecla. Si la caja mostrara directamente el valor recibido, React la
 * devolvería al texto anterior mientras tanto y la siguiente tecla se escribiría encima: con dedos rápidos se perdían
 * letras («salud y» quedaba «alud y», CI 2026-11-29). Por eso la caja lleva su propio borrador y solo adopta el valor
 * recibido cuando el cambio viene de afuera (p. ej. «Quitar filtros»); los ecos atrasados de lo ya escrito se ignoran.
 */
export type SearchDraft = {
  /** Lo que se ve en la caja. */
  draft: string;
  /** El último valor recibido de afuera (`value`). */
  seen: string | undefined;
  /** Lo que la caja avisó con `onValueChange` y aún no ha vuelto como `value`, en orden. */
  sent: string[];
};

export const initialSearchDraft = (value: string | undefined): SearchDraft => ({
  draft: value ?? '',
  seen: value,
  sent: [],
});

/** La persona escribió `next`: se ve ya y queda pendiente de volver como `value`. */
export const typeInSearchDraft = (state: SearchDraft, next: string): SearchDraft => ({
  ...state,
  draft: next,
  sent: [...state.sent, next],
});

/** Ajusta el borrador al `value` recibido. Devuelve el mismo objeto si no hay nada que cambiar. */
export const reconcileSearchDraft = (state: SearchDraft, value: string | undefined): SearchDraft => {
  if (value === undefined) return state; // Sin `value`, el buscador lleva su propio estado.
  if (value === state.seen) {
    // Nada nuevo; si lo pendiente ya coincide con lo que se ve, no hay nada que esperar.
    return state.sent.length > 0 && value === state.draft ? { ...state, sent: [] } : state;
  }
  const echo = state.sent.lastIndexOf(value);
  // Cambio que no salió de la caja: se adopta.
  if (echo === -1) return { draft: value, seen: value, sent: [] };
  // Eco (quizá atrasado) de lo ya escrito: se conserva el borrador.
  return { ...state, seen: value, sent: state.sent.slice(echo + 1) };
};
