'use client';

import { useId, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { copy } from '@/copy/es';
import { editedAgo, type CustomerDraftSummary } from '@/domain/customer-draft';
import { formatCOP } from '@/domain/money';
import { formatDate } from '@/domain/time';
import { Avatar } from '@/ui/atoms/Avatar';
import { Button } from '@/ui/atoms/Button';
import { Icon } from '@/ui/icons';
import { ConfirmDialog } from '@/ui/organisms/ConfirmDialog';
import { usePlatform } from '@/ui/platform';
import styles from './UnsavedCustomers.module.css';

export type UnsavedCustomersProps = {
  /** Los clientes sin guardar que se ven (en Todos, o los que coinciden con la búsqueda), el más reciente primero. */
  drafts: readonly CustomerDraftSummary[];
  /** «Ahora», para «hace 10 min» o «ayer». */
  now: Date;
  /** La ruta para continuar uno (el enlace de la fila). */
  continueHref: (id: string) => string;
  onContinue: (id: string) => void;
  /** Tras confirmar «Descartar». */
  onDiscard: (id: string) => Promise<void> | void;
};

const t = copy.customers.unsaved;

/** «hace 10 min», «ayer»… o la fecha si pasó más de una semana. */
export function editedAgoText(editedAt: Date, now: Date): string {
  const ago = editedAgo(editedAt, now);
  switch (ago.kind) {
    case 'now':
      return t.ago.now;
    case 'minutes':
      return t.ago.minutes(ago.value);
    case 'hours':
      return t.ago.hours(ago.value);
    case 'yesterday':
      return t.ago.yesterday;
    case 'days':
      return t.ago.days(ago.value);
    case 'date':
      return formatDate(ago.date);
  }
}

/** Lo que lleva: «2 libros · $170.000», o el teléfono si solo tiene eso. */
export function draftCarries(draft: CustomerDraftSummary): string | null {
  if (draft.bookCount > 0) return t.books(draft.bookCount, formatCOP(draft.total));
  return draft.phone;
}

/** Un clic normal continúa en la app; con Ctrl, Cmd o Mayús el enlace se abre como siempre. */
const plainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/**
 * Clientes sin guardar arriba de la lista de Clientes (ronda 44, Prop-16; ADR-0056, BR-CUS-18). Celular (A): rótulo
 * «Sin guardar» y filas marcadas como borrador (avatar punteado con lápiz); se descarta deslizando la fila a la
 * izquierda. Escritorio (B): bloque punteado aparte, con «Continuar» y basurita. Descartar siempre pregunta. No cuentan
 * en nada.
 */
export function UnsavedCustomers({
  drafts,
  now,
  continueHref,
  onContinue,
  onDiscard,
}: UnsavedCustomersProps) {
  const mobile = usePlatform() === 'mobile';
  const [discarding, setDiscarding] = useState<CustomerDraftSummary | null>(null);
  const headingId = useId();
  if (drafts.length === 0) return null;

  const open = (id: string) => (event: MouseEvent) => {
    if (!plainClick(event)) return;
    event.preventDefault();
    onContinue(id);
  };

  const dialog = (
    <ConfirmDialog
      open={discarding !== null}
      onOpenChange={(next) => !next && setDiscarding(null)}
      tone="danger"
      title={t.discard.title(discarding?.firstName ?? null)}
      message={t.discard.message}
      confirmLabel={t.discard.confirm}
      cancelLabel={t.discard.cancel}
      onConfirm={async () => {
        if (discarding) await onDiscard(discarding.id);
      }}
    />
  );

  if (mobile)
    return (
      <section className={styles.mobile} aria-labelledby={headingId}>
        <h2 id={headingId} className={styles.group}>
          <Icon name="edit" size={14} tone="current" />
          {t.group}
        </h2>
        <ul className={styles.rows}>
          {drafts.map((draft) => (
            <SwipeRow
              key={draft.id}
              draft={draft}
              now={now}
              href={continueHref(draft.id)}
              onOpen={open(draft.id)}
              onDiscard={() => setDiscarding(draft)}
            />
          ))}
        </ul>
        {dialog}
      </section>
    );

  return (
    <section className={styles.desktop} aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.title}>
        <Icon name="edit" size={16} tone="current" />
        {t.group}
      </h2>
      {drafts.map((draft) => (
        <div key={draft.id} className={styles.desktopRow}>
          <span className={styles.who}>
            <Avatar kind="person" size="md" decorative />
            <span className={styles.name} data-unnamed={draft.name === null || undefined}>
              {draft.name ?? t.noName}
            </span>
          </span>
          <span className={styles.carries}>{draftCarries(draft)}</span>
          <span className={styles.ago}>{editedAgoText(draft.editedAt, now)}</span>
          <span className={styles.actions}>
            <Button
              variant="secondary"
              size="compact"
              href={continueHref(draft.id)}
              onClick={open(draft.id)}
              aria-label={t.rowLabel(draft.name)}
            >
              {t.continue}
            </Button>
            <Button
              variant="tertiary"
              size="compact"
              icon="delete"
              iconOnly
              onClick={() => setDiscarding(draft)}
            >
              {t.discard.label(draft.name)}
            </Button>
          </span>
        </div>
      ))}
      {dialog}
    </section>
  );
}

