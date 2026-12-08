// Clientes sin guardar (ronda 44, ADR-0056, BR-CUS-18): lo escrito en «Nuevo cliente» se guarda solo, a cada cambio. No
// es un cliente: no cuenta en nada hasta «Guardar cliente». Aquí, qué guarda, cuándo está vacío, cómo se resume en la
// lista de Clientes y cómo se convierte en lo que envía «Guardar cliente».
import type { AssignableCopy } from './assignable-copies';
import type { CustomerLocation } from './customer-location';
import { isSavable, type ScheduleDraftRow } from './manual-schedule';
import type { COP } from './money';
import type { NewCustomerDraft } from './new-customer';
import type { PayMethod } from './payment';
import { normalizeForSearch } from './text';
import { daysBetween, toBogotaDate, type Instant, type LocalDate } from './time';

/** Versión del formato de `CustomerDraftData`: si cambia, quien lee sabe convertir lo guardado antes. */
export const CUSTOMER_DRAFT_VERSION = 1;

/** Archivos de una foto ya subidos a Storage (ruta definitiva: al guardar el cliente, no se vuelven a subir). */
export type DraftPhotoFiles = {
  readonly path: string;
  readonly thumbPath: string;
  readonly bytes: number;
};

/** Una foto del cliente sin guardar: `uploaded` es `null` mientras solo está en el teléfono que la tomó. */
export type DraftPhotoRef = {
  readonly photoId: string;
  readonly uploaded: DraftPhotoFiles | null;
};

export type DraftInvoice = {
  readonly invoiceId: string;
  readonly number: string | null;
  readonly date: LocalDate | null;
  readonly photos: readonly DraftPhotoRef[];
};

/** Un libro elegido: sigue En físico hasta guardar (BR-CUS-14). */
export type DraftBook = AssignableCopy & { readonly agreedPrice: COP | null; readonly soldOn: LocalDate };

export type DraftDownPayment = {
  readonly paymentId: string;
  readonly amount: COP | null;
  readonly method: PayMethod;
  readonly paidOn: LocalDate;
};

/** Todo lo escrito en «Nuevo cliente», tal como se guarda en el teléfono y en la nube. */
export type CustomerDraftData = {
  readonly version: typeof CUSTOMER_DRAFT_VERSION;
  readonly name: string;
  readonly phone: string;
  readonly address: string;
  readonly info: string;
  readonly avatarEmoji: string | null;
  readonly location: CustomerLocation | null;
  readonly books: readonly DraftBook[];
  readonly downPayment: DraftDownPayment;
  /** Abonos a mano (ADR-0052), también los que aún no tienen fecha o valor. */
  readonly schedule: readonly ScheduleDraftRow[];
  readonly photos: readonly DraftPhotoRef[];
  readonly invoices: readonly DraftInvoice[];
};

/** Un cliente sin guardar: su `id` será el del cliente al guardarlo. */
export type CustomerDraft = {
  readonly id: string;
  /** Cuándo se escribió por última vez (en el equipo donde se escribió). Gana lo más nuevo. */
  readonly editedAt: Instant;
  readonly data: CustomerDraftData;
};

/** Un cliente sin guardar en blanco (lo que abre «Nuevo cliente»). */
export const emptyDraftData = (input: {
  name?: string;
  downPaymentId: string;
  method: PayMethod;
  today: LocalDate;
}): CustomerDraftData => ({
  version: CUSTOMER_DRAFT_VERSION,
  name: input.name ?? '',
  phone: '',
  address: '',
  info: '',
  avatarEmoji: null,
  location: null,
  books: [],
  downPayment: { paymentId: input.downPaymentId, amount: null, method: input.method, paidOn: input.today },
  schedule: [],
  photos: [],
  invoices: [],
});

const blank = (text: string) => text.trim() === '';

/**
 * Nada escrito: no hay cliente sin guardar que conservar (abrir «Nuevo cliente» y salir no deja nada). Cambiar solo el
 * método o la fecha de la cuota inicial no cuenta: son valores por defecto.
 */
export const isEmptyDraft = (data: CustomerDraftData): boolean =>
  blank(data.name) &&
  blank(data.phone) &&
  blank(data.address) &&
  blank(data.info) &&
  data.avatarEmoji === null &&
  data.location === null &&
  data.books.length === 0 &&
  data.downPayment.amount === null &&
  data.schedule.length === 0 &&
  data.photos.length === 0 &&
  data.invoices.length === 0;

/** Precio con el que se venderá cada libro: el acordado o, si no se cambió, el público. */
const bookPrice = (book: DraftBook): COP => book.agreedPrice ?? book.price ?? 0;

/** El primer nombre («María» de «María Gómez»), para los textos cortos («Continuar con María»). */
export const firstName = (name: string): string | null => name.trim().split(/\s+/)[0] || null;

