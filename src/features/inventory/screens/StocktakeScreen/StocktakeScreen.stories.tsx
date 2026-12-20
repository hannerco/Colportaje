import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor } from 'storybook/test';
import { copy } from '@/copy/es';
import { buildStocktake, type StocktakeCopy, type StocktakeScope } from '@/domain/stocktake';
import type { Title } from '@/domain/title';
import { Banner } from '@/ui/molecules/Banner';
import { APP_NAV_ITEMS, NAV_HREFS, ShellScreen } from '@/features/shell';
import { ToastProvider, useToast } from '@/ui/molecules/Toast';
import { usePlatform } from '@/ui/platform';
import { StocktakeScreen } from './StocktakeScreen';

type Line = [
  name: string,
  category: 'cultural' | 'religious',
  sold: number,
  lost: number,
  inStock: number,
  flagged: number,
  pub: number,
  col: number,
];

/** Los datos del lienzo (propuesta 19): catálogo real, un perdido en «Jugos, batidos y bebidas». */
const LINES: Line[] = [
  ['Me casaría de nuevo contigo', 'cultural', 6, 0, 0, 0, 104000, 52000],
  ['El lenguaje del amor', 'cultural', 5, 0, 1, 0, 104000, 52000],
  ['Estoy aquí, para ser feliz', 'cultural', 3, 0, 2, 0, 104000, 52000],
  ['Familias felices, no perfectas', 'cultural', 3, 0, 1, 0, 164000, 98400],
  ['Jugos, batidos y bebidas', 'cultural', 1, 1, 2, 0, 164000, 82000],
  ['Un corazón tranquilo', 'cultural', 2, 0, 1, 0, 112000, 56000],
  ['El difícil arte de ser padres', 'cultural', 1, 0, 3, 0, 95000, 47500],
  ['Psiconutrición', 'cultural', 1, 0, 2, 0, 156000, 78000],
  ['Había una vez un zoológico', 'cultural', 0, 0, 3, 0, 64000, 32000],
  ['Biblia 14 pst HOLMAN', 'religious', 3, 0, 1, 0, 189000, 151200],
  ['Biblia Forro HSM', 'religious', 2, 0, 2, 0, 85000, 76500],
  ['Biblia LG promesas - cierre', 'religious', 1, 0, 2, 0, 89000, 75650],
  ['Biblia 12 pts HOLMAN', 'religious', 0, 0, 2, 0, 145000, 116000],
];

const data = (withFlagged: boolean) => {
  const titles: Pick<Title, 'id' | 'name' | 'imageUrl' | 'category'>[] = [];
  const copies: StocktakeCopy[] = [];
  LINES.forEach(([name, category, sold, lost, inStock, flagged, pub, col], i) => {
    const id = `t-${i}`;
    titles.push({ id, name, imageUrl: null, category });
    const add = (status: StocktakeCopy['status'], n: number) => {
      for (let k = 0; k < n; k++)
        copies.push({ titleId: id, status, publicPriceSnapshot: pub, colportorPriceSnapshot: col });
    };
    add('sold', sold);
    add('lost', lost);
    add('in_stock', inStock);
    // «Con aviso de novedad»: un libro de «Familias felices» pasa a tener novedad.
    add('flagged', flagged + (withFlagged && name.startsWith('Familias') ? 1 : 0));
  });
  return { titles, copies };
};

type DemoProps = {
  initialScope?: StocktakeScope;
  withFlagged?: boolean;
  empty?: boolean;
  loading?: boolean;
  error?: boolean;
  offline?: boolean;
  initialAmountsVisible?: boolean;
  onCopySummary?: () => void;
};

function Demo(props: DemoProps) {
  return (
    <ToastProvider durationMs={60_000}>
      <DemoInner {...props} />
    </ToastProvider>
  );
}

/**
 * La pantalla dentro del armazón, como en la app: en el celular «Copiar resumen» es el botón flotante. El selector
 * cambia el alcance y «Copiar resumen» muestra el Aviso.
 */
