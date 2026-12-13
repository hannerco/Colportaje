'use client';

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { businessConfig } from '@/domain/config/business-config';
import { summarizeDraft, type CustomerDraftSummary, type DraftPhotoRef } from '@/domain/customer-draft';
import type { LocalCustomerDraft } from '@/repositories';
import { useRepositories } from '../shared/repositories-provider';
import {
  createCustomerDraftsRunner,
  draftSaveStatus,
  type CustomerDraftsRunner,
  type CustomerDraftsState,
  type DraftSaveStatus,
} from './customer-drafts-runner';
import { useRunPendingPhotos } from './pending-photos-provider';

const CustomerDraftsContext = createContext<CustomerDraftsRunner | null>(null);

const LOCK_NAME = 'colportor-customer-drafts';

/** Dos pestañas abiertas no sincronizan a la vez (Web Locks; sin la API, sin candado). */
const webLock = <T,>(run: () => Promise<T>): Promise<T> =>
  typeof navigator !== 'undefined' && navigator.locks
    ? (navigator.locks.request(LOCK_NAME, run) as Promise<T>)
    : run();

/**
 * Clientes sin guardar (ronda 44, ADR-0056): sincroniza al abrir la app, al volver la señal, al volver a la app, al
 * entrar y poco después de cada cambio. Va dentro de `PendingPhotosProvider` (le entrega las fotos al guardar).
 */
export function CustomerDraftsProvider({ children }: { children: ReactNode }) {
  const repositories = useRepositories();
  const runPendingPhotos = useRunPendingPhotos();
  const [runner] = useState(() =>
    createCustomerDraftsRunner(repositories, { lock: webLock, onHandedOver: () => void runPendingPhotos() }),
  );

  useEffect(() => {
    void runner.run();
    const offOnline = repositories.connectivity.subscribe((online) => {
      if (online) void runner.run();
    });
    const offAuth = repositories.auth.onAuthChange((change) => {
      // Cerrar sesión a propósito: lo que ya está en la nube se borra del teléfono (ADR-0056 §8).
      if (change.type === 'signed_out' && change.requested) void runner.forgetSynced();
      else void runner.run();
    });
    const onVisible = () => {
      if (document.visibilityState === 'visible') void runner.run();
    };
    document.addEventListener('visibilitychange', onVisible);
    // Sin `runner.stop()`: en modo estricto el efecto se monta dos veces y el motor debe seguir vivo.
    return () => {
      offOnline();
      offAuth();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [runner, repositories]);

  return <CustomerDraftsContext.Provider value={runner}>{children}</CustomerDraftsContext.Provider>;
}

function useRunner(): CustomerDraftsRunner {
  const runner = useContext(CustomerDraftsContext);
  if (!runner) throw new Error('useCustomerDrafts necesita <CustomerDraftsProvider>');
  return runner;
}

function useDraftsState(): CustomerDraftsState {
  const runner = useRunner();
  return useSyncExternalStore(runner.subscribe, runner.getState, runner.getState);
}

/** Los clientes sin guardar del usuario, el editado más reciente primero; `loaded` = ya se leyó el teléfono. */
export function useCustomerDrafts(): { drafts: readonly CustomerDraftSummary[]; loaded: boolean } {
  const state = useDraftsState();
  const drafts = useMemo(() => state.drafts.map(summarizeDraft), [state.drafts]);
  return { drafts, loaded: state.loaded };
}

/** Un cliente sin guardar (para continuarlo); `undefined` mientras se lee el teléfono, `null` si no está. */
export function useCustomerDraft(id: string | null): LocalCustomerDraft | null | undefined {
  const state = useDraftsState();
  if (!id) return null;
  if (!state.loaded) return undefined;
  return state.drafts.find((draft) => draft.id === id) ?? null;
}

/** La señal de guardado de la ficha nueva; `null` si aún no hay nada escrito. */
export function useDraftSaveStatus(id: string, isOnline: boolean): DraftSaveStatus | null {
  return draftSaveStatus(useDraftsState(), id, isOnline);
}

/**
 * Las miniaturas de las fotos de un cliente sin guardar: la del archivo, si se tomó en este teléfono; si no, la de Storage
 * (se tomó en otro equipo y ya subió). Las que aún no tienen ninguna de las dos no aparecen.
 */
export function useDraftPhotoUrls(refs: readonly DraftPhotoRef[]): Readonly<Record<string, string>> {
  const { localDrafts, storage } = useRepositories();
  const [urls, setUrls] = useState<Record<string, string>>({});
  const known = useRef(new Set<string>());
  const key = refs.map((ref) => `${ref.photoId}:${ref.uploaded ? 1 : 0}`).join(',');

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      for (const ref of refs) {
        if (known.current.has(ref.photoId)) continue;
        const file = await localDrafts.getPhoto(ref.photoId);
        let url: string | null = file ? URL.createObjectURL(file) : null;
        if (!url && ref.uploaded) {
          const signed = await storage.signedUrl(
            ref.uploaded.thumbPath,
            businessConfig.photos.signedUrlSeconds,
          );
          url = signed.ok ? signed.value : null;
        }
        if (!url || cancelled) continue;
        known.current.add(ref.photoId);
        const found = url;
        setUrls((current) => ({ ...current, [ref.photoId]: found }));
      }
    })();
    return () => {
      cancelled = true;
    };
    // `key` resume `refs`: se vuelve a mirar solo si cambian las fotos o si una ya subió.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, localDrafts, storage]);

  return urls;
}

/** Escribir, guardar fotos, descartar y cerrar un cliente sin guardar. */
export function useCustomerDraftActions() {
  const runner = useRunner();
  return useMemo(
    () => ({
      write: runner.write,
      flush: runner.flush,
      savePhoto: runner.savePhoto,
      discard: runner.discard,
      afterSaved: runner.afterSaved,
    }),
    [runner],
  );
}
