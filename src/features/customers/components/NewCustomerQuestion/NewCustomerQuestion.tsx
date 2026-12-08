'use client';

import { useRef, type MouseEvent } from 'react';
import { copy } from '@/copy/es';
import type { CustomerDraftSummary } from '@/domain/customer-draft';
import { Icon } from '@/ui/icons';
import { ConfirmDialog } from '@/ui/organisms/ConfirmDialog';
import { usePlatform } from '@/ui/platform';
import { draftCarries, editedAgoText } from '../UnsavedCustomers';
import styles from './NewCustomerQuestion.module.css';

/** Qué pregunta se ve: la primera («Tienes un cliente sin guardar») o la segunda («¿Dejar a María…?»). */
export type NewCustomerQuestionStep = 'question' | 'another' | null;

export type NewCustomerQuestionProps = {
  /** Los clientes sin guardar, el editado más reciente primero (hay al menos uno). */
  drafts: readonly CustomerDraftSummary[];
  now: Date;
  step: NewCustomerQuestionStep;
  onStepChange: (step: NewCustomerQuestionStep) => void;
  /** La ruta para continuar uno (los enlaces «Continuar» de los demás, en escritorio). */
  continueHref: (id: string) => string;
  onContinue: (id: string) => void;
  /** Confirmó la segunda pregunta: abrir uno en blanco (los sin guardar siguen en Clientes). */
  onCreateAnother: () => void;
};

const t = copy.customers.unsaved;

const plainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/** «hace 10 min · 2 libros · $170.000». */
const detailOf = (draft: CustomerDraftSummary, now: Date) =>
  [editedAgoText(draft.editedAt, now), draftCarries(draft)].filter(Boolean).join(' · ');

/**
 * Al tocar «Nuevo cliente» con clientes sin guardar (ronda 44, Prop-16; BR-CUS-18): empuja a terminar el editado más
 * reciente («Continuar con María», principal) y deja, discreta, «Crear otro cliente», que pregunta otra vez. Celular:
 * hoja con el más reciente. Escritorio: ventana de 480 con el más reciente grande y los demás con su «Continuar».
 */
export function NewCustomerQuestion({
  drafts,
  now,
  step,
  onStepChange,
  continueHref,
  onContinue,
  onCreateAnother,
}: NewCustomerQuestionProps) {
  const mobile = usePlatform() === 'mobile';
  // El botón secundario lleva a otra pregunta; el diálogo se cierra después y no debe borrar ese paso.
  const nextStep = useRef<NewCustomerQuestionStep>(null);
  const latest = drafts[0];
  if (!latest) return null;
  /** Al cerrarse un diálogo: si fue con el botón secundario, pasa a la otra pregunta; si no, se cierra todo. */
  const onClosed = (current: NewCustomerQuestionStep, open: boolean) => {
    if (open || step !== current) return;
    onStepChange(nextStep.current);
    nextStep.current = null;
  };

  const latestCard = (
    <div className={styles.latest}>
      <span className={styles.draftAvatar} aria-hidden="true">
        <Icon name="edit" size={18} tone="current" />
      </span>
      <span className={styles.lines}>
        <span className={styles.name} data-unnamed={latest.name === null || undefined}>
          {latest.name ?? t.noName}
        </span>
        <span className={styles.detail}>{detailOf(latest, now)}</span>
      </span>
    </div>
  );

  const list = (
    <div className={styles.box}>
      {drafts.map((draft, i) => (
        <div key={draft.id} className={styles.item} data-first={i === 0 || undefined}>
          <span className={styles.lines}>
            <span className={styles.itemName} data-unnamed={draft.name === null || undefined}>
              {draft.name ?? t.noName}
            </span>
            <span className={styles.detail}>{detailOf(draft, now)}</span>
          </span>
          {i > 0 && (
            <a
              href={continueHref(draft.id)}
              className={styles.continue}
              aria-label={t.rowLabel(draft.name)}
              onClick={(event) => {
                if (!plainClick(event)) return;
                event.preventDefault();
                onContinue(draft.id);
              }}
            >
              {t.continue}
            </a>
          )}
        </div>
      ))}
    </div>
  );

  return (
    <>
      <ConfirmDialog
        open={step === 'question'}
        onOpenChange={(open) => onClosed('question', open)}
        title={t.question.title(drafts.length)}
        message={mobile ? latestCard : list}
        confirmLabel={t.question.continueWith(latest.firstName)}
        cancelLabel={t.question.createAnother}
        onCancel={() => {
          nextStep.current = 'another';
        }}
        onConfirm={() => onContinue(latest.id)}
        wide
      />
      <ConfirmDialog
        open={step === 'another'}
        onOpenChange={(open) => onClosed('another', open)}
        title={t.another.title(latest.firstName)}
        message={null}
        confirmLabel={t.another.confirm}
        cancelLabel={t.another.back}
        onCancel={() => {
          nextStep.current = 'question';
        }}
        onConfirm={onCreateAnother}
      />
    </>
  );
}