/** Lo que muestra la fila «sin guardar» de la lista de Clientes. */
export type CustomerDraftSummary = {
  readonly id: string;
  /** `null` = aún sin nombre («Sin nombre»). */
  readonly name: string | null;
  readonly firstName: string | null;
  readonly phone: string | null;
  readonly bookCount: number;
  /** Lo que suman sus libros (precio acordado). */
  readonly total: COP;
  readonly editedAt: Instant;
};

export const summarizeDraft = ({ id, editedAt, data }: CustomerDraft): CustomerDraftSummary => {
  const name = data.name.trim() || null;
  return {
    id,
    name,
    firstName: name ? firstName(name) : null,
    phone: data.phone.trim() || null,
    bookCount: data.books.length,
    total: data.books.reduce((sum, book) => sum + bookPrice(book), 0),
    editedAt,
  };
};

/** El editado más reciente primero (BR-CUS-18). */
export const sortDrafts = <T extends { readonly editedAt: Instant }>(drafts: readonly T[]): T[] =>
  [...drafts].sort((a, b) => b.editedAt.getTime() - a.editedAt.getTime());

const digits = (text: string) => text.replace(/\D/g, '');

/** Al buscar, un cliente sin guardar aparece si su nombre (sin tildes) o su teléfono contienen lo buscado. */
export const draftMatches = (summary: CustomerDraftSummary, query: string): boolean => {
  const q = normalizeForSearch(query);
  if (q === '') return true;
  if (summary.name && normalizeForSearch(summary.name).includes(q)) return true;
  const qDigits = digits(query);
  return qDigits.length > 0 && summary.phone !== null && digits(summary.phone).includes(qDigits);
};

/** Cuándo se editó, para «hace 10 min» o «ayer»: los textos los pone la pantalla. */
export type EditedAgo =
  | { readonly kind: 'now' }
  | { readonly kind: 'minutes'; readonly value: number }
  | { readonly kind: 'hours'; readonly value: number }
  | { readonly kind: 'yesterday' }
  | { readonly kind: 'days'; readonly value: number }
  | { readonly kind: 'date'; readonly date: LocalDate };

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const WEEK_DAYS = 7;

export const editedAgo = (editedAt: Instant, now: Instant): EditedAgo => {
  const ms = Math.max(0, now.getTime() - editedAt.getTime());
  const days = daysBetween(toBogotaDate(editedAt), toBogotaDate(now));
  if (days <= 0) {
    if (ms < MINUTE) return { kind: 'now' };
    if (ms < HOUR) return { kind: 'minutes', value: Math.floor(ms / MINUTE) };
    return { kind: 'hours', value: Math.floor(ms / HOUR) };
  }
  if (days === 1) return { kind: 'yesterday' };
  if (days < WEEK_DAYS) return { kind: 'days', value: days };
  return { kind: 'date', date: toBogotaDate(editedAt) };
};

/**
 * Lo que envía «Guardar cliente» (BR-CUS-14): los libros con su precio acordado, la cuota inicial si tiene valor y
 * solo los abonos con fecha y valor (ronda 38).
 */
export const toNewCustomer = (id: string, data: CustomerDraftData): NewCustomerDraft => ({
  id,
  name: data.name,
  phone: data.phone,
  address: data.address,
  info: data.info,
  avatarEmoji: data.avatarEmoji,
  location: data.location,
  books: data.books.map((book) => ({
    copyId: book.copyId,
    agreedPrice: bookPrice(book),
    soldOn: book.soldOn,
  })),
  downPayment:
    data.downPayment.amount && data.downPayment.amount > 0
      ? {
          paymentId: data.downPayment.paymentId,
          amount: data.downPayment.amount,
          method: data.downPayment.method,
          paidOn: data.downPayment.paidOn,
        }
      : null,
  plan: data.schedule
    .filter(isSavable)
    .map((row) => ({ paymentId: row.id, dueDate: row.dueDate!, amount: row.amount })),
});

/** Todas las fotos del cliente sin guardar (las de información y las de cada factura). */
export const draftPhotoRefs = (data: CustomerDraftData): readonly DraftPhotoRef[] => [
  ...data.photos,
  ...data.invoices.flatMap((invoice) => invoice.photos),
];

/** Marca una foto como subida (en información o en su factura). */
export const withUploadedPhoto = (
  data: CustomerDraftData,
  photoId: string,
  uploaded: DraftPhotoFiles,
): CustomerDraftData => {
  const mark = (photo: DraftPhotoRef) => (photo.photoId === photoId ? { ...photo, uploaded } : photo);
  return {
    ...data,
    photos: data.photos.map(mark),
    invoices: data.invoices.map((invoice) => ({ ...invoice, photos: invoice.photos.map(mark) })),
  };
};