function DemoInner({
  initialScope = 'cultural',
  withFlagged = false,
  empty = false,
  loading = false,
  error = false,
  offline = false,
  initialAmountsVisible = false,
  onCopySummary = () => {},
}: DemoProps) {
  const toast = useToast();
  const mobile = usePlatform() === 'mobile';
  const [scope, setScope] = useState(initialScope);
  const { titles, copies } = data(withFlagged);
  const view = loading || error ? undefined : buildStocktake(empty ? [] : copies, titles, scope);
  const copySummary = () => {
    onCopySummary();
    toast.show({ message: 'Resumen copiado', tone: 'success' });
  };
  return (
    <ShellScreen
      nav={{
        active: 'stocktake',
        items: APP_NAV_ITEMS,
        hrefs: NAV_HREFS,
        account: { name: 'Juan Pablo Ríos' },
        fab: {
          icon: 'copy',
          label: 'Copiar resumen',
          onClick: copySummary,
          disabled: !view || view.rows.length === 0,
        },
      }}
    >
      <StocktakeScreen
        view={view}
        loading={loading}
        error={error}
        scope={scope}
        onScopeChange={setScope}
        onCopySummary={copySummary}
        copiesHref={(name) => `#ejemplares-${encodeURIComponent(name)}`}
        flaggedHref="#por-resolver"
        banner={
          offline ? (
            <Banner tone="offline">{copy.stocktake.offlineSince('9:40 p. m.', mobile)}</Banner>
          ) : undefined
        }
        initialAmountsVisible={initialAmountsVisible}
      />
    </ShellScreen>
  );
}

const meta = {
  title: 'Pantallas/Hacer inventario',
  component: Demo,
  args: { onCopySummary: fn() },
  parameters: {
    frameSize: 'screen',
    a11y: {
      config: {
        rules: [
          // Los marcos repiten la pantalla (y sus regiones) en la misma página; en la app hay una sola.
          { id: 'landmark-unique', enabled: false },
          { id: 'landmark-no-duplicate-banner', enabled: false },
          { id: 'aria-hidden-focus', enabled: false },
          { id: 'landmark-no-duplicate-main', enabled: false },
          { id: 'landmark-main-is-top-level', enabled: false },
        ],
      },
    },
    design: {
      ficha: 'HacerInventario y HacerInventarioMovil · propuesta 19 (20/12/2026)',
      version: 'v1.1',
      iteration: 1,
      whenToUse: ['/hacer-inventario: el cuadre con el líder, por título, con lo que vale lo vendido.'],
      whenNotToUse: ['Para ver cada ejemplar con su estado (Ejemplares, HU-PAN-INV-02).'],
      usedIn: ['Hacer inventario'],
    },
    docs: {
      description: {
        component:
          'Hacer inventario (F-22, ADR-0053; propuesta 19): selector Culturales | Religiosos | Todos (abre en Culturales), aviso de libros con novedad con «Ver», tabla por título con el rectángulo partido Vendidos (acento) | En inventario (gris) y el Total (el perdido suma en Vendidos y el con novedad en En inventario, cada uno con su marca y su globo), y los totales con Precio colportor y Precio público ocultos tras un ojo. Escritorio: barra de totales blanca que flota abajo, alineada con las columnas, y «Copiar resumen» arriba. Celular: la lista en una tarjeta, los totales en otra al final y «Copiar resumen» en el botón flotante.',
      },
    },
  },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

const frames = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('figure.sb-frame')];
const button = (root: Element, name: string | RegExp) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => {
    const label = b.getAttribute('aria-label') ?? b.textContent?.trim() ?? '';
    return typeof name === 'string' ? label === name : name.test(label);
  });

export const Explorar: Story = {};

/** BR-GOAL-05: al entrar, las cifras están ocultas; el ojito las muestra y las vuelve a ocultar. */
export const CifrasOcultas: Story = {
  name: 'Cifras ocultas',
  play: async ({ canvasElement }) => {
    for (const frame of frames(canvasElement)) {
      expect(frame.textContent).toContain('Precio colportor');
      expect(frame.textContent).toContain('$ •••••');
      expect(frame.textContent).not.toContain('$1.424.700');
    }
    const first = frames(canvasElement)[0]!;
    await userEvent.click(button(first, 'Mostrar cifras')!);
    await waitFor(() => expect(first.textContent).toContain('$1.424.700'));
    expect(first.textContent).toContain('$2.751.000');
    await userEvent.click(button(first, 'Ocultar cifras')!);
    await waitFor(() => expect(first.textContent).not.toContain('$1.424.700'));
  },
};

export const CifrasVisibles: Story = { name: 'Cifras visibles', args: { initialAmountsVisible: true } };

