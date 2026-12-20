'use client';

import { useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { copy } from '@/copy/es';
import { formatCOP } from '@/domain/money';
import { STOCKTAKE_SCOPES, type Stocktake, type StocktakeRow, type StocktakeScope } from '@/domain/stocktake';
import { Avatar } from '@/ui/atoms/Avatar';
import { Button } from '@/ui/atoms/Button';
import { Skeleton, SkeletonScope } from '@/ui/atoms/Skeleton';
import { Icon } from '@/ui/icons';
import { Tabs } from '@/ui/molecules/Tabs';
import { EmptyState } from '@/ui/organisms/EmptyState';
import { PageHeader } from '@/ui/organisms/PageHeader';
import { usePlatform } from '@/ui/platform';
import styles from './StocktakeScreen.module.css';

export type StocktakeScreenProps = {
  /** `useStocktake(scope).data`; sin valor mientras carga o si falló. */
  view?: Stocktake;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  /** El selector (BR-GOAL-04): cambia la tabla, las cifras, el aviso y el mensaje. */
  scope: StocktakeScope;
  onScopeChange: (scope: StocktakeScope) => void;
  /** «Copiar resumen» (acción principal en escritorio; en móvil, el botón flotante del armazón). */
  onCopySummary: () => void;
  /** Los Ejemplares de un título (tocar la fila). */
  copiesHref: (titleName: string) => string;
  /** «Ver» del aviso de novedad: los ejemplares por resolver. */
  flaggedHref: string;
  /** Franja de sin conexión: se puede ver y copiar igual. */
  banner?: ReactNode;
  /** Solo para el Storybook: las cifras visibles al entrar. En la app siempre abren ocultas (BR-GOAL-05). */
  initialAmountsVisible?: boolean;
};

const t = copy.stocktake;
/** Filas del esqueleto, con el ancho de su título (lienzo, estado «Cargando»). */
const SKELETON_WIDTHS = {
  desktop: ['52%', '40%', '60%', '46%', '56%', '38%', '48%'],
  mobile: ['62%', '48%', '70%', '54%', '66%', '44%', '58%'],
};

/**
 * Hacer inventario (F-22, ADR-0053; lienzo «HacerInventario» y «HacerInventarioMovil», propuesta 19, 20/12/2026).
 * Escritorio: encabezado con «Copiar resumen», selector, aviso de novedad, tabla por título con el rectángulo partido
 * Vendidos | En inventario y la barra de totales blanca que flota abajo, alineada con las columnas.
 * Celular: la lista en una tarjeta (cada fila con su rectángulo partido) y los totales en otra tarjeta al final.
 */
export function StocktakeScreen(props: StocktakeScreenProps) {
  const { view, scope } = props;
  const mobile = usePlatform() === 'mobile';
  const shape = mobile ? 'mobile' : 'desktop';
  // BR-GOAL-05: las cifras abren ocultas cada vez que se entra; no se recuerda.
  const [visible, setVisible] = useState(props.initialAmountsVisible ?? false);
  const failed = !view && props.error && !props.loading;
  const empty = view !== undefined && view.rows.length === 0;
  const withTotals = !failed && !empty;
  const bar = useRef<HTMLElement>(null);
  useToastAboveBar(bar, !mobile && withTotals);

  const money = (
    <div className={styles.money} role="group" aria-label={t.money.label}>
      {(
        [
          [t.money.colportor, view?.colportorTotal],
          [t.money.public, view?.publicTotal],
        ] as const
      ).map(([label, amount]) => (
        <span key={label} className={styles.figure}>
          <span className={styles.figureLabel}>{label}</span>
          <strong className={styles.figureValue} data-hidden={!visible || amount === undefined || undefined}>
            {!visible ? t.money.hidden : amount === undefined ? t.pending : formatCOP(amount)}
          </strong>
        </span>
      ))}
      <Button
        variant="secondary"
        iconOnly
        icon={visible ? 'hide' : 'show'}
        aria-pressed={visible}
        className={styles.eye}
        onClick={() => setVisible((v) => !v)}
      >
        {visible ? t.money.hide : t.money.show}
      </Button>
    </div>
  );

  const sums = (
    <div className={styles.sum}>
      <span className={styles.sumSold}>
        <strong>{view ? view.totals.sold : t.pending}</strong>
        <span>{t.columns.sold}</span>
      </span>
      <span className={styles.sumOnHand}>
        <strong>{view ? view.totals.onHand : t.pending}</strong>
        <span>{t.columns.onHand}</span>
      </span>
    </div>
  );
  const grandTotal = (
    <span className={styles.grandTotal}>
      <strong>{view ? view.totals.total : t.pending}</strong>
      <span>{t.columns.total}</span>
    </span>
  );

  const skeleton = (
    <SkeletonScope>
      {SKELETON_WIDTHS[shape].map((width) => (
        <div key={width} className={styles.skeletonRow}>
          <span className={styles.titleCell}>
            <Skeleton shape="cover" className={styles.skeletonCover} />
            <Skeleton width={width} />
          </span>
          <span className={styles.split}>
            <Skeleton shape="block" className={styles.skeletonSplit} />
          </span>
          {!mobile && (
            <span className={styles.totalCell}>
              <Skeleton width="24px" />
            </span>
          )}
        </div>
      ))}
    </SkeletonScope>
  );

  const content = failed ? (
    <EmptyState
      kind="error"
      title={t.error.title}
      text={t.error.text}
      action={props.onRetry ? { label: copy.errors.retry, onClick: props.onRetry } : undefined}
    />
  ) : empty ? (
    // TODO(dueño): el lienzo deja título y texto como marcadores; por ahora, el texto de antes (decisión 20/12/2026).
    <EmptyState
      kind="empty"
      icon="stocktake"
      title={t.empty.title}
      text={t.empty.text}
      className={styles.empty}
    />
  ) : (
    <>
      <div className={styles.list}>
        {/* Mientras carga, en escritorio queda el encabezado de la tabla y debajo el esqueleto; en el celular, solo el
            esqueleto dentro de la tarjeta (una tabla sin filas no es una tabla). */}
        {(view || !mobile) && (
          <div className={styles.table} role="table" aria-label={t.tableLabel}>
            {!mobile && (
              <div className={styles.head} role="row">
                <span role="columnheader">{t.columns.title}</span>
                <span role="columnheader" className={styles.headSold}>
                  {t.columns.sold}
                </span>
                <span role="columnheader">{t.columns.onHand}</span>
                <span role="columnheader">{t.columns.total}</span>
              </div>
            )}
            {view?.rows.map((row, i) => (
              <Row
                key={row.titleId}
                row={row}
                first={i === 0}
                mobile={mobile}
                href={props.copiesHref(row.name)}
              />
            ))}
          </div>
        )}
        {!view && skeleton}
      </div>
      {mobile ? (
        <section className={styles.totalsCard} aria-label={t.totalsLabel}>
          <div className={styles.totalsTop}>
            {sums}
            {grandTotal}
          </div>
          {money}
        </section>
      ) : (
        <section ref={bar} className={styles.bar} aria-label={t.totalsLabel}>
          {money}
          <div className={styles.split}>{sums}</div>
          {grandTotal}
        </section>
      )}
    </>
  );

  return (
    <div className={styles.screen} data-shape={shape}>
      {props.banner && <div className={styles.banner}>{props.banner}</div>}
      <div className={styles.top}>
        <PageHeader
          kind="root"
          className={styles.header}
          title={t.title}
          primaryAction={{
            label: t.copySummary,
            icon: 'copy',
            onClick: props.onCopySummary,
            disabled: !view || empty,
          }}
        />
        <Tabs
          // Escritorio: óvalos de su ancho; celular: a todo el ancho, en partes iguales. Los dos, redondos.
          variant={mobile ? 'segmented' : 'pills'}
          round={mobile}
          aria-label={t.scopes.label}
          value={scope}
          onValueChange={(value) => props.onScopeChange(value as StocktakeScope)}
          items={STOCKTAKE_SCOPES.map((id) => ({ id, label: t.scopes[id] }))}
        />
      </div>
      {view && view.flaggedCount > 0 && (
        <div className={styles.notice} role="status">
          <Icon name="alert" tone="current" className={styles.noticeIcon} />
          <span className={styles.noticeText}>{t.flaggedNotice(view.flaggedCount)}</span>
          <a className={styles.noticeLink} href={props.flaggedHref} aria-label={t.seeFlaggedLabel}>
            {t.seeFlagged}
          </a>
        </div>
      )}
      {content}
    </div>
  );
}

/** Una fila: portada y título, el rectángulo partido con sus marcas y el total. Toda la fila abre los Ejemplares. */
function Row({
  row,
  first,
  mobile,
  href,
}: {
  row: StocktakeRow;
  first: boolean;
  mobile: boolean;
  href: string;
}) {
  const soldLabel = row.sold === 1 ? t.soldOne : t.soldMany;
  const title = (
    <span className={styles.titleCell} role="cell">
      <Avatar kind="cover" size="md" coverUrl={row.imageUrl ?? undefined} decorative />
      <a className={styles.link} href={href} aria-label={t.openCopies(row.name)}>
        {row.name}
      </a>
    </span>
  );
  const split = (
    <span className={styles.split}>
      <span className={styles.rect}>
        <span
          className={styles.sold}
          role="cell"
          aria-label={`${row.sold} ${soldLabel}`}
          data-zero={row.sold === 0 || undefined}
        >
          {row.lost > 0 && <Mark side="start" mobile={mobile} label={t.lostMark(row.lost)} />}
          <strong aria-hidden="true">{row.sold}</strong>
          {mobile && <span aria-hidden="true">{soldLabel}</span>}
        </span>
        <span
          className={styles.onHand}
          role="cell"
          aria-label={`${row.onHand} ${t.onHandLabel}`}
          data-zero={row.onHand === 0 || undefined}
        >
          {row.flagged > 0 && <Mark side="end" mobile={mobile} label={t.flaggedMark(row.flagged)} />}
          <strong aria-hidden="true">{row.onHand}</strong>
          {mobile && <span aria-hidden="true">{t.onHandLabel}</span>}
        </span>
      </span>
    </span>
  );
  return mobile ? (
    <div className={styles.row} role="row" data-first={first || undefined}>
      <span className={styles.rowTop}>
        {title}
        <span className={styles.totalCell} role="cell">
          {t.rowTotal(row.total)}
        </span>
      </span>
      {split}
    </div>
  ) : (
    <div className={styles.row} role="row" data-first={first || undefined}>
      {title}
      {split}
      <span className={styles.totalCell} role="cell">
        {row.total}
      </span>
    </div>
  );
}

/**
 * Marca de perdido (en Vendidos) o de novedad (en En inventario), BR-COPY-14: un botón con su globo. Con el mouse,
 * el globo sale al pasar por encima; con el dedo o el teclado, al tocarla, y se cierra al salir de ella.
 */
function Mark({ side, mobile, label }: { side: 'start' | 'end'; mobile: boolean; label: string }) {
  const [open, setOpen] = useState(false);
  const tipId = useId();
  return (
    <span className={styles.markWrap} data-side={side}>
      <button
        type="button"
        className={styles.mark}
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? tipId : undefined}
        data-open={open || undefined}
        onClick={() => setOpen((o) => !o)}
        onBlur={() => setOpen(false)}
      >
        <Icon name="alert" size={mobile ? 15 : 16} tone="current" />
      </button>
      <span id={tipId} role="tooltip" className={styles.tip}>
        {label}
      </span>
    </span>
  );
}

/**
 * En escritorio, el Aviso («Resumen copiado») sale encima de la barra de totales y no la tapa: la barra dice su alto
 * en `--layout-toast-lift`, que el Aviso suma a su distancia del borde de abajo.
 */
function useToastAboveBar(bar: RefObject<HTMLElement | null>, active: boolean) {
  useLayoutEffect(() => {
    const element = bar.current;
    if (!active || !element) return;
    const root = document.documentElement.style;
    const update = () =>
      root.setProperty(
        '--layout-toast-lift',
        `calc(${element.offsetHeight}px + var(--panel-inset) + var(--space-5))`,
      );
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.removeProperty('--layout-toast-lift');
    };
  }, [bar, active]);
}
