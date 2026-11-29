import type { AddCopiesInput } from '@/domain/add-batch';
import type { CopiesListCopy } from '@/domain/copies-list';
import type { CopyEvent } from '@/domain/copy';
import type { DetailCopy } from '@/domain/copy-detail';
import type { FlaggedCopyInput, StockCopy } from '@/domain/inventory';
import type { StocktakeCopy } from '@/domain/stocktake';
import type { AppError } from '@/domain/shared/errors';
import type { Result } from '@/domain/shared/result';
import type { Instant, LocalDate } from '@/domain/time';

/** Un ejemplar recién creado por el lote, con el número que le asignó la base. */
export type CreatedCopy = { readonly copyId: string; readonly titleId: string; readonly number: number };

/** Ejemplares (HU-INV-01). Las HU de Inventario agregan aquí sus lecturas y acciones. */
export interface CopyRepository {
  /**
   * Historial del ejemplar, del más reciente al más antiguo.
   * Errores: `NOT_FOUND` (no existe, no es del usuario o está eliminado, R5), `NETWORK_ERROR`.
   */
  getHistory(copyId: string): Promise<Result<CopyEvent[], AppError>>;

  /**
   * Crea todo el lote o nada (HU-INV-02, función `add_copies`). Reintentar con los mismos `copyIds`
   * devuelve los ya creados. Errores: `BATCH_EMPTY`, `DATE_IN_FUTURE`, `TITLE_INACTIVE`
   * (`details.titleIds`), `VALIDATION`, `CONFLICT`, `FORBIDDEN`, `NETWORK_ERROR`.
   */
  addBatch(input: AddCopiesInput): Promise<Result<{ created: CreatedCopy[] }, AppError>>;

  /**
   * Ejemplares en físico y con novedad, sin borrados (HU-INV-03, R1/R4). Errores: `NETWORK_ERROR`.
   */
  listStock(): Promise<Result<StockCopy[], AppError>>;

  /** Ejemplares en físico de un título, sin borrados (HU-INV-03). Errores: `NETWORK_ERROR`. */
  listInStockOfTitle(titleId: string): Promise<Result<StockCopy[], AppError>>;

  /**
   * Ejemplares con novedad y su novedad abierta: nota y fecha en que se marcó (HU-INV-03, BR-COPY-10).
   * Errores: `NETWORK_ERROR`.
   */
  listFlagged(): Promise<Result<FlaggedCopyInput[], AppError>>;

  /**
   * Ejemplares no eliminados ni devueltos al líder, con sus precios copiados, para Hacer inventario (F-22,
   * ADR-0053). Errores: `NETWORK_ERROR`.
   */
  listForStocktake(): Promise<Result<StocktakeCopy[], AppError>>;

  /** Todos los ejemplares no eliminados, para la lista de ejemplares (HU-INV-04). Errores: `NETWORK_ERROR`. */
  listAll(): Promise<Result<CopiesListCopy[], AppError>>;

  /**
   * El ejemplar y su novedad abierta (HU-INV-05). Errores: `NOT_FOUND` (no existe, no es del usuario o
   * está eliminado), `NETWORK_ERROR`.
   */
  getDetail(
    copyId: string,
  ): Promise<Result<{ copy: DetailCopy; openIssue: { note: string; createdAt: Instant } | null }, AppError>>;

  /**
   * Cambia la fecha de recibido (función `update_copy_received_date`). Errores: `DATE_IN_FUTURE`,
   * `DATE_AFTER_SALE`, `NOT_FOUND`, `FORBIDDEN`, `NETWORK_ERROR`.
   */
  updateReceivedDate(copyId: string, date: LocalDate): Promise<Result<void, AppError>>;

  /**
   * Vende un ejemplar en físico a un cliente por su precio público copiado (HU-CLI-09). Idempotente.
   * `soldOn`: el día de la venta (HU-CLI-13); sin él, hoy. Errores: `COPY_NOT_IN_STOCK`, `COPY_IS_MINIBOOK`,
   * `CUSTOMER_ARCHIVED`, `SOLD_IN_FUTURE`, `SOLD_BEFORE_RECEIVED`, `NOT_FOUND`, `NETWORK_ERROR`.
   */
  assignToCustomer(copyId: string, customerId: string, soldOn?: LocalDate): Promise<Result<void, AppError>>;