/** BR-COPY-14: el perdido suma en Vendidos y su marca lo dice; la fila cuadra (2 · 2 · 4). */
export const TooltipPerdido: Story = {
  name: 'Tooltip abierto · perdido',
  play: async ({ canvasElement }) => {
    const first = frames(canvasElement)[0]!;
    const mark = button(first, '1 de estos vendidos está perdido')!;
    expect(mark).toBeDefined();
    await userEvent.click(mark);
    expect(mark.getAttribute('aria-expanded')).toBe('true');
    const cells = [...mark.closest('[role="row"]')!.querySelectorAll('[role="cell"]')];
    // Título · Vendidos · En inventario · Total: la fila cuadra (2 + 2 = 4).
    expect(cells.slice(1).map((cell) => cell.getAttribute('aria-label') ?? cell.textContent)).toEqual([
      '2 vendidos',
      '2 en inventario',
      '4',
    ]);
  },
};

/** BR-COPY-14: el libro con novedad suma en En inventario, con su marca. */
export const TooltipNovedad: Story = {
  name: 'Tooltip abierto · con novedad',
  args: { withFlagged: true },
  play: async ({ canvasElement }) => {
    const first = frames(canvasElement)[0]!;
    const mark = button(first, '1 de estos tiene novedad')!;
    await userEvent.click(mark);
    expect(mark.closest('[role="row"]')!.textContent).toContain('Familias felices, no perfectas');
  },
};

/** BR-GOAL-04: «Todos» mezcla culturales y religiosos en una sola lista con un único total. */
export const Todos: Story = {
  args: { initialScope: 'all' },
  play: async ({ canvasElement }) => {
    const first = frames(canvasElement)[0]!;
    expect(first.textContent).toContain('Biblia 14 pst HOLMAN');
    expect(first.querySelector('[aria-label="Totales"]')!.textContent).toContain('29');
  },
};

export const ConAvisoDeNovedad: Story = {
  name: 'Con aviso de novedad',
  args: { withFlagged: true },
  play: async ({ canvasElement }) => {
    for (const frame of frames(canvasElement)) expect(frame.textContent).toContain('1 libro con novedad');
  },
};

export const ResumenCopiado: Story = {
  name: 'Resumen copiado',
  globals: { platform: 'desktop' },
  play: async ({ canvasElement, args }) => {
    const first = frames(canvasElement)[0]!;
    await userEvent.click(button(first, 'Copiar resumen')!);
    expect(args.onCopySummary).toHaveBeenCalled();
    await waitFor(() => expect(canvasElement.textContent).toContain('Resumen copiado'));
  },
};

/** Celular: el botón flotante sube por encima del aviso «Resumen copiado» (ronda 45) y se puede volver a tocar. */
export const ResumenCopiadoMovil: Story = {
  name: 'Resumen copiado · móvil',
  globals: { platform: 'mobile' },
  play: async ({ canvasElement, args }) => {
    const first = frames(canvasElement)[0]!;
    const fab = button(first, 'Copiar resumen')!;
    await userEvent.click(fab);
    expect(args.onCopySummary).toHaveBeenCalled();
    const toast = await waitFor(() => {
      const el = [...first.querySelectorAll<HTMLElement>('[role="status"]')].find((e) =>
        e.textContent?.includes('Resumen copiado'),
      );
      expect(el).toBeTruthy();
      return el!;
    });
    await waitFor(() =>
      expect(fab.getBoundingClientRect().bottom).toBeLessThanOrEqual(toast.getBoundingClientRect().top),
    );
  },
};

/** Cargando: filas en esqueleto, los totales con «–» y «Copiar resumen» deshabilitado. */
export const Cargando: Story = {
  args: { loading: true },
  play: async ({ canvasElement }) => {
    for (const frame of frames(canvasElement)) {
      expect(frame.querySelector('[aria-label="Totales"]')!.textContent).toContain('–');
      expect(button(frame, 'Copiar resumen')!.getAttribute('aria-disabled')).toBe('true');
    }
  },
};

/** Vacío: sin tabla ni totales, y «Copiar resumen» deshabilitado. */
export const Vacio: Story = {
  name: 'Vacío',
  args: { empty: true },
  play: async ({ canvasElement }) => {
    for (const frame of frames(canvasElement)) {
      expect(frame.querySelector('[aria-label="Totales"]')).toBeNull();
      expect(frame.querySelector('[role="table"]')).toBeNull();
    }
  },
};
export const SinConexion: Story = { name: 'Sin conexión', args: { offline: true } };
export const ErrorAlCargar: Story = { name: 'Error', args: { error: true } };
