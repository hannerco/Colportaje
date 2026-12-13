// Repositorios falsos para pruebas de casos de uso: cada método es un `vi.fn()` que se puede sobrescribir.
// Al agregar un método a un puerto basta con sumarlo aquí (las pruebas que no lo usan no cambian).
import { vi } from 'vitest';
import type { CustomerDraft } from '@/domain/customer-draft';
import { ok } from '@/domain/shared/result';
import type {
  CopyRepository,
  CustomerDraftRepository,
  CustomerRepository,
  LocalCustomerDraft,
  LocalDraftStore,
  InvoiceRepository,
  MoneyRepository,
  PaymentRepository,
  PendingPhoto,
  PhotoOutbox,
  PhotoRepository,
  StorageRepository,
  TitleRepository,
} from '@/repositories';

export const fakeCopyRepository = (overrides: Partial<CopyRepository> = {}): CopyRepository => ({
  getHistory: vi.fn(),
  addBatch: vi.fn(),
  listStock: vi.fn(),
  listInStockOfTitle: vi.fn(),
  listFlagged: vi.fn(),
  listForStocktake: vi.fn(),
  listAll: vi.fn(),
  getDetail: vi.fn(),
  updateReceivedDate: vi.fn(),
  assignToCustomer: vi.fn(),
  updateSoldAt: vi.fn(),
  returnFromCustomer: vi.fn(),
  updateAgreedPrice: vi.fn(),
  flag: vi.fn(),
  resolveIssue: vi.fn(),
  undoResolveIssue: vi.fn(),
  delete: vi.fn(),
  undoDelete: vi.fn(),
  returnToLeader: vi.fn(),
  undoReturnToLeader: vi.fn(),
  ...overrides,
});

export const fakeCustomerRepository = (overrides: Partial<CustomerRepository> = {}): CustomerRepository => ({
  getAccountData: vi.fn(),
  getDetailData: vi.fn(),
  create: vi.fn(),
  saveNew: vi.fn(),
  update: vi.fn(),
  listDuplicateCandidates: vi.fn(),
  listRefs: vi.fn(),
  getRefs: vi.fn(),
  getDiscardSummary: vi.fn(),
  listForCustomerList: vi.fn(),
  setLocation: vi.fn(),
  archive: vi.fn(),
  restore: vi.fn(),
  discardNew: vi.fn(),
  ...overrides,
});

export const fakeTitleRepository = (overrides: Partial<TitleRepository> = {}): TitleRepository => ({
  listActive: vi.fn(),
  getMany: vi.fn(),
  listAll: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  uploadCover: vi.fn(),
  ...overrides,
});

export const fakePaymentRepository = (overrides: Partial<PaymentRepository> = {}): PaymentRepository => ({
  resolveScheduleExcess: vi.fn(),
  setCreationDownPayment: vi.fn(),
  registerCollected: vi.fn(),
  updateCollected: vi.fn(),
  delete: vi.fn(),
  applyPlan: vi.fn(),
  scheduleSingle: vi.fn(),
  updateScheduledAmount: vi.fn(),
  correctScheduledDate: vi.fn(),
  cancelScheduled: vi.fn(),
  reschedule: vi.fn(),
  collect: vi.fn(),
  uncollect: vi.fn(),
  getHistory: vi.fn(),
  ...overrides,
});

export const fakePhotoRepository = (overrides: Partial<PhotoRepository> = {}): PhotoRepository => ({
  create: vi.fn(),
  softDelete: vi.fn(),
  listOfCustomer: vi.fn(),
  getPaths: vi.fn(),
  totalBytes: vi.fn(),
  ...overrides,
});

export const fakeStorageRepository = (overrides: Partial<StorageRepository> = {}): StorageRepository => ({
  upload: vi.fn(),
  signedUrl: vi.fn(),
  remove: vi.fn(),
  ...overrides,
});

