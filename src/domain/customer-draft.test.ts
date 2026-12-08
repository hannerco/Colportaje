import { describe, expect, it } from 'vitest';
import {
  draftMatches,
  draftPhotoRefs,
  editedAgo,
  emptyDraftData,
  firstName,
  isEmptyDraft,
  sortDrafts,
  summarizeDraft,
  toNewCustomer,
  withUploadedPhoto,
  type CustomerDraft,
  type CustomerDraftData,
} from './customer-draft';
import { localDate } from './time';

const today = localDate('2026-12-08');
const blank = emptyDraftData({ downPaymentId: 'p0', method: 'transfer', today });

const book = (copyId: string, price: number, agreedPrice: number | null = null) => ({
  copyId,
  titleName: 'Me casaría de nuevo contigo',
  number: 1,
  price,
  imageUrl: null,
  agreedPrice,
  soldOn: today,
});

const draft = (data: Partial<CustomerDraftData>, editedAt = '2026-12-08T15:00:00Z'): CustomerDraft => ({
  id: 'c1',
  editedAt: new Date(editedAt),
  data: { ...blank, ...data },
});

describe('clientes sin guardar (ronda 44, BR-CUS-18)', () => {
  it('en blanco no hay nada que conservar; cualquier dato escrito sí cuenta', () => {
    expect(isEmptyDraft(blank)).toBe(true);
    // Cambiar solo el método o la fecha de la cuota inicial no es escribir algo.
    expect(isEmptyDraft({ ...blank, downPayment: { ...blank.downPayment, method: 'cash' } })).toBe(true);
    expect(isEmptyDraft({ ...blank, name: '   ' })).toBe(true);
    expect(isEmptyDraft({ ...blank, phone: '310 555 0123' })).toBe(false);
    expect(isEmptyDraft({ ...blank, books: [book('a', 85_000)] })).toBe(false);
    expect(isEmptyDraft({ ...blank, downPayment: { ...blank.downPayment, amount: 50_000 } })).toBe(false);
    expect(isEmptyDraft({ ...blank, photos: [{ photoId: 'f1', uploaded: null }] })).toBe(false);
  });

  it('la fila resume nombre, primer nombre, libros y lo que suman (precio acordado)', () => {
    expect(
      summarizeDraft(
        draft({ name: '  María Gómez ', books: [book('a', 85_000), book('b', 100_000, 85_000)] }),
      ),
    ).toEqual({
      id: 'c1',
      name: 'María Gómez',
      firstName: 'María',
      phone: null,
      bookCount: 2,
      total: 170_000,
      editedAt: new Date('2026-12-08T15:00:00Z'),
    });
    expect(summarizeDraft(draft({ phone: '310 555 0123' }))).toMatchObject({
      name: null,
      firstName: null,
      phone: '310 555 0123',
      bookCount: 0,
    });
  });

  it('primer nombre', () => {
    expect(firstName('María Gómez')).toBe('María');
    expect(firstName('  Natalia  Andrea ')).toBe('Natalia');
    expect(firstName('   ')).toBeNull();
  });

  it('el editado más reciente va primero', () => {
    const a = { id: 'a', editedAt: new Date('2026-12-07T10:00:00Z') };
    const b = { id: 'b', editedAt: new Date('2026-12-08T10:00:00Z') };
    expect(sortDrafts([a, b]).map((d) => d.id)).toEqual(['b', 'a']);
  });

  it('al buscar aparece por su nombre (sin tildes) o por su teléfono', () => {
    const maria = summarizeDraft(draft({ name: 'María Gómez' }));
    const sinNombre = summarizeDraft(draft({ phone: '310 555 0123' }));
    expect(draftMatches(maria, 'mar')).toBe(true);
    expect(draftMatches(maria, 'GOMEZ')).toBe(true);
    expect(draftMatches(maria, 'pedro')).toBe(false);
    expect(draftMatches(sinNombre, '5550')).toBe(true);
    expect(draftMatches(sinNombre, 'mar')).toBe(false);
  });

  it('cuándo se editó: hace un momento, minutos, horas, ayer, días o la fecha', () => {
    const now = new Date('2026-12-08T20:00:00Z'); // 15:00 en Bogotá
    expect(editedAgo(new Date('2026-12-08T19:59:30Z'), now)).toEqual({ kind: 'now' });
    expect(editedAgo(new Date('2026-12-08T19:50:00Z'), now)).toEqual({ kind: 'minutes', value: 10 });
    expect(editedAgo(new Date('2026-12-08T14:00:00Z'), now)).toEqual({ kind: 'hours', value: 6 });
    // 23:00 del 7 en Bogotá es «ayer» aunque haya pasado menos de un día.
    expect(editedAgo(new Date('2026-12-08T04:00:00Z'), now)).toEqual({ kind: 'yesterday' });
    expect(editedAgo(new Date('2026-12-05T15:00:00Z'), now)).toEqual({ kind: 'days', value: 3 });
    expect(editedAgo(new Date('2026-11-20T15:00:00Z'), now)).toEqual({ kind: 'date', date: '2026-11-20' });
  });

  it('«Guardar cliente» envía precio acordado, la cuota solo con valor y solo los abonos completos', () => {
    const data: CustomerDraftData = {
      ...blank,
      name: 'María',
      books: [book('a', 85_000), book('b', 100_000, 90_000)],
      schedule: [
        { id: 's1', dueDate: localDate('2026-12-20'), amount: 50_000 },
        { id: 's2', dueDate: null, amount: 30_000 },
        { id: 's3', dueDate: localDate('2026-12-30'), amount: 0 },
      ],
    };
    const sent = toNewCustomer('c1', data);
    expect(sent.books).toEqual([
      { copyId: 'a', agreedPrice: 85_000, soldOn: today },
      { copyId: 'b', agreedPrice: 90_000, soldOn: today },
    ]);
    expect(sent.downPayment).toBeNull();
    expect(sent.plan).toEqual([{ paymentId: 's1', dueDate: '2026-12-20', amount: 50_000 }]);
    expect(
      toNewCustomer('c1', { ...data, downPayment: { ...data.downPayment, amount: 20_000 } }).downPayment,
    ).toEqual({ paymentId: 'p0', amount: 20_000, method: 'transfer', paidOn: today });
  });

  it('las fotos de información y de facturas se marcan como subidas donde estén', () => {
    const data: CustomerDraftData = {
      ...blank,
      photos: [{ photoId: 'f1', uploaded: null }],
      invoices: [{ invoiceId: 'i1', number: null, date: today, photos: [{ photoId: 'f2', uploaded: null }] }],
    };
    const files = { path: 'u/invoice/f2.webp', thumbPath: 'u/invoice/f2_thumb.webp', bytes: 10 };
    const next = withUploadedPhoto(data, 'f2', files);
    expect(draftPhotoRefs(next)).toEqual([
      { photoId: 'f1', uploaded: null },
      { photoId: 'f2', uploaded: files },
    ]);
  });
});
