import type { LocalDate } from '@/domain/time';

/** Una foto de Nuevo cliente: basta su `photoId` (ronda 44: la referencia del cliente sin guardar). */
type PhotoLike = { readonly photoId: string };

/** Una factura que aún no se guarda, con sus fotos. */
type InvoiceLike<P extends PhotoLike> = {
  readonly invoiceId: string;
  readonly number: string | null;
  readonly date: LocalDate | null;
  readonly photos: readonly P[];
};

/** Cambia una foto por otra en su mismo lugar; si no está, la lista queda igual. */
export const replacePhoto = <P extends PhotoLike>(
  photos: readonly P[],
  photoId: string,
  next: P,
): readonly P[] => photos.map((photo) => (photo.photoId === photoId ? next : photo));

export const removePhoto = <P extends PhotoLike>(photos: readonly P[], photoId: string): readonly P[] =>
  photos.filter((photo) => photo.photoId !== photoId);

/** Cambia una foto de una factura que aún no se guarda. */
export const replaceInvoicePhoto = <P extends PhotoLike, I extends InvoiceLike<P>>(
  invoices: readonly I[],
  invoiceId: string,
  photoId: string,
  next: P,
): readonly I[] =>
  invoices.map((invoice) =>
    invoice.invoiceId === invoiceId
      ? { ...invoice, photos: replacePhoto(invoice.photos, photoId, next) }
      : invoice,
  );

/**
 * Quita una foto de una factura que aún no se guarda. Una factura sin fotos no existe (BR-CUS-17): al quitar la
 * última, la factura se va con su N.º y su fecha, igual que en la ficha de un cliente guardado (#68).
 */
export const removeInvoicePhoto = <P extends PhotoLike, I extends InvoiceLike<P>>(
  invoices: readonly I[],
  photoId: string,
): readonly I[] =>
  invoices
    .map((invoice) => ({ ...invoice, photos: removePhoto(invoice.photos, photoId) }))
    .filter((invoice) => invoice.photos.length > 0);
