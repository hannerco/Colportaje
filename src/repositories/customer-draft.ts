import type { CustomerDraft, DraftPhotoFiles } from '@/domain/customer-draft';
import type { AppError } from '@/domain/shared/errors';
import type { Result } from '@/domain/shared/result';
import type { Instant } from '@/domain/time';

/**
 * Qué pasó al subir un cliente sin guardar: quedó escrito; en la nube había algo escrito después (gana lo más nuevo); o
 * el cliente ya se guardó en otro equipo (no se revive).
 */
export type DraftSaveOutcome = 'saved' | 'stale' | 'customer';

/** Clientes sin guardar en la nube (ronda 44, ADR-0056): se ven en todos los equipos del colportor. */
export interface CustomerDraftRepository {
  /** Los del usuario de la sesión. Si uno guardado no tiene la forma esperada, se omite. */
  list(): Promise<Result<CustomerDraft[], AppError>>;
  save(draft: CustomerDraft): Promise<Result<DraftSaveOutcome, AppError>>;
  /** «Descartar». Borrar uno que ya no está no es error. */
  remove(id: string): Promise<Result<void, AppError>>;
}

/** Un cliente sin guardar en el teléfono: la copia de trabajo (al instante, aunque no haya señal). */
export type LocalCustomerDraft = CustomerDraft & {
  /** Usuario que lo escribió: solo se ve y se sube con su sesión. */
  readonly ownerId: string;
  /** La versión (`editedAt`) que ya está en la nube; `null` si nunca subió. */
  readonly syncedEditedAt: Instant | null;
  /** Se descartó en este teléfono y falta borrarlo de la nube (se oculta ya). */
  readonly discarded: boolean;
  /** Fotos que este teléfono ya subió (por `photoId`); se juntan con `data` al subirlo. */
  readonly uploads: Readonly<Record<string, DraftPhotoFiles>>;
};

/**
 * Clientes sin guardar en el teléfono (IndexedDB), con los archivos de sus fotos: sobreviven a cerrar la app, a que
 * Android la cierre al abrir la cámara y a quedarse sin señal.
 */
export interface LocalDraftStore {
  list(): Promise<readonly LocalCustomerDraft[]>;
  get(id: string): Promise<LocalCustomerDraft | null>;
  put(draft: LocalCustomerDraft): Promise<void>;
  /**
   * Lee y escribe en un solo paso (sin que otra escritura se meta en medio): `change` recibe lo guardado (o `null`) y
   * devuelve lo nuevo, o `null` para dejarlo como estaba. Devuelve lo que quedó.
   */
  update(
    id: string,
    change: (current: LocalCustomerDraft | null) => LocalCustomerDraft | null,
  ): Promise<LocalCustomerDraft | null>;
  /** Lo borra con los archivos de sus fotos. */
  remove(id: string): Promise<void>;
  putPhoto(photo: { draftId: string; photoId: string; file: Blob }): Promise<void>;
  /** El archivo de una foto tomada en este teléfono; `null` si no está (p. ej. se tomó en otro equipo). */
  getPhoto(photoId: string): Promise<Blob | null>;
  removePhoto(photoId: string): Promise<void>;
  /** Al cerrar sesión: el celular puede ser compartido (ADR-0056 §8). */
  clear(): Promise<void>;
}
