// Ronda 44 (ADR-0056, BR-CUS-18): clientes sin guardar en el teléfono y en la nube.
import { describe, expect, it, vi } from 'vitest';
import { emptyDraftData, type CustomerDraftData } from '@/domain/customer-draft';
import { appError } from '@/domain/shared/errors';
import { err, ok } from '@/domain/shared/result';
import { localDate } from '@/domain/time';
import type { AuthRepository, ImageCodec, LocalCustomerDraft } from '@/repositories';
import { fakeConnectivity } from '../../../tests/support/fake-connectivity';
import {
  fakeStorageRepository,
  memoryCloudDrafts,
  memoryLocalDrafts,
  memoryPhotoOutbox,
} from '../../../tests/support/fake-repositories';
import { handOverDraft, isSynced, markDiscarded, syncDrafts, writeDraft } from './use-cases/customer-drafts';

const OWNER = 'u-1';
const ID = 'c-1';
const T1 = new Date('2026-12-08T15:00:00Z');
const T2 = new Date('2026-12-08T15:05:00Z');
const blank = emptyDraftData({ downPaymentId: 'p-0', method: 'transfer', today: localDate('2026-12-08') });
const maria: CustomerDraftData = { ...blank, name: 'María Gómez' };
const codec: ImageCodec = {
  decode: async () => ({ width: 800, height: 600, source: null }),
  encodeImage: async () => new Blob([new Uint8Array(100)], { type: 'image/webp' }),
};

const local = (over: Partial<LocalCustomerDraft> = {}): LocalCustomerDraft => ({
  id: ID,
  ownerId: OWNER,
  data: maria,
  editedAt: T1,
  syncedEditedAt: null,
  discarded: false,
  uploads: {},
  ...over,
});

function setup({
  online = true,
  phone = [] as LocalCustomerDraft[],
  cloud = [] as { id: string; editedAt: Date; data: CustomerDraftData }[],
} = {}) {
  return {
    auth: { getCurrentUserId: async () => OWNER } as unknown as AuthRepository,
    connectivity: fakeConnectivity(online),
    customerDrafts: memoryCloudDrafts(cloud),
    localDrafts: memoryLocalDrafts(phone),
    storage: fakeStorageRepository({
      upload: vi.fn(async () => ok(undefined)),
      remove: vi.fn(async () => ok(undefined)),
    }),
    imageCodec: codec,
    photoOutbox: memoryPhotoOutbox(),
  };
}

describe('escribir en el teléfono', () => {
  it('lo escrito queda en el teléfono al instante, sin señal también, a nombre de quien lo escribe', async () => {
    const deps = setup({ online: false });
    await writeDraft(deps, { id: ID, data: maria, editedAt: T1 });
    expect(deps.localDrafts.saved.get(ID)).toEqual(local());
  });

  it('volver a escribir conserva lo que ya subió', async () => {
    const files = { path: 'u-1/customer_info/f.webp', thumbPath: 'u-1/customer_info/f_t.webp', bytes: 9 };
    const deps = setup({ phone: [local({ syncedEditedAt: T1, uploads: { f: files } })] });
    await writeDraft(deps, { id: ID, data: { ...maria, phone: '310' }, editedAt: T2 });
    expect(deps.localDrafts.saved.get(ID)).toMatchObject({
      syncedEditedAt: T1,
      uploads: { f: files },
      editedAt: T2,
    });
    expect(isSynced(deps.localDrafts.saved.get(ID)!)).toBe(false);
  });

  it('si se borra todo lo escrito, no queda cliente sin guardar (se oculta y la sincronización lo borra)', async () => {
    const deps = setup({ phone: [local()] });
    await writeDraft(deps, { id: ID, data: blank, editedAt: T2 });
    expect(deps.localDrafts.saved.get(ID)?.discarded).toBe(true);
    await syncDrafts(deps, 0);
    expect(deps.localDrafts.saved.size).toBe(0);
  });
});

