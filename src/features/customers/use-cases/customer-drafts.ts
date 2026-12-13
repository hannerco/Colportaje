// Clientes sin guardar (ronda 44, ADR-0056, BR-CUS-18): lo escrito en «Nuevo cliente» se guarda solo, en el teléfono al
// instante y en la nube cuando hay señal (fotos incluidas). Gana lo más nuevo. No cuenta en nada hasta «Guardar
// cliente». Aquí: escribir, descartar, sincronizar y entregar las fotos al guardar.
import {
  draftPhotoRefs,
  isEmptyDraft,
  withUploadedPhoto,
  type CustomerDraft,
  type CustomerDraftData,
  type DraftPhotoFiles,
} from '@/domain/customer-draft';
import type { PhotoKind } from '@/domain/photo';
import type {
  AuthRepository,
  Connectivity,
  CustomerDraftRepository,
  ImageCodec,
  LocalCustomerDraft,
  LocalDraftStore,
  PhotoOutbox,
  StorageRepository,
} from '@/repositories';
import { uploadPhotoFiles } from '../../photos/upload-photo';
import {
  fateOf,
  queueNewCustomerPhotos,
  type NewCustomerPhoto,
  type NewCustomerPhotos,
} from './pending-photos';

export type CustomerDraftsDeps = {
  readonly auth: AuthRepository;
  readonly connectivity: Connectivity;
  readonly customerDrafts: CustomerDraftRepository;
  readonly localDrafts: LocalDraftStore;
  readonly storage: StorageRepository;
  readonly imageCodec: ImageCodec;
  readonly photoOutbox: PhotoOutbox;
};

/** Ya está en la nube tal como está en el teléfono. */
export const isSynced = (draft: LocalCustomerDraft): boolean =>
  draft.syncedEditedAt !== null && draft.syncedEditedAt.getTime() >= draft.editedAt.getTime();

/** Lo escrito con las fotos que este teléfono ya subió: lo que se sube a la nube. */
const withUploads = (draft: LocalCustomerDraft): CustomerDraftData =>
  Object.entries(draft.uploads).reduce(
    (data, [photoId, files]) => withUploadedPhoto(data, photoId, files),
    draft.data,
  );

/**
 * Escribe lo de «Nuevo cliente» en el teléfono (al instante, sin señal también). Si quedó en blanco, no hay nada que
 * conservar: se descarta. Devuelve lo que quedó (o `null`).
 */
export async function writeDraft(
  deps: Pick<CustomerDraftsDeps, 'auth' | 'localDrafts'>,
  input: { id: string; data: CustomerDraftData; editedAt: Date },
): Promise<LocalCustomerDraft | null> {
  const ownerId = await deps.auth.getCurrentUserId();
  if (!ownerId) return null;
  if (isEmptyDraft(input.data)) {
    await markDiscarded(deps, input.id);
    return null;
  }
  return deps.localDrafts.update(input.id, (current) => ({
    id: input.id,
    ownerId,
    data: input.data,
    editedAt: input.editedAt,
    syncedEditedAt: current?.syncedEditedAt ?? null,
    discarded: false,
    uploads: current?.uploads ?? {},
  }));
}

/** Guarda en el teléfono el archivo de una foto tomada en «Nuevo cliente» (se sube con la sincronización). */
export async function saveDraftPhoto(
  deps: Pick<CustomerDraftsDeps, 'localDrafts'>,
  input: { draftId: string; photoId: string; file: Blob },
): Promise<void> {
  await deps.localDrafts.putPhoto(input);
}

/**
 * «Descartar»: se oculta ya y la sincronización lo borra de la nube (con sus fotos) y luego del teléfono. Aunque nunca
 * haya subido, queda marcado hasta entonces: una subida que ya estaba en curso podría dejarlo en la nube, y sin la
 * marca la siguiente sincronización lo traería de vuelta.
 */
export async function markDiscarded(
  deps: Pick<CustomerDraftsDeps, 'localDrafts'>,
  id: string,
): Promise<void> {
  await deps.localDrafts.update(id, (draft) => draft && { ...draft, discarded: true });
}

