import type { CustomerDraftData } from '@/domain/customer-draft';
import type { LocalCustomerDraft } from '@/repositories';
import {
  forgetSyncedDrafts,
  handOverDraft,
  isSynced,
  markDiscarded,
  saveDraftPhoto,
  syncDrafts,
  writeDraft,
  type CustomerDraftsDeps,
} from './use-cases/customer-drafts';

export type CustomerDraftsState = {
  /** Los clientes sin guardar del usuario de la sesión (sin los descartados). */
  readonly drafts: readonly LocalCustomerDraft[];
  /** Ya se leyó el teléfono al menos una vez. */
  readonly loaded: boolean;
  /** Subiendo a la nube ahora. */
  readonly syncing: boolean;
  /** La última ronda no pudo subir todo (sin señal, red inestable): lo de aquí está solo en el teléfono. */
  readonly waiting: boolean;
};

export type CustomerDraftsRunnerOptions = {
  readonly now?: () => number;
  /** Que dos pestañas no sincronicen a la vez (Web Locks). Por defecto, sin candado. */
  readonly lock?: <T>(run: () => Promise<T>) => Promise<T>;
  /** Con señal pero falló (red inestable): cuánto esperar para volver a intentar. */
  readonly retryMs?: number;
  /** Tras escribir, cuánto esperar a que se deje de escribir para subir. */
  readonly debounceMs?: number;
  /** Fotos de un cliente guardado que pasaron a la bandeja: hay que ponerla a andar. */
  readonly onHandedOver?: () => void;
  /** Al descartar con señal, cuánto esperar como mucho a que la nube lo borre. */
  readonly discardWaitMs?: number;
};

export type CustomerDraftsRunner = {
  getState(): CustomerDraftsState;
  subscribe(listener: () => void): () => void;
  /** Sincroniza ya (si ya está en eso, hace otra ronda al terminar). */
  run(): Promise<void>;
  /**
   * Guarda lo escrito en el teléfono y lo sube poco después. Las escrituras se hacen en orden: una vieja nunca pisa una
   * nueva.
   */
  write(id: string, data: CustomerDraftData): Promise<void>;
  /** Espera a que termine de escribir lo pendiente (antes de «Guardar cliente»). */
  flush(): Promise<void>;
  savePhoto(draftId: string, photoId: string, file: Blob): Promise<void>;
  discard(id: string): Promise<void>;
  /** «Guardar cliente» terminó bien: sus fotos van a la bandeja y el cliente sin guardar se va del teléfono. */
  afterSaved(id: string): Promise<void>;
  /** Al cerrar sesión. */
  forgetSynced(): Promise<void>;
  stop(): void;
};

const RETRY_MS = 30_000;
const DEBOUNCE_MS = 1_500;
const DISCARD_WAIT_MS = 5_000;

const byEditedDesc = (a: LocalCustomerDraft, b: LocalCustomerDraft) =>
  b.editedAt.getTime() - a.editedAt.getTime();

/** Pone a andar los clientes sin guardar (ronda 44, ADR-0056): teléfono al instante, nube cuando hay señal. */
export function createCustomerDraftsRunner(
  deps: CustomerDraftsDeps,
  {
    now = Date.now,
    lock = (run) => run(),
    retryMs = RETRY_MS,
    debounceMs = DEBOUNCE_MS,
    onHandedOver,
    discardWaitMs = DISCARD_WAIT_MS,
  }: CustomerDraftsRunnerOptions = {},
): CustomerDraftsRunner {
  let state: CustomerDraftsState = { drafts: [], loaded: false, syncing: false, waiting: false };
  const listeners = new Set<() => void>();
  let running: Promise<void> | null = null;
  let again = false;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let debounceTimer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  let writing: Promise<void> = Promise.resolve();

  const set = (patch: Partial<CustomerDraftsState>) => {
    state = { ...state, ...patch };
    for (const listener of listeners) listener();
  };
  const refresh = async () => {
    const ownerId = await deps.auth.getCurrentUserId();
    const drafts = ownerId
      ? (await deps.localDrafts.list())
          .filter((d) => d.ownerId === ownerId && !d.discarded)
          .sort(byEditedDesc)
      : [];
    set({ drafts, loaded: true });
  };

  const run = (): Promise<void> => {
    if (stopped) return Promise.resolve();
    clearTimeout(retryTimer);
    clearTimeout(debounceTimer);
    if (running) {
      again = true;
      return running;
    }
    running = (async () => {
      set({ syncing: true });
      let waiting = false;
      do {
        again = false;
        try {
          ({ waiting } = await lock(() => syncDrafts(deps, now())));
          // Si un cliente se guardó en otro equipo, sus fotos de aquí quedaron en la bandeja.
          onHandedOver?.();
        } catch {
          // Algo inesperado (IndexedDB, el navegador): lo escrito sigue en el teléfono y se reintenta.
          waiting = true;
        }
        await refresh();
      } while (again && !stopped);
      set({ syncing: false, waiting });
      if (waiting && !stopped && deps.connectivity.isOnline())
        retryTimer = setTimeout(() => void run(), retryMs);
    })().finally(() => {
      running = null;
    });
    return running;
  };

  const schedule = () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => void run(), debounceMs);
  };

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    run,
    write(id, data) {
      // Cuándo se escribió es ahora, aunque la escritura espere su turno.
      const editedAt = new Date(now());
      writing = writing
        .then(async () => {
          await writeDraft(deps, { id, data, editedAt });
          await refresh();
          schedule();
        })
        .catch(() => undefined);
      return writing;
    },
    flush: () => writing,
    async savePhoto(draftId, photoId, file) {
      await saveDraftPhoto(deps, { draftId, photoId, file });
    },
    discard(id) {
      // En la misma fila que las escrituras: una escritura pendiente no lo deshace. Con señal, espera a que la nube lo
      // borre (hasta `discardWaitMs`): cuando el diálogo se cierra, ya no está en ningún equipo. Sin señal se borra
      // después, sola.
      writing = writing
        .then(async () => {
          await markDiscarded(deps, id);
          await refresh();
          const synced = run();
          if (!deps.connectivity.isOnline()) return;
          let timer: ReturnType<typeof setTimeout> | undefined;
          await Promise.race([
            synced,
            new Promise<void>((resolve) => (timer = setTimeout(resolve, discardWaitMs))),
          ]);
          clearTimeout(timer);
        })
        .catch(() => undefined);
      return writing;
    },
    async afterSaved(id) {
      const draft = await deps.localDrafts.get(id);
      if (draft) {
        await handOverDraft(deps, { draft, now: now() });
        onHandedOver?.();
      }
      await refresh();
    },
    async forgetSynced() {
      await forgetSyncedDrafts(deps);
      await refresh();
    },
    stop() {
      stopped = true;
      clearTimeout(retryTimer);
      clearTimeout(debounceTimer);
    },
  };
}

/** La señal de guardado de la ficha: guardando · guardado (en la nube) · solo en este teléfono. */
export type DraftSaveStatus = 'saving' | 'saved' | 'local';

/** `null` = no hay nada escrito (la ficha vacía no muestra señal). */
export function draftSaveStatus(
  state: CustomerDraftsState,
  id: string,
  isOnline: boolean,
): DraftSaveStatus | null {
  const draft = state.drafts.find((d) => d.id === id);
  if (!draft) return null;
  if (isSynced(draft)) return 'saved';
  if (!isOnline || (state.waiting && !state.syncing)) return 'local';
  return 'saving';
}