export const fakeInvoiceRepository = (overrides: Partial<InvoiceRepository> = {}): InvoiceRepository => ({
  listOfCustomer: vi.fn(),
  createWithPhoto: vi.fn(),
  addPhoto: vi.fn(),
  update: vi.fn(),
  deletePhoto: vi.fn(),
  ...overrides,
});

export const fakeMoneyRepository = (overrides: Partial<MoneyRepository> = {}): MoneyRepository => ({
  listPayments: vi.fn(),
  listDeposits: vi.fn(),
  getDeposit: vi.fn(),
  saveDepositDraft: vi.fn(),
  deleteDepositDraft: vi.fn(),
  confirmDeposit: vi.fn(),
  updateDepositNote: vi.fn(),
  reopenDeposit: vi.fn(),
  ...overrides,
});

/** Bandeja de fotos en memoria (ADR-0054), con la misma semántica que la de IndexedDB. */
export const memoryPhotoOutbox = (
  initial: readonly PendingPhoto[] = [],
): PhotoOutbox & {
  readonly saved: Map<string, PendingPhoto>;
} => {
  const saved = new Map(initial.map((photo) => [photo.photoId, photo]));
  return {
    saved,
    put: vi.fn(async (photos: readonly PendingPhoto[]) => {
      for (const photo of photos) saved.set(photo.photoId, photo);
    }),
    list: vi.fn(async () => [...saved.values()]),
    remove: vi.fn(async (photoId: string) => {
      saved.delete(photoId);
    }),
  };
};

/** Clientes sin guardar del teléfono en memoria (ronda 44), con la misma semántica que los de IndexedDB. */
export const memoryLocalDrafts = (
  initial: readonly LocalCustomerDraft[] = [],
): LocalDraftStore & {
  readonly saved: Map<string, LocalCustomerDraft>;
  readonly files: Map<string, { draftId: string; file: Blob }>;
} => {
  const saved = new Map(initial.map((draft) => [draft.id, draft]));
  const files = new Map<string, { draftId: string; file: Blob }>();
  return {
    saved,
    files,
    list: async () => [...saved.values()],
    get: async (id) => saved.get(id) ?? null,
    put: async (draft) => {
      saved.set(draft.id, draft);
    },
    update: async (id, change) => {
      const current = saved.get(id) ?? null;
      const next = change(current);
      if (next) saved.set(id, next);
      return next ?? current;
    },
    remove: async (id) => {
      saved.delete(id);
      for (const [photoId, photo] of files) if (photo.draftId === id) files.delete(photoId);
    },
    putPhoto: async ({ draftId, photoId, file }) => {
      files.set(photoId, { draftId, file });
    },
    getPhoto: async (photoId) => files.get(photoId)?.file ?? null,
    removePhoto: async (photoId) => {
      files.delete(photoId);
    },
    clear: async () => {
      saved.clear();
      files.clear();
    },
  };
};

/** La nube de clientes sin guardar en memoria (ronda 44): gana lo más nuevo y no revive un cliente ya guardado. */
export const memoryCloudDrafts = (
  initial: readonly CustomerDraft[] = [],
): CustomerDraftRepository & {
  readonly saved: Map<string, CustomerDraft>;
  readonly customers: Set<string>;
} => {
  const saved = new Map(initial.map((draft) => [draft.id, draft]));
  const customers = new Set<string>();
  return {
    saved,
    customers,
    list: vi.fn(async () => ok([...saved.values()])),
    save: vi.fn(async (draft: CustomerDraft) => {
      if (customers.has(draft.id)) return ok('customer' as const);
      const current = saved.get(draft.id);
      if (current && current.editedAt.getTime() > draft.editedAt.getTime()) return ok('stale' as const);
      saved.set(draft.id, draft);
      return ok('saved' as const);
    }),
    remove: vi.fn(async (id: string) => {
      saved.delete(id);
      return ok(undefined);
    }),
  };
};
