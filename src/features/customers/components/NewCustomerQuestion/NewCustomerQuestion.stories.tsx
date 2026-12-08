import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import type { CustomerDraftSummary } from '@/domain/customer-draft';
import { Button } from '@/ui/atoms/Button';
import {
  NewCustomerQuestion,
  type NewCustomerQuestionProps,
  type NewCustomerQuestionStep,
} from './NewCustomerQuestion';

const NOW = new Date('2026-12-08T20:00:00Z');
const MARIA: CustomerDraftSummary = {
  id: 'd1',
  name: 'María Gómez',
  firstName: 'María',
  phone: null,
  bookCount: 2,
  total: 170_000,
  editedAt: new Date('2026-12-08T19:50:00Z'),
};
const SIN_NOMBRE: CustomerDraftSummary = {
  id: 'd2',
  name: null,
  firstName: null,
  phone: '310 555 0123',
  bookCount: 0,
  total: 0,
  editedAt: new Date('2026-12-07T15:00:00Z'),
};

function Demo(args: NewCustomerQuestionProps) {
  const [step, setStep] = useState<NewCustomerQuestionStep>(null);
  return (
    <>
      <Button onClick={() => setStep('question')}>Nuevo cliente</Button>
      <NewCustomerQuestion {...args} step={step} onStepChange={setStep} />
    </>
  );
}

const meta = {
  title: 'Pantallas/Clientes/Piezas/Nuevo cliente con clientes sin guardar',
  component: NewCustomerQuestion,
  render: (args) => <Demo {...args} />,
  args: {
    drafts: [MARIA],
    now: NOW,
    step: null,
    onStepChange: () => {},
    continueHref: (id) => `#sin-guardar-${id}`,
    onContinue: fn(),
    onCreateAnother: fn(),
  },
  parameters: {
    a11y: { config: { rules: [{ id: 'aria-hidden-focus', enabled: false }] } },
    design: {
      ficha: 'Prop-16 (ronda 44): Lista-singuardar-pregunta y Escritorio-singuardar-pregunta',
      version: 'v1.1',
      iteration: 1,
      whenToUse: ['Al tocar «Nuevo cliente» (desde cualquiera de sus ubicaciones) con clientes sin guardar.'],
      whenNotToUse: ['Sin clientes sin guardar: «Nuevo cliente» abre la ficha en blanco sin preguntar.'],
      usedIn: ['Clientes', 'Navegación'],
    },
    docs: {
      description: {
        component:
          'Empuja a terminar el cliente sin guardar más reciente («Continuar con María», principal) y deja, discreta, «Crear otro cliente», que pregunta otra vez. Si confirma, los sin guardar siguen en Clientes (BR-CUS-18). Celular: hoja con el más reciente; escritorio: ventana de 480 con todos.',
      },
    },
  },
} satisfies Meta<typeof NewCustomerQuestion>;

export default meta;
type Story = StoryObj<typeof meta>;

const openQuestion = async (canvasElement: HTMLElement, title: string) => {
  const frame = canvasElement.querySelector<HTMLElement>('figure.sb-frame')!;
  await userEvent.click(within(frame).getByRole('button', { name: 'Nuevo cliente' }));
  return within(document.body).findByRole('alertdialog', { name: title });
};

/** Uno: «Continuar con María» lleva a terminarlo. */
export const Uno: Story = {
  play: async ({ canvasElement, args }) => {
    const dialog = await openQuestion(canvasElement, 'Tienes un cliente sin guardar');
    expect(dialog.textContent).toContain('María Gómez');
    expect(dialog.textContent).toContain('hace 10 min · 2 libros · $170.000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Continuar con María' }));
    expect(args.onContinue).toHaveBeenCalledWith('d1');
  },
};

/** «Crear otro cliente» pregunta otra vez; «Volver» regresa a la primera pregunta; confirmar abre uno en blanco. */
export const CrearOtro: Story = {
  name: 'Crear otro cliente',
  play: async ({ canvasElement, args }) => {
    const first = await openQuestion(canvasElement, 'Tienes un cliente sin guardar');
    await userEvent.click(within(first).getByRole('button', { name: 'Crear otro cliente' }));
    const second = await within(document.body).findByRole('alertdialog', {
      name: '¿Dejar a María sin guardar y crear otro cliente?',
    });
    await userEvent.click(within(second).getByRole('button', { name: 'Volver' }));
    const again = await within(document.body).findByRole('alertdialog', {
      name: 'Tienes un cliente sin guardar',
    });
    await userEvent.click(within(again).getByRole('button', { name: 'Crear otro cliente' }));
    const confirm = await within(document.body).findByRole('alertdialog', {
      name: '¿Dejar a María sin guardar y crear otro cliente?',
    });
    await userEvent.click(within(confirm).getByRole('button', { name: 'Crear otro cliente' }));
    await waitFor(() => expect(args.onCreateAnother).toHaveBeenCalled());
    expect(args.onContinue).not.toHaveBeenCalled();
  },
};

/** Dos (uno sin nombre): el más reciente manda; en escritorio, el otro se ve con su «Continuar». */
export const Dos: Story = {
  args: { drafts: [MARIA, SIN_NOMBRE] },
  play: async ({ canvasElement }) => {
    const dialog = await openQuestion(canvasElement, 'Tienes 2 clientes sin guardar');
    expect(within(dialog).getByRole('button', { name: 'Continuar con María' })).toBeTruthy();
  },
};

/** Sin nombre: «Continuar» y «¿Dejar este cliente sin guardar…?» (ronda 44). */
export const SinNombre: Story = {
  name: 'Sin nombre',
  args: { drafts: [SIN_NOMBRE] },
  play: async ({ canvasElement }) => {
    const dialog = await openQuestion(canvasElement, 'Tienes un cliente sin guardar');
    expect(dialog.textContent).toContain('Sin nombre');
    expect(dialog.textContent).toContain('ayer · 310 555 0123');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crear otro cliente' }));
    await within(document.body).findByRole('alertdialog', {
      name: '¿Dejar este cliente sin guardar y crear otro cliente?',
    });
  },
};