describe('descartar', () => {
  it('uno que nunca subió queda marcado hasta que la sincronización lo confirme, y luego se borra con sus fotos', async () => {
    const deps = setup({ phone: [local()] });
    deps.localDrafts.files.set('f', { draftId: ID, file: new Blob(['x']) });
    await markDiscarded(deps, ID);
    expect(deps.localDrafts.saved.get(ID)?.discarded).toBe(true);
    await syncDrafts(deps, 0);
    expect(deps.localDrafts.saved.size).toBe(0);
    expect(deps.localDrafts.files.size).toBe(0);
  });

  it('si una subida en curso lo dejó en la nube, no vuelve: la sincronización lo borra allá', async () => {
    const deps = setup({
      phone: [local({ discarded: true })],
      cloud: [{ id: ID, editedAt: T1, data: maria }],
    });
    await syncDrafts(deps, 0);
    expect(deps.customerDrafts.saved.size).toBe(0);
    expect(deps.localDrafts.saved.size).toBe(0);
  });

  it('uno que ya está en la nube se oculta y la sincronización lo borra allá, con sus fotos', async () => {
    const files = { path: 'u-1/customer_info/f.webp', thumbPath: 'u-1/customer_info/f_t.webp', bytes: 9 };
    const data = { ...maria, photos: [{ photoId: 'f', uploaded: files }] };
    const deps = setup({
      phone: [local({ data, syncedEditedAt: T1 })],
      cloud: [{ id: ID, editedAt: T1, data }],
    });
    await markDiscarded(deps, ID);
    expect(deps.localDrafts.saved.get(ID)?.discarded).toBe(true);
    await syncDrafts(deps, 0);
    expect(deps.customerDrafts.saved.size).toBe(0);
    expect(deps.storage.remove).toHaveBeenCalledWith([files.path, files.thumbPath]);
    expect(deps.localDrafts.saved.size).toBe(0);
  });
});

