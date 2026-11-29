'use client';

import { useId, useState, type ReactNode } from 'react';
import { copy } from '@/copy/es';
import { formatCOP } from '@/domain/money';
import { STOCKTAKE_SCOPES, type Stocktake, type StocktakeScope } from '@/domain/stocktake';
import { Avatar } from '@/ui/atoms/Avatar';
import { Button } from '@/ui/atoms/Button';
import { Icon } from '@/ui/icons';
import { Tabs } from '@/ui/molecules/Tabs';
import { EmptyState } from '@/ui/organisms/EmptyState';
import { PageHeader } from '@/ui/organisms/PageHeader';
import { usePlatform } from '@/ui/platform';
import { RowsSkeleton } from '@/ui/templates/ListTemplate';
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
  /** «Ver» del aviso de novedad: Por resolver. */
  flaggedHref: string;
  /** Franja de sin conexión: se puede ver y copiar igual. */
  banner?: ReactNode;
  /** Solo para el Storybook: las cifras visibles al entrar. En la app siempre abren ocultas (BR-GOAL-05). */
  initialAmountsVisible?: boolean;
};

const t = copy.stocktake;

/**
 * Hacer inventario (F-22, ADR-0053; lienzo «Prop-13 · Hacer inventario · escritorio», 29/11/2026): el selector
 * Culturales | Religiosos | Todos, el aviso de novedad, la tabla por título Vendidos · En inventario · Total con las
 * marcas de perdido y de novedad, y la fila de total con Precio colportor y Precio público ocultos tras un ojito.
 */
export function StocktakeScreen(props: StocktakeScreenProps) {
  const { view, scope } = props;
  const mobile = usePlatform() === 'mobile';
  // BR-GOAL-05: las cifras abren ocultas cada vez que se entra; no se recuerda.
  const [visible, setVisible] = useState(props.initialAmountsVisible ?? false);
  const empty = view !== undefined && view.rows.length === 0;

  const selector = (
    <Tabs
      variant="segmented"
      aria-label={t.scopes.label}
      width={mobile ? undefined : 'auto'}
      value={scope}
      onValueChange={(value) => props.onScopeChange(value as StocktakeScope)}
      items={STOCKTAKE_SCOPES.map((id) => ({ id, label: t.scopes[id] }))}
    />
  );

  const money = view && (
    <span className={styles.money} role="group" aria-label={t.money.label}>
      {(
        [
          [t.money.colportor, view.colportorTotal],
          [t.money.public, view.publicTotal],
        ] as const
      ).map(([label, amount]) => (
        <span key={label} className={styles.figure}>
          <span className={styles.figureLabel}>{label}</span>
          <span className={styles.figureValue} data-hidden={!visible || undefined}>
            {visible ? formatCOP(amount) : t.money.hidden}
          </span>
        </span>
      ))}
      <Button
        variant="secondary"
        size="compact"
        iconOnly
        icon={visible ? 'hide' : 'show'}
        aria-pressed={visible}
        onClick={() => setVisible((v) => !v)}
      >
        {visible ? t.money.hide : t.money.show}
      </Button>
    </span>
  );

  const content = (() => {
    if (!view)
      return props.error && !props.loading ? (
        <EmptyState
          kind="error"
          title={t.error.title}
          text={t.error.text}
          action={props.onRetry ? { label: copy.errors.retry, onClick: props.onRetry } : undefined}
        />
      ) : (
        <RowsSkeleton leading="cover" />
      );
    if (empty) return <EmptyState kind="empty" icon="stocktake" title={t.empty.title} text={t.empty.text} />;
    return (
      <>
        <table className={styles.table} aria-label={t.tableLabel}>
          <thead>
            <tr>
              <th scope="col">{t.columns.title}</th>
              <th scope="col" className={styles.count}>
                {t.columns.sold}
              </th>
              <th scope="col" className={styles.count}>
                {t.columns.onHand}
              </th>
              <th scope="col" className={styles.total}>
                {t.columns.total}
              </th>
            </tr>
          </thead>
          <tbody>
            {view.rows.map((row) => (
              <tr key={row.titleId} className={styles.row}>
                <td>
                  <span className={styles.title}>
                    {/* En el celular sin portada: el ancho es para el título. */}
                    {!mobile && <Avatar kind="cover" coverUrl={row.imageUrl ?? undefined} decorative />}
                    <a
                      className={styles.link}
                      href={props.copiesHref(row.name)}
                      aria-label={t.openCopies(row.name)}
                    >
                      {row.name}
                    </a>
                  </span>
                </td>
                <td className={styles.count}>
                  <Count value={row.sold} mark={row.lost > 0 ? t.lostMark(row.lost) : undefined} />
                </td>
                <td className={styles.count}>
                  <Count value={row.onHand} mark={row.flagged > 0 ? t.flaggedMark(row.flagged) : undefined} />
                </td>
                <td className={styles.total}>{row.total}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">
                <span className={styles.totalHead}>
                  <span>{t.totalRow}</span>
                  {!mobile && money}
                </span>
              </th>
              <td className={styles.count}>{view.totals.sold}</td>
              <td className={styles.count}>{view.totals.onHand}</td>
              <td className={styles.total}>{view.totals.total}</td>
            </tr>
          </tfoot>
        </table>
        {mobile && <div className={styles.moneyMobile}>{money}</div>}
      </>
    );
  })();

  return (
    <div className={styles.screen} data-shape={mobile ? 'mobile' : 'desktop'}>
      {mobile ? (
        <div className={styles.top}>
          <PageHeader kind="root" title={t.title} />
          {selector}
        </div>
      ) : (
        <header className={styles.head}>
          <h1 className={styles.heading}>{t.title}</h1>
          {selector}
          <span className={styles.spacer} />
          <Button icon="copy" onClick={props.onCopySummary} state={view && !empty ? 'normal' : 'disabled'}>
            {t.copySummary}
          </Button>
        </header>
      )}
      {props.banner}
      {view && view.flaggedCount > 0 && (
        <div className={styles.notice} role="status">
          <Icon name="alert" tone="current" className={styles.noticeIcon} />
          <span>{t.flaggedNotice(view.flaggedCount)}</span>
          <a className={styles.noticeLink} href={props.flaggedHref} aria-label={t.seeFlaggedLabel}>
            {t.seeFlagged}
          </a>
        </div>
      )}
      {content}
    </div>
  );
}

/** Un número con su marca de perdido o novedad (BR-COPY-14): al pasar el cursor o al tocarla, dice qué pasa. */
function Count({ value, mark }: { value: number; mark?: string }) {
  const [open, setOpen] = useState(false);
  const tipId = useId();
  return (
    <span className={styles.cell} data-zero={value === 0 || undefined}>
      {mark && (
        <span className={styles.markWrap}>
          <button
            type="button"
            className={styles.mark}
            aria-label={mark}
            aria-describedby={open ? tipId : undefined}
            data-open={open || undefined}
            onClick={() => setOpen((o) => !o)}
            onBlur={() => setOpen(false)}
          >
            <Icon name="alert" size={16} tone="current" />
          </button>
          <span id={tipId} role="tooltip" className={styles.tip}>
            {mark}
          </span>
        </span>
      )}
      <span>{value}</span>
    </span>
  );
}
