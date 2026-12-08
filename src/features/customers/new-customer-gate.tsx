'use client';

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { systemClock } from '@/lib/clock';
import { NewCustomerQuestion, type NewCustomerQuestionStep } from './components/NewCustomerQuestion';
import { useCustomerDrafts } from './customer-drafts-provider';

/** Las rutas que usa la pregunta (las pone el armazón). */
export type NewCustomerGateRoutes = {
  /** Nuevo cliente en blanco; `another` = ya se preguntó y eligió «Crear otro cliente». */
  readonly newCustomer: (input: { name?: string; another?: boolean }) => string;
  readonly continueDraft: (id: string) => string;
};

type StartNewCustomer = (name?: string) => void;

const GateContext = createContext<StartNewCustomer | null>(null);

/**
 * «Nuevo cliente» desde cualquier lugar (ronda 44, BR-CUS-18): sin clientes sin guardar, abre uno en blanco; con alguno,
 * pregunta primero («Tienes un cliente sin guardar» · «Continuar con María» · «Crear otro cliente»).
 */
export function NewCustomerGateProvider({
  navigate,
  routes,
  children,
}: {
  navigate: (href: string) => void;
  routes: NewCustomerGateRoutes;
  children: ReactNode;
}) {
  const { drafts } = useCustomerDrafts();
  const [step, setStep] = useState<NewCustomerQuestionStep>(null);
  const [name, setName] = useState<string | undefined>(undefined);
  const [now, setNow] = useState(() => systemClock.now());

  const start = useCallback<StartNewCustomer>(
    (nextName) => {
      if (drafts.length === 0) {
        navigate(routes.newCustomer({ name: nextName }));
        return;
      }
      setName(nextName);
      setNow(systemClock.now());
      setStep('question');
    },
    [drafts.length, navigate, routes],
  );

  return (
    <GateContext.Provider value={start}>
      {children}
      {drafts.length > 0 && (
        <NewCustomerQuestion
          drafts={drafts}
          now={now}
          step={step}
          onStepChange={setStep}
          continueHref={routes.continueDraft}
          onContinue={(id) => {
            setStep(null);
            navigate(routes.continueDraft(id));
          }}
          onCreateAnother={() => {
            setStep(null);
            navigate(routes.newCustomer({ name, another: true }));
          }}
        />
      )}
    </GateContext.Provider>
  );
}

/** Empieza un cliente nuevo (preguntando si hay clientes sin guardar). `name`: «Crear «texto»» de la búsqueda. */
export function useStartNewCustomer(): StartNewCustomer {
  const start = useContext(GateContext);
  if (!start) throw new Error('useStartNewCustomer necesita <NewCustomerGateProvider>');
  return start;
}