/** Cuánto hay que deslizar (px) para que la fila quede abierta al soltar; abierta, se corre `--swipe-reveal`. */
const OPEN_AT = 50;
const REVEAL = 100;

function SwipeRow({
  draft,
  now,
  href,
  onOpen,
  onDiscard,
}: {
  draft: CustomerDraftSummary;
  now: Date;
  href: string;
  onOpen: (event: MouseEvent) => void;
  onDiscard: () => void;
}) {
  const [swiped, setSwiped] = useState(false);
  const [dragX, setDragX] = useState<number | null>(null);
  const start = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const lastX = useRef(0);
  /** Se acaba de arrastrar: el «clic» que el navegador manda al soltar no abre la fila. */
  const dragged = useRef(false);

  const onPointerDown = (event: PointerEvent<HTMLAnchorElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    start.current = { x: event.clientX, y: event.clientY, moved: false };
  };
  const onPointerMove = (event: PointerEvent<HTMLAnchorElement>) => {
    const from = start.current;
    if (!from) return;
    const dx = event.clientX - from.x;
    if (!from.moved && Math.abs(dx) < 8) return;
    // Un desplazamiento vertical es la lista que se mueve, no la fila.
    if (!from.moved && Math.abs(event.clientY - from.y) > Math.abs(dx)) {
      start.current = null;
      return;
    }
    if (!from.moved) event.currentTarget.setPointerCapture?.(event.pointerId);
    from.moved = true;
    lastX.current = Math.min(0, (swiped ? -REVEAL : 0) + dx);
    setDragX(lastX.current);
  };
  const onPointerUp = () => {
    const from = start.current;
    start.current = null;
    if (!from?.moved) return;
    dragged.current = true;
    setSwiped(lastX.current < -OPEN_AT);
    setDragX(null);
  };

  const carries = draftCarries(draft);
  return (
    <li className={styles.item} data-swiped={swiped || undefined}>
      <button
        type="button"
        className={styles.discard}
        onClick={onDiscard}
        onFocus={() => setSwiped(true)}
        aria-label={t.discard.label(draft.name)}
      >
        <Icon name="delete" size={20} tone="current" />
        {t.discard.confirm}
      </button>
      <a
        href={href}
        className={styles.row}
        // Arrastrar un enlace inicia el «arrastrar y soltar» del navegador y se pierde el soltar.
        draggable={false}
        style={dragX === null ? undefined : { transform: `translateX(${dragX}px)`, transition: 'none' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={(event) => {
          // Soltar después de deslizar no abre; tocar una fila abierta la cierra.
          if (dragged.current) {
            dragged.current = false;
            event.preventDefault();
            return;
          }
          if (swiped) {
            event.preventDefault();
            setSwiped(false);
            return;
          }
          onOpen(event);
        }}
      >
        <span className={styles.draftAvatar} aria-hidden="true">
          <Icon name="edit" size={18} tone="current" />
        </span>
        <span className={styles.lines}>
          <span className={styles.rowName} data-unnamed={draft.name === null || undefined}>
            {draft.name ?? t.noName}
          </span>
          {carries && <span className={styles.rowCarries}>{carries}</span>}
        </span>
        <span className={styles.side}>
          <span className={styles.rowAgo}>{editedAgoText(draft.editedAt, now)}</span>
          <span className={styles.continue}>{t.continue}</span>
        </span>
      </a>
    </li>
  );
}
