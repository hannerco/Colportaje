import { z } from 'zod';
import { CUSTOMER_DRAFT_VERSION, type CustomerDraftData } from '@/domain/customer-draft';
import type { LocalDate } from '@/domain/time';

/**
 * La forma de un cliente sin guardar (ronda 44), para leerlo de la nube o del teléfono: lo guardado lo escribió otra
 * versión de la app u otro equipo, así que se revisa antes de usarlo. Si no encaja, se omite (no rompe la lista).
 */
const localDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .transform((value) => value as LocalDate);
const cop = z.number().int();

const photoRef = z.object({
  photoId: z.uuid(),
  uploaded: z
    .object({ path: z.string().min(1), thumbPath: z.string().min(1), bytes: z.number().int().nonnegative() })
    .nullable(),
});

export const customerDraftDataSchema = z.object({
  version: z.literal(CUSTOMER_DRAFT_VERSION),
  name: z.string(),
  phone: z.string(),
  address: z.string(),
  info: z.string(),
  avatarEmoji: z.string().nullable(),
  location: z
    .object({ latitude: z.number(), longitude: z.number(), accuracyMeters: z.number().nullable() })
    .nullable(),
  books: z.array(
    z.object({
      copyId: z.uuid(),
      titleName: z.string(),
      number: z.number().int(),
      price: cop.nullable(),
      imageUrl: z.string().nullable(),
      agreedPrice: cop.nullable(),
      soldOn: localDate,
    }),
  ),
  downPayment: z.object({
    paymentId: z.uuid(),
    amount: cop.nullable(),
    method: z.enum(['cash', 'transfer']),
    paidOn: localDate,
  }),
  schedule: z.array(z.object({ id: z.uuid(), dueDate: localDate.nullable(), amount: cop })),
  photos: z.array(photoRef),
  invoices: z.array(
    z.object({
      invoiceId: z.uuid(),
      number: z.string().nullable(),
      date: localDate.nullable(),
      photos: z.array(photoRef),
    }),
  ),
}) satisfies z.ZodType<CustomerDraftData, unknown>;

/** Lo guardado, si tiene la forma esperada; si no, `null`. */
export const parseCustomerDraftData = (value: unknown): CustomerDraftData | null => {
  const parsed = customerDraftDataSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
};
