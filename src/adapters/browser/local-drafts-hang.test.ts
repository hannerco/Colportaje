import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyDraftData } from '@/domain/customer-draft';
import { localDate } from '@/domain/time';
import type { LocalCustomerDraft } from '@/repositories';

// IndexedDB que nunca responde (como Safari del iPhone a veces al abrir la base).
vi.mock('idb-keyval', () => {
  const never = () => new Promise<never>(() => undefined);
  return {
    createStore: () => ({}),
    set: never,
    get: never,
    entries: never,
    del: never,
    update: never,
    clear: never,
  };
});

const { createIndexedDbLocalDrafts } = await import('./local-drafts');

const draft: LocalCustomerDraft = {
  id: '7d1f3c1e-8f7b-4b8a-9d55-6f0e3c2a1b01',
  ownerId: 'u1',
  editedAt: new Date('2026-12-08T15:00:00Z'),
  data: {
    ...emptyDraftData({
      downPaymentId: '7d1f3c1e-8f7b-4b8a-9d55-6f0e3c2a1b02',
      method: 'transfer',
      today: localDate('2026-12-08'),
    }),
    name: 'María',
  },
  syncedEditedAt: null,
  discarded: false,
  uploads: {},
};

afterEach(() => vi.useRealTimers());

describe('clientes sin guardar con IndexedDB que no responde (ronda 44)', () => {
  it('no se queda esperando: quedan en memoria mientras la app siga abierta, con sus fotos', async () => {
    vi.useFakeTimers();
    const local = createIndexedDbLocalDrafts({ drafts: 'colgada', photos: 'colgada-fotos' }, 100);
    // Avanza el reloj hasta que la operación termine (leer un archivo no depende del reloj).
    const settle = async <T>(work: Promise<T>) => {
      let done = false;
      void work.finally(() => (done = true));
      for (let i = 0; i < 50 && !done; i++) await vi.advanceTimersByTimeAsync(100);
      return work;
    };

    await settle(local.put(draft));
    expect((await settle(local.list())).map((d) => d.id)).toEqual([draft.id]);
    await settle(local.putPhoto({ draftId: draft.id, photoId: 'f1', file: new Blob(['x']) }));
    expect(await settle(local.getPhoto('f1'))).not.toBeNull();
    await settle(local.remove(draft.id));
    expect(await settle(local.list())).toEqual([]);
  });
});
