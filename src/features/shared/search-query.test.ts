import { describe, expect, it } from 'vitest';
import { searchFromQuery } from './search-query';

describe('texto del buscador en la URL', () => {
  it('conserva los espacios tal como se escribieron (para poder escribir dos palabras)', () => {
    expect(searchFromQuery(new URLSearchParams('q=salud '))).toBe('salud ');
    expect(searchFromQuery(new URLSearchParams('q=salud y'))).toBe('salud y');
  });
  it('sin texto, o solo espacios, es vacío', () => {
    expect(searchFromQuery(new URLSearchParams(''))).toBe('');
    expect(searchFromQuery(new URLSearchParams('q=   '))).toBe('');
  });
});
