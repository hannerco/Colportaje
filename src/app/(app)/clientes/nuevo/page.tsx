'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { copy } from '@/copy/es';
import {
  emptyDraftData,
  firstName,
  isEmptyDraft,
  toNewCustomer,
  type CustomerDraftData,
  type DraftPhotoRef,
} from '@/domain/customer-draft';
import { mapsLinkFor } from '@/domain/customer-location';
import { proposedAmount, sortByDueDate, type ScheduleDraftRow } from '@/domain/manual-schedule';
import { todayBogota, type LocalDate } from '@/domain/time';
import {
  NewCustomerScreen,
  mapTiles,
  useCustomerDraft,
  useCustomerDraftActions,
  useCustomerDrafts,
  useDraftPhotoUrls,
  useDraftSaveStatus,
  useRememberLastChosenPoint,
  useSaveNewCustomer,
  useStartNewCustomer,
} from '@/features/customers';
import { DEFAULT_PAY_METHOD } from '@/features/payments';
import { errorToast } from '@/features/shared/error-report';
import { ROUTES, ShellScreen, useAppShell } from '@/features/shell';
import { systemClock } from '@/lib/clock';
import { newId } from '@/lib/ids';
import { useToast } from '@/ui/molecules/Toast';
import { usePlatform } from '@/ui/platform';
import { LocationPickerContainer } from '../location-picker-container';
import { DraftBooksContainer } from './draft-books';
import { removeInvoicePhoto, removePhoto, replaceInvoicePhoto, replacePhoto } from './local-photos';

/** La fecha de venta como instante (mediodía en Bogotá), para mostrarla igual que la de un libro ya vendido. */
const middayBogota = (date: LocalDate) => new Date(`${date}T12:00:00-05:00`);

const blankDraft = (today: LocalDate, name: string) =>
  emptyDraftData({ name, downPaymentId: newId(), method: DEFAULT_PAY_METHOD, today });

/**
 * Nuevo cliente (HU-PAN-CLI-03; ronda 35, ADR-0051; ronda 44, ADR-0056): **el cliente solo existe al guardarlo**, pero lo
 * escrito no se pierde: se guarda solo, a cada cambio, como cliente sin guardar (en el teléfono al instante y en la nube
 * cuando hay señal). Salir no pregunta. «Guardar cliente» guarda cliente, libros, cuota y abonos en una sola transacción
 * y sus fotos pasan a la bandeja (ADR-0054). `?borrador=id` continúa uno; `?otro=1`, uno nuevo después de la pregunta.
 */
function NewCustomerRoute() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [today] = useState(() => todayBogota(systemClock));
  const draftParam = searchParams.get('borrador');
  const another = searchParams.has('otro');
  const nameParam = searchParams.get('nombre')?.trim() ?? '';
  const existing = useCustomerDraft(draftParam);
  const { drafts, loaded } = useCustomerDrafts();
  const startNewCustomer = useStartNewCustomer();

  // Qué se abre, decidido una sola vez: el cliente sin guardar que se continúa (cuando termine de leerse del teléfono)
  // o uno en blanco. Si el que se pidió ya no está (se guardó o se descartó en otro equipo), uno en blanco.
  const [start, setStart] = useState<{ id: string; data: CustomerDraftData; missing: boolean } | null>(() =>
    draftParam ? null : { id: newId(), data: blankDraft(today, nameParam), missing: false },
  );
  if (start === null && existing !== undefined)
    setStart(
      existing
        ? { id: existing.id, data: existing.data, missing: false }
        : { id: newId(), data: blankDraft(today, nameParam), missing: true },
    );

  // Atajo «Nuevo cliente» del ícono (o la ruta escrita a mano) con clientes sin guardar: la misma pregunta, sobre Clientes.
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current || !loaded || draftParam || another) return;
    asked.current = true;
    if (drafts.length === 0) return;
    startNewCustomer(nameParam || undefined);
    router.replace(ROUTES.customers);
  }, [loaded, draftParam, another, drafts.length, startNewCustomer, nameParam, router]);

  if (!start) return null;
  return (
    <NewCustomerForm
      key={start.id}
      id={start.id}
      initial={start.data}
      missing={start.missing}
      today={today}
    />
  );
}

