/**
 * El texto del buscador de una lista, leído de la URL (`?q=`). Se devuelve **tal como se escribió**: el buscador lee su
 * valor de la URL, así que recortar aquí borraba el espacio apenas se tecleaba y no dejaba escribir dos palabras
 * («salud y…»). Cada búsqueda ya ignora los espacios de más al comparar (`normalizeForSearch`). Solo espacios = vacío.
 */
export const searchFromQuery = (query: URLSearchParams): string => {
  const raw = query.get('q') ?? '';
  return raw.trim() ? raw : '';
};
