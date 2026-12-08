import { z } from 'zod';
import type { CustomerDraft } from '@/domain/customer-draft';
import { appError, COMMON_ERROR_CODES } from '@/domain/shared/errors';
import { err, ok } from '@/domain/shared/result';
import type { CustomerDraftRepository, DraftSaveOutcome } from '@/repositories';
import { parseCustomerDraftData } from '../customer-draft-schema';
import type { GetSupabaseClient } from './client';
import type { Json } from './database.types';
import { mapPostgrestError, mapRpcError } from './errors';

const rowSchema = z.object({ id: z.uuid(), data: z.unknown(), edited_at: z.string() });
const outcomeSchema = z.enum(['saved', 'stale', 'customer']);

/** Clientes sin guardar en la nube (ronda 44, ADR-0056): tabla `customer_draft`, escrita con `save_customer_draft`. */
export function createSupabaseCustomerDraftRepository(getClient: GetSupabaseClient): CustomerDraftRepository {
  return {
    async list() {
      const { data, error } = await getClient()
        .from('customer_draft')
        .select('id, data, edited_at')
        .order('edited_at', { ascending: false });
      if (error) return err(mapPostgrestError(error));
      const drafts: CustomerDraft[] = [];
      for (const raw of data) {
        const row = rowSchema.safeParse(raw);
        const parsed = row.success ? parseCustomerDraftData(row.data.data) : null;
        // Uno que no encaja (lo escribió otra versión) no rompe la lista: se omite.
        if (row.success && parsed)
          drafts.push({ id: row.data.id, editedAt: new Date(row.data.edited_at), data: parsed });
      }
      return ok(drafts);
    },

    async save(draft) {
      const { data, error } = await getClient().rpc('save_customer_draft', {
        p_id: draft.id,
        // Texto, números y listas: JSON tal cual.
        p_data: draft.data as unknown as Json,
        p_edited_at: draft.editedAt.toISOString(),
      });
      if (error) return err(mapRpcError(error, [COMMON_ERROR_CODES.FORBIDDEN]));
      const outcome = outcomeSchema.safeParse(data);
      return outcome.success
        ? ok<DraftSaveOutcome>(outcome.data)
        : err(appError(COMMON_ERROR_CODES.UNEXPECTED, { message: `save_customer_draft: ${String(data)}` }));
    },

    async remove(id) {
      const { error } = await getClient().from('customer_draft').delete().eq('id', id);
      return error ? err(mapPostgrestError(error)) : ok(undefined);
    },
  };
}