/** Las fotos del cliente sin guardar como las recibe la bandeja: con su archivo (si está aquí) y lo ya subido. */
async function photosForOutbox(
  deps: Pick<CustomerDraftsDeps, 'localDrafts'>,
  draft: LocalCustomerDraft,
): Promise<NewCustomerPhotos> {
  const data = withUploads(draft);
  const one = async ({ photoId, uploaded }: { photoId: string; uploaded: DraftPhotoFiles | null }) => ({
    photoId,
    file: uploaded ? null : await deps.localDrafts.getPhoto(photoId),
    uploaded,
  });
  const usable = (photo: NewCustomerPhoto) => photo.file !== null || Boolean(photo.uploaded);
  return {
    infoPhotos: (await Promise.all(data.photos.map(one))).filter(usable),
    invoices: (
      await Promise.all(
        data.invoices.map(async (invoice) => ({
          invoiceId: invoice.invoiceId,
          number: invoice.number,
          date: invoice.date,
          photos: (await Promise.all(invoice.photos.map(one))).filter(usable),
        })),
      )
    ).filter((invoice) => invoice.photos.length > 0),
  };
}

/**
 * Después de «Guardar cliente» (o cuando el cliente se guardó en otro equipo): sus fotos pasan a la bandeja del
 * teléfono (ADR-0054), que las registra en la ficha sin volver a subir las que ya subieron, y el cliente sin guardar se
 * borra del teléfono. Repetirlo no duplica (cada paso de la bandeja es idempotente).
 */
export async function handOverDraft(
  deps: Pick<CustomerDraftsDeps, 'localDrafts' | 'photoOutbox'>,
  input: { draft: LocalCustomerDraft; now: number },
): Promise<number> {
  const photos = await photosForOutbox(deps, input.draft);
  const queued = await queueNewCustomerPhotos(deps, {
    ownerId: input.draft.ownerId,
    customerId: input.draft.id,
    photos,
    now: input.now,
  });
  await deps.localDrafts.remove(input.draft.id);
  return queued;
}

/** Dónde va una foto: imagen del cliente o factura. */
const kindOf = (data: CustomerDraftData, photoId: string): PhotoKind =>
  data.photos.some((photo) => photo.photoId === photoId) ? 'customer_info' : 'customer_invoice';

/** `waiting` = algo no pudo subir todavía (sin señal, sin sesión); se reintenta solo. */
export type DraftsSyncOutcome = { readonly waiting: boolean };

/**
 * Una ronda de sincronización del usuario de la sesión:
 * 1. borra de la nube los descartados (con sus fotos);
 * 2. sube las fotos tomadas en este teléfono (a su ruta definitiva: al guardar no se vuelven a subir);
 * 3. sube lo escrito que la nube aún no tiene; si el cliente ya se guardó en otro equipo, le entrega sus fotos;
 * 4. baja lo escrito en otros equipos (gana lo más nuevo) y quita lo que ya no está (se guardó o se descartó allá).
 */