describe('sincronizar con la nube', () => {
  it('sin señal espera: nada sale del teléfono', async () => {
    const deps = setup({ online: false, phone: [local()] });
    expect(await syncDrafts(deps, 0)).toEqual({ waiting: true });
    expect(deps.customerDrafts.saved.size).toBe(0);
  });

  it('sube lo escrito y queda marcado como en la nube', async () => {
    const deps = setup({ phone: [local()] });
    expect(await syncDrafts(deps, 0)).toEqual({ waiting: false });
    expect(deps.customerDrafts.saved.get(ID)).toEqual({ id: ID, editedAt: T1, data: maria });
    expect(isSynced(deps.localDrafts.saved.get(ID)!)).toBe(true);
  });

  it('sube primero las fotos (a su ruta definitiva) y luego lo escrito, con las fotos ya subidas', async () => {
    const data = { ...maria, photos: [{ photoId: 'f', uploaded: null }] };
    const deps = setup({ phone: [local({ data })] });
    deps.localDrafts.files.set('f', {
      draftId: ID,
      file: new Blob([new Uint8Array(10)], { type: 'image/jpeg' }),
    });
    await syncDrafts(deps, 0);
    const pushed = deps.customerDrafts.saved.get(ID)!;
    expect(pushed.data.photos).toEqual([
      {
        photoId: 'f',
        uploaded: {
          path: 'u-1/customer_info/f.webp',
          thumbPath: 'u-1/customer_info/f.thumb.webp',
          bytes: 200,
        },
      },
    ]);
  });

  it('baja lo escrito en otro equipo y gana lo más nuevo', async () => {
    const newer = { ...maria, phone: '310 555 0123' };
    const deps = setup({
      phone: [local({ syncedEditedAt: T1 })],
      cloud: [
        { id: ID, editedAt: T2, data: newer },
        { id: 'c-2', editedAt: T1, data: { ...blank, name: 'Pedro' } },
      ],
    });
    await syncDrafts(deps, 0);
    expect(deps.localDrafts.saved.get(ID)).toMatchObject({ data: newer, editedAt: T2, syncedEditedAt: T2 });
    expect(deps.localDrafts.saved.get('c-2')).toMatchObject({ ownerId: OWNER, syncedEditedAt: T1 });
  });

  it('lo escrito aquí después de lo de la nube no se pisa: se sube', async () => {
    const mine = { ...maria, info: 'Vive cerca de la iglesia' };
    const deps = setup({
      phone: [local({ data: mine, editedAt: T2, syncedEditedAt: T1 })],
      cloud: [{ id: ID, editedAt: T1, data: maria }],
    });
    await syncDrafts(deps, 0);
    expect(deps.customerDrafts.saved.get(ID)?.data).toEqual(mine);
    expect(deps.localDrafts.saved.get(ID)?.data).toEqual(mine);
  });

  it('si el cliente ya se guardó en otro equipo, sus fotos de aquí pasan a la ficha y el borrador se va', async () => {
    const data = { ...maria, photos: [{ photoId: 'f', uploaded: null }] };
    const deps = setup({ phone: [local({ data })] });
    deps.localDrafts.files.set('f', { draftId: ID, file: new Blob([new Uint8Array(10)]) });
    deps.customerDrafts.customers.add(ID);
    await syncDrafts(deps, 0);
    expect(deps.localDrafts.saved.size).toBe(0);
    expect([...deps.photoOutbox.saved.values()]).toEqual([
      expect.objectContaining({
        photoId: 'f',
        customerId: ID,
        file: null,
        uploaded: expect.objectContaining({ path: 'u-1/customer_info/f.webp' }),
        target: { type: 'customer_info' },
      }),
    ]);
  });

  it('uno que ya estuvo en la nube y ya no está (se guardó o descartó en otro equipo) se quita de aquí', async () => {
    const deps = setup({ phone: [local({ syncedEditedAt: T1 })] });
    await syncDrafts(deps, 0);
    expect(deps.localDrafts.saved.size).toBe(0);
  });

  it('si la nube no responde, espera y no pierde nada', async () => {
    const deps = setup({ phone: [local()] });
    vi.mocked(deps.customerDrafts.save).mockResolvedValueOnce(err(appError('NETWORK_ERROR')));
    expect(await syncDrafts(deps, 0)).toEqual({ waiting: true });
    expect(isSynced(deps.localDrafts.saved.get(ID)!)).toBe(false);
  });
});

describe('al guardar el cliente', () => {
  it('sus fotos van a la bandeja (las ya subidas sin archivo) y el borrador se borra del teléfono', async () => {
    const files = {
      path: 'u-1/customer_invoice/g.webp',
      thumbPath: 'u-1/customer_invoice/g_t.webp',
      bytes: 9,
    };
    const data: CustomerDraftData = {
      ...maria,
      photos: [{ photoId: 'f', uploaded: null }],
      invoices: [
        {
          invoiceId: 'i',
          number: '0012',
          date: localDate('2026-12-08'),
          photos: [
            { photoId: 'g', uploaded: files },
            { photoId: 'h', uploaded: null }, // tomada en otro equipo y aún sin subir: no está aquí
          ],
        },
      ],
    };
    const deps = setup({ phone: [local({ data })] });
    const file = new Blob(['x']);
    deps.localDrafts.files.set('f', { draftId: ID, file });
    const queued = await handOverDraft(deps, { draft: deps.localDrafts.saved.get(ID)!, now: 100 });
    expect(queued).toBe(2);
    expect(deps.localDrafts.saved.size).toBe(0);
    const outbox = [...deps.photoOutbox.saved.values()];
    expect(outbox.map((p) => [p.photoId, p.file, p.uploaded ?? null, p.target.type])).toEqual([
      ['f', file, null, 'customer_info'],
      ['g', null, files, 'customer_invoice'],
    ]);
    expect(outbox[1]!.target).toMatchObject({ createsInvoice: true, number: '0012' });
  });
});