  /**
   * Cambia la fecha de venta de un ejemplar vendido (HU-CLI-13, función `update_sold_at`). El mismo día no cambia
   * nada. Devuelve el cliente. Errores: `COPY_NOT_SOLD`, `COPY_IS_MINIBOOK`, `SOLD_IN_FUTURE`,
   * `SOLD_BEFORE_RECEIVED`, `VALIDATION`, `NOT_FOUND`, `FORBIDDEN`, `NETWORK_ERROR`.
   */
  updateSoldAt(copyId: string, soldOn: LocalDate): Promise<Result<{ customerId: string }, AppError>>;

  /**
   * Quita un libro de su cliente: vuelve a físico (HU-CLI-09 con `wrong_registration`, HU-CLI-10 con
   * `customer_returned`). Devuelve el cliente. Errores: `COPY_NOT_SOLD`, `COPY_IS_MINIBOOK`, `NOT_FOUND`,
   * `NETWORK_ERROR`.
   */
  /**
   * Precio acordado de un ejemplar vendido (HU-INV-06): `price` entero ≥ 0, o `null` para restaurar el
   * precio público copiado. El mismo precio no cambia nada. Devuelve el cliente y los precios anterior y
   * nuevo. Errores: `VALIDATION` (`price`), `COPY_NOT_SOLD`, `COPY_IS_MINIBOOK`, `NOT_FOUND`, `NETWORK_ERROR`.
   */
  updateAgreedPrice(
    copyId: string,
    price: number | null,
  ): Promise<Result<{ customerId: string; previousPrice: number; agreedPrice: number }, AppError>>;

  /**
   * Marca con novedad (HU-INV-07): `note` ya validada. Errores: `VALIDATION` (`note`), `COPY_NOT_IN_STOCK`,
   * `NOT_FOUND`, `NETWORK_ERROR`.
   */
  flag(copyId: string, note: string): Promise<Result<void, AppError>>;

  /** Resuelve la novedad abierta. Errores: `COPY_NOT_FLAGGED`, `NOT_FOUND`, `NETWORK_ERROR`. */
  resolveIssue(
    copyId: string,
    resolution: 'found' | 'lost' | 'removed',
    note: string | null,
  ): Promise<Result<void, AppError>>;

  /** Deshace la última resolución (reabre la misma novedad). Errores: `UNDO_NOT_AVAILABLE`, `NOT_FOUND`. */
  undoResolveIssue(copyId: string): Promise<Result<void, AppError>>;

  /**
   * Elimina (HU-INV-08): `note` ya normalizada (o `null`). Errores: `COPY_NOT_DELETABLE`, `NOT_FOUND`,
   * `NETWORK_ERROR`.
   */
  delete(copyId: string, note: string | null): Promise<Result<void, AppError>>;

  /** Deshace la eliminación. Errores: `UNDO_NOT_AVAILABLE`, `NOT_FOUND`, `NETWORK_ERROR`. */
  undoDelete(copyId: string): Promise<Result<void, AppError>>;

  /**
   * Devuelve al líder en una operación (HU-INV-09), ya validada. Idempotente por `opId`. Errores:
   * `NOTE_REQUIRED`, `SELECTION_EMPTY`, `VALIDATION`, `COPY_NOT_IN_STOCK` (`details.copyIds`),
   * `NOT_ENOUGH_STOCK` (`details.titleId`), `NETWORK_ERROR`.
   */
  returnToLeader(input: {
    readonly opId: string;
    readonly copyIds: readonly string[];
    readonly minibookLines: readonly { readonly titleId: string; readonly quantity: number }[];
    readonly note: string;
  }): Promise<Result<{ returnedCopyIds: string[] }, AppError>>;

  /** Deshace la devolución de un ejemplar. Errores: `NOTE_REQUIRED`, `UNDO_NOT_AVAILABLE`, `NOT_FOUND`. */
  undoReturnToLeader(copyId: string, note: string): Promise<Result<void, AppError>>;

  returnFromCustomer(
    copyId: string,
    reason: 'wrong_registration' | 'customer_returned',
  ): Promise<Result<{ customerId: string }, AppError>>;
}