export async function syncDrafts(deps: CustomerDraftsDeps, now: number): Promise<DraftsSyncOutcome> {
  const ownerId = await deps.auth.getCurrentUserId();
  if (!ownerId || !deps.connectivity.isOnline()) return { waiting: true };
  const mine = async () => (await deps.localDrafts.list()).filter((draft) => draft.ownerId === ownerId);

  // 1. Descartados.
  for (const draft of (await mine()).filter((d) => d.discarded)) {
    const removed = await deps.customerDrafts.remove(draft.id);
    if (!removed.ok) {
      if (fateOf(removed.error) === 'wait') return { waiting: true };
      continue;
    }
    const files = draftPhotoRefs(withUploads(draft)).flatMap((photo) =>
      photo.uploaded ? [photo.uploaded.path, photo.uploaded.thumbPath] : [],
    );
    // Si los archivos no se pueden borrar ahora, quedan sueltos en Storage sin que nadie los vea.
    if (files.length > 0) await deps.storage.remove(files);
    await deps.localDrafts.remove(draft.id);
  }

  // 2. Fotos.
  for (const draft of (await mine()).filter((d) => !d.discarded)) {
    for (const photo of draftPhotoRefs(draft.data)) {
      if (photo.uploaded || draft.uploads[photo.photoId]) continue;
      const file = await deps.localDrafts.getPhoto(photo.photoId);
      if (!file) continue;
      const uploaded = await uploadPhotoFiles(deps, {
        photoId: photo.photoId,
        kind: kindOf(draft.data, photo.photoId),
        file,
      });
      if (!uploaded.ok) {
        if (fateOf(uploaded.error) === 'wait') return { waiting: true };
        // Una imagen ilegible no se arregla esperando: la bandeja la mostrará al guardar el cliente.
        continue;
      }
      await deps.localDrafts.update(
        draft.id,
        (current) =>
          current && {
            ...current,
            uploads: { ...current.uploads, [photo.photoId]: uploaded.value },
            // Que vuelva a subir lo escrito, ahora con la foto.
            syncedEditedAt: null,
          },
      );
    }
  }

  // 3. Subir lo escrito.
  for (const draft of (await mine()).filter((d) => !d.discarded && !isSynced(d))) {
    const saved = await deps.customerDrafts.save({
      id: draft.id,
      editedAt: draft.editedAt,
      data: withUploads(draft),
    });
    if (!saved.ok) {
      if (fateOf(saved.error) === 'wait') return { waiting: true };
      continue;
    }
    if (saved.value === 'customer') {
      await handOverDraft(deps, { draft, now });
      continue;
    }
    await deps.localDrafts.update(draft.id, (current) =>
      current && current.editedAt.getTime() === draft.editedAt.getTime()
        ? { ...current, syncedEditedAt: draft.editedAt }
        : null,
    );
  }

  // 4. Bajar lo de otros equipos.
  const cloud = await deps.customerDrafts.list();
  if (!cloud.ok) return { waiting: fateOf(cloud.error) === 'wait' };
  const inCloud = new Map(cloud.value.map((draft) => [draft.id, draft]));
  for (const remote of cloud.value) await pull(deps, ownerId, remote);
  for (const draft of await mine()) {
    if (draft.discarded || inCloud.has(draft.id) || draft.syncedEditedAt === null) continue;
    if (!isSynced(draft)) continue; // Lo escrito aquí después se sube en la próxima ronda.
    // Ya estuvo en la nube y no está: se guardó o se descartó en otro equipo. Si se guardó, sus fotos llegan a la
    // ficha; si se descartó, la bandeja las quita sola (el cliente no existe).
    await handOverDraft(deps, { draft, now });
  }
  return { waiting: false };
}

/** Trae al teléfono uno escrito en otro equipo, si es más nuevo que lo de aquí. */
async function pull(deps: Pick<CustomerDraftsDeps, 'localDrafts'>, ownerId: string, remote: CustomerDraft) {
  await deps.localDrafts.update(remote.id, (current) => {
    if (current?.discarded) return null;
    if (current && current.editedAt.getTime() >= remote.editedAt.getTime()) return null;
    const photoIds = new Set(draftPhotoRefs(remote.data).map((photo) => photo.photoId));
    return {
      id: remote.id,
      ownerId,
      data: remote.data,
      editedAt: remote.editedAt,
      syncedEditedAt: remote.editedAt,
      discarded: false,
      // Lo que este teléfono subió de fotos que siguen en el cliente sin guardar.
      uploads: Object.fromEntries(
        Object.entries(current?.uploads ?? {}).filter(([photoId]) => photoIds.has(photoId)),
      ),
    };
  });
}

/**
 * Al cerrar sesión (ADR-0056 §8): se borra del teléfono lo que ya está en la nube (vuelve al entrar). Lo que aún no
 * subió (se escribió sin señal) se queda oculto, a nombre de su dueño, hasta que vuelva a entrar y suba: borrarlo
 * sería perderlo. Otra persona que entre en este celular no lo ve.
 */
export async function forgetSyncedDrafts(deps: Pick<CustomerDraftsDeps, 'localDrafts'>): Promise<void> {
  for (const draft of await deps.localDrafts.list())
    if (isSynced(draft) || draft.discarded) await deps.localDrafts.remove(draft.id);
}