function NewCustomerForm({
  id,
  initial,
  missing,
  today,
}: {
  id: string;
  initial: CustomerDraftData;
  /** Se pidió continuar uno que ya no está: la dirección vuelve a la de un cliente nuevo. */
  missing: boolean;
  today: LocalDate;
}) {
  const shell = useAppShell();
  const router = useRouter();
  const mobile = usePlatform() === 'mobile';
  const toast = useToast();
  const actions = useCustomerDraftActions();
  const saveStatus = useDraftSaveStatus(id, shell.isOnline);
  const [data, setDataState] = useState(initial);

  useEffect(() => {
    if (missing) window.history.replaceState(null, '', ROUTES.newCustomer);
  }, [missing]);

  const [choosingLocation, setChoosingLocation] = useState(false);
  const [tiles] = useState(mapTiles);
  const [addingBook, setAddingBook] = useState(false);
  const [focusPaymentId, setFocusPaymentId] = useState<string | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  const saved = useRef(false);
  /** Lo último escrito (cambia solo con `update`), para escribir encima sin esperar a que se dibuje. */
  const latest = useRef(initial);

  const { saveNewCustomer } = useSaveNewCustomer();
  const rememberLastChosenPoint = useRememberLastChosenPoint();
  const photoUrls = useDraftPhotoUrls([
    ...data.photos,
    ...data.invoices.flatMap((invoice) => invoice.photos),
  ]);

  /** Cada cambio queda en el teléfono (y sube solo); la dirección pasa a ser la del borrador, por si la app se cierra. */
  const update = useCallback(
    (change: (current: CustomerDraftData) => CustomerDraftData) => {
      if (saved.current) return;
      const next = change(latest.current);
      latest.current = next;
      setDataState(next);
      void actions.write(id, next);
      if (!isEmptyDraft(next) && !new URLSearchParams(window.location.search).has('borrador'))
        window.history.replaceState(null, '', ROUTES.continueCustomerDraft(id));
    },
    [actions, id],
  );

  // Al salir (flecha, menú o «atrás» del celular) no se pregunta: queda sin guardar y se avisa. En modo estricto el
  // efecto se desmonta y se vuelve a montar enseguida: el aviso espera a confirmar que de verdad se salió.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      setTimeout(() => {
        const left = latest.current;
        if (mounted.current || saved.current || isEmptyDraft(left)) return;
        toast.show({ message: copy.customers.unsaved.left(firstName(left.name)), tone: 'info' });
      }, 0);
    };
  }, [toast]);

  const debt = data.books.reduce((sum, b) => sum + (b.agreedPrice ?? b.price ?? 0), 0);
  const pending = Math.max(0, debt - (data.downPayment.amount ?? 0));
  const scheduledTotal = data.schedule.reduce((sum, row) => sum + row.amount, 0);
  const downDateInFuture = data.downPayment.paidOn > today;
  const updatePayment = (rowId: string, patch: Partial<ScheduleDraftRow>) =>
    update((d) => ({
      ...d,
      schedule: sortByDueDate(d.schedule.map((row) => (row.id === rowId ? { ...row, ...patch } : row))),
    }));

  /** Una foto nueva: primero su archivo en el teléfono (sobrevive a que se cierre la app), luego en lo escrito. */
  const addPhoto = async (file: File, place: (ref: DraftPhotoRef) => void) => {
    const ref: DraftPhotoRef = { photoId: newId(), uploaded: null };
    await actions.savePhoto(id, ref.photoId, file);
    place(ref);
  };
  const thumbs = (refs: readonly DraftPhotoRef[]) =>
    refs.flatMap((ref) => {
      const thumbUrl = photoUrls[ref.photoId];
      return thumbUrl ? [{ photoId: ref.photoId, thumbUrl }] : [];
    });

  const leave = (href: string) => router.push(href);

  const save = async () => {
    // Lo último escrito debe estar en el teléfono: sus fotos pasan desde ahí a la bandeja.
    await actions.flush();
    const result = await saveNewCustomer(toNewCustomer(id, data));
    if (!result.ok) {
      toast.show(errorToast(result.error));
      // Que el resumen siga abierto: todo sigue en el teléfono para corregir o reintentar.
      throw new Error(result.error.code);
    }
    saved.current = true;
    // 2026-12-08: el cliente ya quedó guardado; recordar el punto del mapa es un extra y nunca debe dejar el diálogo
    // abierto (si fallara, «Guardar cliente» parecería no responder).
    if (data.location)
      await rememberLastChosenPoint({ lat: data.location.latitude, lng: data.location.longitude }).catch(
        () => undefined,
      );
    toast.show({ message: copy.customers.create.saved, tone: 'success' });
    router.push(ROUTES.customer(id));
    // Sin esperar: sus fotos pasan a la bandeja (que vive fuera de esta pantalla) y el borrador se va del teléfono.
    void actions.afterSaved(id);
  };

  const screen = (
    <NewCustomerScreen
      name={data.name}
      onNameChange={(name) => update((d) => ({ ...d, name }))}
      nameError={undefined}
      avatarEmoji={data.avatarEmoji}
      onAvatarChange={(avatarEmoji) => update((d) => ({ ...d, avatarEmoji }))}
      avatarDisabledReason={null}
      invoices={data.invoices.map((invoice) => ({
        invoiceId: invoice.invoiceId,
        number: invoice.number,
        date: invoice.date,
        photos: thumbs(invoice.photos),
      }))}
      onCreateInvoice={(file) =>
        addPhoto(file, (ref) =>
          update((d) => ({
            ...d,
            invoices: [...d.invoices, { invoiceId: newId(), number: null, date: today, photos: [ref] }],
          })),
        )
      }
      onAddInvoicePhoto={(invoiceId, file) =>
        addPhoto(file, (ref) =>
          update((d) => ({
            ...d,
            invoices: d.invoices.map((i) =>
              i.invoiceId === invoiceId ? { ...i, photos: [...i.photos, ref] } : i,
            ),
          })),
        )
      }
      onInvoiceChange={(invoiceId, patch) =>
        update((d) => ({
          ...d,
          invoices: d.invoices.map((i) => (i.invoiceId === invoiceId ? { ...i, ...patch } : i)),
        }))
      }
      onReplaceInvoicePhoto={(invoiceId, photoId, file) =>
        addPhoto(file, (ref) =>
          update((d) => ({ ...d, invoices: replaceInvoicePhoto(d.invoices, invoiceId, photoId, ref) })),
        )
      }
      onRemoveInvoicePhoto={(photoId) =>
        update((d) => ({ ...d, invoices: removeInvoicePhoto(d.invoices, photoId) }))
      }
      invoiceDisabledReason={null}
      phone={data.phone}
      onPhoneChange={(phone) => update((d) => ({ ...d, phone }))}
      address={data.address}
      onAddressChange={(address) => update((d) => ({ ...d, address }))}
      info={data.info}
      onInfoChange={(info) => update((d) => ({ ...d, info }))}
      location={data.location && { lat: data.location.latitude, lng: data.location.longitude }}
      mapsLink={mapsLinkFor({
        latitude: data.location?.latitude ?? null,
        longitude: data.location?.longitude ?? null,
        mapsUrl: null,
        address: data.address,
      })}
      tiles={tiles}
      onChooseLocation={() => setChoosingLocation(true)}
      onRemoveLocation={() => update((d) => ({ ...d, location: null }))}
      photos={thumbs(data.photos)}
      onAddPhoto={(file) => addPhoto(file, (ref) => update((d) => ({ ...d, photos: [...d.photos, ref] })))}
      onReplacePhoto={(photoId, file) =>
        addPhoto(file, (ref) => update((d) => ({ ...d, photos: replacePhoto(d.photos, photoId, ref) })))
      }
      onRemovePhoto={(photoId) => update((d) => ({ ...d, photos: removePhoto(d.photos, photoId) }))}
      photoDisabledReason={null}
      books={data.books.map((b) => {
        const agreed = b.agreedPrice ?? b.price ?? 0;
        return {
          copyId: b.copyId,
          titleName: b.titleName,
          titleImageUrl: b.imageUrl,
          number: b.number,
          agreedPrice: agreed,
          publicPriceSnapshot: b.price,
          priceDelta: b.price !== null && agreed !== b.price ? agreed - b.price : null,
          soldAt: middayBogota(b.soldOn),
        };
      })}
      copyHref={ROUTES.copy}
      onAddBook={() => setAddingBook(true)}
      onRemoveBook={(copyId) => update((d) => ({ ...d, books: d.books.filter((b) => b.copyId !== copyId) }))}
      debt={debt}
      downPayment={data.downPayment}
      onDownPaymentChange={(patch) => update((d) => ({ ...d, downPayment: { ...d.downPayment, ...patch } }))}
      downPaymentDateError={downDateInFuture ? copy.customers.create.payments.dateInFuture : undefined}
      schedule={data.schedule}
      focusPaymentId={focusPaymentId}
      onAddPayment={() => {
        const rowId = newId();
        update((d) => ({
          ...d,
          schedule: [
            ...d.schedule,
            { id: rowId, dueDate: null, amount: proposedAmount(pending, scheduledTotal) },
          ],
        }));
        setFocusPaymentId(rowId);
      }}
      onPaymentDateChange={(rowId, dueDate) => updatePayment(rowId, { dueDate })}
      onPaymentAmountChange={(rowId, amount) => updatePayment(rowId, { amount })}
      onRemovePayment={(rowId) =>
        update((d) => ({ ...d, schedule: d.schedule.filter((row) => row.id !== rowId) }))
      }
      today={today}
      excess={null}
      banner={shell.offlineBanner}
      isOnline={shell.isOnline}
      created={data.name.trim() !== ''}
      saveStatus={saveStatus}
      firstName={firstName(data.name)}
      hasContent={!isEmptyDraft(data)}
      onSave={save}
      discardOpen={discardOpen}
      onDiscardOpenChange={setDiscardOpen}
      onDiscard={async () => {
        // Se borra lo escrito y sus fotos (del teléfono y de la nube): no queda nada.
        saved.current = true;
        await actions.discard(id);
        router.push(ROUTES.customers);
      }}
      backHref={ROUTES.customers}
      onLeave={() => leave(ROUTES.customers)}
    />
  );
  const sheet = (
    <>
      {addingBook && (
        <DraftBooksContainer
          books={data.books}
          onChange={(books) => update((d) => ({ ...d, books }))}
          today={today}
          onClose={() => setAddingBook(false)}
        />
      )}
      {choosingLocation && (
        <LocationPickerContainer
          saved={data.location}
          onConfirm={async (chosen) => {
            update((d) => ({ ...d, location: chosen }));
            return true;
          }}
          onClose={() => setChoosingLocation(false)}
        />
      )}
    </>
  );
  if (mobile)
    return (
      <>
        {screen}
        {sheet}
      </>
    );
  return (
    <ShellScreen nav={{ ...shell.nav, onNavigate: leave, onNewCustomer: undefined }}>
      {screen}
      {sheet}
    </ShellScreen>
  );
}

export default function NewCustomerPage() {
  return (
    <Suspense>
      <NewCustomerRoute />
    </Suspense>
  );
}
