import { clear, createStore, del, entries, get, set, update, type UseStore } from 'idb-keyval';
import type { LocalCustomerDraft, LocalDraftStore } from '@/repositories';
import { parseCustomerDraftData } from '../customer-draft-schema';

/** Bases propias (una por almacén): borrar la caché de lecturas no toca los clientes sin guardar. */
const DRAFTS_DB = 'colportor-customer-drafts';
const PHOTOS_DB = 'colportor-customer-draft-photos';
const STORE = 'items';

/** Las fechas se guardan como texto; las fotos, como bytes (Safari del iPhone ha perdido `Blob` guardados). */
type StoredDraft = Omit<LocalCustomerDraft, 'editedAt' | 'syncedEditedAt'> & {
  readonly editedAt: string;
  readonly syncedEditedAt: string | null;
};
type StoredPhoto = { readonly draftId: string; readonly bytes: ArrayBuffer; readonly type: string };

const toStored = (draft: LocalCustomerDraft): StoredDraft => ({
  ...draft,
  editedAt: draft.editedAt.toISOString(),
  syncedEditedAt: draft.syncedEditedAt?.toISOString() ?? null,
});

/** Lo guardado por otra versión de la app que ya no encaja se ignora. */
const fromStored = (stored: StoredDraft | undefined): LocalCustomerDraft | null => {
  if (!stored) return null;
  const data = parseCustomerDraftData(stored.data);
  if (!data || typeof stored.id !== 'string' || typeof stored.ownerId !== 'string') return null;
  return {
    id: stored.id,
    ownerId: stored.ownerId,
    data,
    editedAt: new Date(stored.editedAt),
    syncedEditedAt: stored.syncedEditedAt ? new Date(stored.syncedEditedAt) : null,
    discarded: stored.discarded === true,
    uploads: stored.uploads ?? {},
  };
};

/** IndexedDB a veces no responde (Safari al abrir la base, sin espacio): pasado este tiempo se usa la memoria. */
const IDB_TIMEOUT_MS = 4000;

const within = <T>(work: Promise<T>, ms: number): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('IndexedDB no responde')), ms);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
};

/** Pide al navegador no borrar los datos de la app cuando falta espacio (Android). */
const askToKeepData = () => {
  try {
    void navigator.storage?.persist?.().catch(() => undefined);
  } catch {
    // Sin la API: igual quedan guardados mientras el navegador lo permita.
  }
};

/**
 * Clientes sin guardar en el teléfono (ronda 44, ADR-0056), con los archivos de sus fotos. Si IndexedDB no está
 * disponible (ventana privada, sin espacio), quedan en memoria mientras la app siga abierta.
 */
export function createIndexedDbLocalDrafts(
  names: { drafts: string; photos: string } = { drafts: DRAFTS_DB, photos: PHOTOS_DB },
  timeoutMs = IDB_TIMEOUT_MS,
): LocalDraftStore {
  let draftsStore: UseStore | undefined;
  let photosStore: UseStore | undefined;
  const drafts = () => (draftsStore ??= createStore(names.drafts, STORE));
  const photos = () => (photosStore ??= createStore(names.photos, STORE));
  const memory = new Map<string, LocalCustomerDraft>();
  const memoryPhotos = new Map<string, { draftId: string; file: Blob }>();

  const removePhotosOf = async (draftId: string) => {
    for (const [photoId, photo] of memoryPhotos) if (photo.draftId === draftId) memoryPhotos.delete(photoId);
    try {
      const all = await within(entries<string, StoredPhoto>(photos()), timeoutMs);
      await Promise.all(
        all.filter(([, photo]) => photo.draftId === draftId).map(([photoId]) => del(photoId, photos())),
      );
    } catch {
      // Si no se pudo borrar, queda un archivo suelto que nadie lista; se borra al cerrar sesión.
    }
  };

  return {
    async list() {
      let saved: LocalCustomerDraft[] = [];
      try {
        saved = (await within(entries<string, StoredDraft>(drafts()), timeoutMs))
          .map(([, draft]) => fromStored(draft))
          .filter((draft): draft is LocalCustomerDraft => draft !== null);
      } catch {
        // Sin IndexedDB solo queda lo de la memoria.
      }
      return [...saved.filter((draft) => !memory.has(draft.id)), ...memory.values()];
    },

    async get(id) {
      const inMemory = memory.get(id);
      if (inMemory) return inMemory;
      try {
        const stored = await within(get<StoredDraft>(id, drafts()), timeoutMs);
        return stored ? fromStored(stored) : null;
      } catch {
        return null;
      }
    },

    async put(draft) {
      askToKeepData();
      try {
        await within(set(draft.id, toStored(draft), drafts()), timeoutMs);
        memory.delete(draft.id);
      } catch {
        memory.set(draft.id, draft);
      }
    },

    async update(id, change) {
      const inMemory = memory.get(id);
      if (inMemory) {
        const next = change(inMemory);
        if (next) memory.set(id, next);
        return next ?? inMemory;
      }
      let result: LocalCustomerDraft | null = null;
      try {
        await within(
          update<StoredDraft | undefined>(
            id,
            (stored) => {
              const current = fromStored(stored);
              const next = change(current);
              result = next ?? current;
              return next ? toStored(next) : stored;
            },
            drafts(),
          ),
          timeoutMs,
        );
        return result;
      } catch {
        const next = change(null);
        if (next) memory.set(id, next);
        return next;
      }
    },

    async remove(id) {
      memory.delete(id);
      try {
        await within(del(id, drafts()), timeoutMs);
      } catch {
        // Al volver a listarlo, la sincronización lo resuelve (la nube dice si sigue).
      }
      await removePhotosOf(id);
    },

    async putPhoto({ draftId, photoId, file }) {
      askToKeepData();
      try {
        const stored: StoredPhoto = { draftId, bytes: await file.arrayBuffer(), type: file.type };
        await within(set(photoId, stored, photos()), timeoutMs);
        memoryPhotos.delete(photoId);
      } catch {
        memoryPhotos.set(photoId, { draftId, file });
      }
    },

    async getPhoto(photoId) {
      const inMemory = memoryPhotos.get(photoId);
      if (inMemory) return inMemory.file;
      try {
        const stored = await within(get<StoredPhoto>(photoId, photos()), timeoutMs);
        return stored ? new Blob([stored.bytes], { type: stored.type }) : null;
      } catch {
        return null;
      }
    },

    async removePhoto(photoId) {
      memoryPhotos.delete(photoId);
      try {
        await within(del(photoId, photos()), timeoutMs);
      } catch {
        // Queda suelto hasta cerrar sesión.
      }
    },

    async clear() {
      memory.clear();
      memoryPhotos.clear();
      await Promise.all([
        within(clear(drafts()), timeoutMs).catch(() => undefined),
        within(clear(photos()), timeoutMs).catch(() => undefined),
      ]);
    },
  };
}
