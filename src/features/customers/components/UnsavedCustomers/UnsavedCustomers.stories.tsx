import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import type { CustomerDraftSummary } from '@/domain/customer-draft';
import { UnsavedCustomers } from './UnsavedCustomers';

const NOW = new Date('2026-12-08T20:00:00Z');
const DRAFTS: CustomerDraftSummary[] = [
  {
    id: 'd1',
    name: 'María Gómez',
    firstName: 'María',
    phone: null,
    bookCount: 2,
    total: 170_000,
    editedAt: new Date('2026-12-08T19:50:00Z'),
  },
  {
    id: 'd2',
    name: null,
    firstName: null,
    phone: '310 555 0123',
    bookCount: 0,
    total: 0,
    editedAt: new Date('2026-12-07T15:00:00Z'),
  },
];

const meta = {
  title: 'Pantallas/Clientes/Piezas/Clientes sin guardar',
  component: UnsavedCustomers,
  args: {
    drafts: DRAFTS,
    now: NOW,
    continueHref: (id) => `#sin-guardar-${id}`,
    onContinue: fn(),
    onDiscard: fn(),
  },
  parameters: {
    // Los marcos repiten la pieza (y su región «Sin guardar») en la misma página.
    a11y: { config: { rules: [{ id: 'landmark-unique', enabled: false }] } },
    design: {
      ficha: 'Prop-16 (ronda 44): Lista-singuardar-* (celular A) y Escritorio-singuardar-* (escritorio B)',
      version: 'v1.1',
      iteration: 1,
      whenToUse: ['Arriba de la lista de Clientes: en Todos y al buscar.'],
      whenNotToUse: ['En Deudores, Saldados o Archivados: un cliente sin guardar no es deudor ni saldado.'],
      usedIn: ['Clientes'],
    },
    docs: {
      description: {
        component:
          'Clientes sin guardar (BR-CUS-18): marcados como borrador (la marca del Abibono en borrador: borde punteado y lápiz). Tocar la fila continúa; descartar siempre pregunta. En celular se descarta deslizando la fila a la izquierda; en escritorio, con la basurita. No cuentan en nada.',
      },
    },
  },
} satisfies Meta<typeof UnsavedCustomers>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Explorar: Story = {};

export const Uno: Story = { args: { drafts: [DRAFTS[0]!] } };

/** Escritorio: la basurita pregunta «¿Descartar a María?» antes de borrar. */
export const DescartarEscritorio: Story = {
  name: 'Descartar · escritorio',
  globals: { platform: 'desktop' },
  play: async ({ canvasElement, args }) => {
    const frame = canvasElement.querySelector<HTMLElement>('figure.sb-frame')!;
    await userEvent.click(within(frame).getByRole('button', { name: 'Descartar a María Gómez' }));
    const dialog = await within(document.body).findByRole('alertdialog', { name: '¿Descartar a María?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Descartar' }));
    await waitFor(() => expect(args.onDiscard).toHaveBeenCalledWith('d1'));
  },
};

/** Celular: el botón «Descartar» aparece al deslizar la fila (o al llegar a él con el teclado). */
export const DescartarMovil: Story = {
  name: 'Descartar · móvil',
  globals: { platform: 'mobile' },
  play: async ({ canvasElement, args }) => {
    const frame = canvasElement.querySelector<HTMLElement>('figure.sb-frame')!;
    const discard = within(frame).getByRole('button', { name: 'Descartar este cliente' });
    discard.focus();
    await waitFor(() => expect(discard.closest('li')?.hasAttribute('data-swiped')).toBe(true));
    await userEvent.click(discard);
    const dialog = await within(document.body).findByRole('alertdialog', {
      name: '¿Descartar este cliente?',
    });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Descartar' }));
    await waitFor(() => expect(args.onDiscard).toHaveBeenCalledWith('d2'));
  },
};
