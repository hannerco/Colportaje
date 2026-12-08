// Ronda 44: el motor de los clientes sin guardar (orden de escritura, subida y señal de guardado).
import { describe, expect, it, vi } from 'vitest';
import { emptyDraftData } from '@/domain/customer-draft';
import { ok } from '@/domain/shared/result';
import { localDate } from '@/domain/time';
import type { AuthRepository, ImageCodec } from '@/repositories';
import { fakeConnectivity } from '../../../tests/support/fake-connectivity';
import {
  fakeStorageRepository,
  memoryCloudDrafts,
  memoryLocalDrafts,
  memoryPhotoOutbox,
} from '../../../tests/support/fake-repositories';
import { createCustomerDraftsRunner, draftSaveStatus } from './customer-drafts-runner';

const blank = emptyDraftData({ downPaymentId: 'p-0', method: 'transfer', today: localDate('2026-12-08') });
const codec = {} as ImageCodec;

function setup(online = true) {
  let clock = Date.parse('2026-12-08T15:00:00Z');
  const deps = {
    auth: { getCurrentUserId: async () => 'u-1' } as unknown as AuthRepository,
    connectivity: fakeConnectivity(online),
    customerDrafts: memoryCloudDrafts(),
    localDrafts: memoryLocalDrafts(),
    storage: fakeStorageRepository({ remove: vi.fn(async () => ok(undefined)) }),
    imageCodec: codec,
    photoOutbox: memoryPhotoOutbox(),
  };
  const runner = createCustomerDraftsRunner(deps, { now: () => (clock += 1000), debounceMs: 10_000 });
  return { deps, runner };
}

describe('motor de clientes sin guardar (ronda 44)', () => {
  it('escribe en orden: lo último escrito queda, aunque se escriba muy rápido', async () => {
    const { deps, runner } = setup();
    void runner.write('c-1', { ...blank, name: 'M' });
    void runner.write('c-1', { ...blank, name: 'Ma' });
    await runner.write('c-1', { ...blank, name: 'María' });
    expect(deps.localDrafts.saved.get('c-1')?.data.name).toBe('María');
    expect(runner.getState().drafts.map((d) => d.data.name)).toEqual(['María']);
    runner.stop();
  });

  it('la señal: guardando → guardado al subir; sin señal, «en este teléfono»; vacía, ninguna', async () => {
    const { runner } = setup();
    await runner.write('c-1', { ...blank, name: 'María' });
    expect(draftSaveStatus(runner.getState(), 'c-1', true)).toBe('saving');
    expect(draftSaveStatus(runner.getState(), 'c-1', false)).toBe('local');
    await runner.run();
    expect(draftSaveStatus(runner.getState(), 'c-1', true)).toBe('saved');
    expect(draftSaveStatus(runner.getState(), 'otro', true)).toBeNull();
    runner.stop();
  });

  it('sin señal la ronda espera y la señal dice «en este teléfono»', async () => {
    const { runner } = setup(false);
    await runner.write('c-1', { ...blank, name: 'María' });
    await runner.run();
    expect(runner.getState().waiting).toBe(true);
    expect(draftSaveStatus(runner.getState(), 'c-1', true)).toBe('local');
    runner.stop();
  });

  it('descartar justo después de escribir no se deshace con la escritura pendiente', async () => {
    const { deps, runner } = setup(false);
    void runner.write('c-1', { ...blank, name: 'María' });
    await runner.discard('c-1');
    expect(runner.getState().drafts).toEqual([]);
    expect(deps.localDrafts.saved.get('c-1')?.discarded).toBe(true);
    runner.stop();
  });

  it('con señal, cuando «Descartar» termina ya no está en la nube', async () => {
    const { deps, runner } = setup();
    await runner.write('c-1', { ...blank, name: 'María' });
    await runner.run();
    expect(deps.customerDrafts.saved.has('c-1')).toBe(true);
    await runner.discard('c-1');
    expect(deps.customerDrafts.saved.has('c-1')).toBe(false);
    expect(deps.localDrafts.saved.has('c-1')).toBe(false);
    runner.stop();
  });

  it('descartar lo quita de la lista al instante', async () => {
    const { runner } = setup();
    await runner.write('c-1', { ...blank, name: 'María' });
    await runner.discard('c-1');
    expect(runner.getState().drafts).toEqual([]);
    runner.stop();
  });
});
