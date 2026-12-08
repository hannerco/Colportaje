import { describe, expect, it } from 'vitest';
import {
  initialSearchDraft,
  reconcileSearchDraft,
  typeInSearchDraft,
  type SearchDraft,
} from './search-draft';

const type = (state: SearchDraft, ...texts: string[]) => texts.reduce(typeInSearchDraft, state);

describe('borrador del buscador', () => {
  it('empieza con el valor recibido', () => {
    expect(initialSearchDraft('salud').draft).toBe('salud');
    expect(initialSearchDraft(undefined).draft).toBe('');
  });

  it('no pierde letras cuando el valor recibido llega atrasado («salud y», no «alud y»)', () => {
    let state = type(initialSearchDraft(''), 's', 'sa', 'sal');
    state = reconcileSearchDraft(state, 's'); // eco atrasado de la primera tecla
    expect(state.draft).toBe('sal');
    state = type(state, 'salu', 'salud', 'salud ', 'salud y');
    state = reconcileSearchDraft(state, 'salu');
    expect(state.draft).toBe('salud y');
    state = reconcileSearchDraft(state, 'salud y');
    expect(state).toEqual({ draft: 'salud y', seen: 'salud y', sent: [] });
  });

  it('adopta un cambio que viene de afuera (p. ej. «Quitar filtros»)', () => {
    // Escribe «biblia», la URL ya la tiene y luego otra parte de la pantalla borra la búsqueda.
    const state = reconcileSearchDraft(
      reconcileSearchDraft(type(initialSearchDraft(''), 'biblia'), 'biblia'),
      '',
    );
    expect(state).toEqual({ draft: '', seen: '', sent: [] });
    expect(reconcileSearchDraft(initialSearchDraft('salud'), 'hogar')).toEqual({
      draft: 'hogar',
      seen: 'hogar',
      sent: [],
    });
  });

  it('suelta lo pendiente cuando lo escrito vuelve a coincidir con el valor recibido', () => {
    // Escribe «s» y la borra antes de que llegue el eco: el valor recibido nunca cambió.
    const state = reconcileSearchDraft(type(initialSearchDraft(''), 's', ''), '');
    expect(state).toEqual({ draft: '', seen: '', sent: [] });
  });

  it('sin valor recibido (no controlado) no toca el borrador', () => {
    const state = type(initialSearchDraft(undefined), 'hola');
    expect(reconcileSearchDraft(state, undefined)).toBe(state);
  });

  it('devuelve el mismo objeto si no hay nada que cambiar', () => {
    const state = initialSearchDraft('salud');
    expect(reconcileSearchDraft(state, 'salud')).toBe(state);
  });
});
