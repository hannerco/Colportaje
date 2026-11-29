# Glosario

**Fuente única de nombres.** UI y docs en español; código (tablas, variables, tipos, rutas internas) en inglés. **Nombre de la app: "Colportor"** (marca de Emprendum; hoy la usa el dueño con unos pocos colportores). Para añadir un concepto, primero se añade aquí. Los nombres de UI marcados 🔶 están en revisión (ver `06-planificacion/OPEN-QUESTIONS.md` RV-01).

## Decisiones de nombre en la interfaz (cerradas)
| En pantalla | Notas |
|---|---|
| **Abonos** (de clientes) | Se queda "Abono" |
| **Abibonos** | Se queda así (chiste interno que el dueño quiere conservar). El tooltip dice **"Entrega al líder"** |
| **Minibooks** | Literalmente "Minibooks" |
| **Dinero**, **Hacer inventario**, **Nuevo cliente**, **Hoy** | Se quedan ("Vender" ya no existe, ADR-0035). "Hoy" no lleva subtítulos (BR-GEN-12); "Pendientes del día" es solo un alias |
| **Catálogo** | Sección del admin donde se gestionan los Títulos |
| **Libros** | Lo que ve el colportor en listas y selectores ("Libros en físico", "¿Qué libro recibiste?") |
| **Ejemplar** | Cada unidad física; aparece en detalles y tooltips |
| **Título** | Existe sobre todo en el código y en los tooltips ("un título es un libro del catálogo; un ejemplar es cada copia física tuya") |
| **Archivar** (cliente) | Reemplaza a "eliminar cliente" |
| **Devolver a inventario** | Acción de devolución / quitar un libro de un cliente |
| **Con novedad** | Antes "Sin resolver" |
| Estado del cliente | `payment_standing`: **Vencido** `overdue` (rojo) / **Pagando** `current` (gris; debe algo y va cumpliendo) / **Saldado** `settled` (verde, el único; ya pagó todo); píldora suave con ícono en escritorio; en móvil, ícono del estado + etiqueta "Debe" sobre el saldo (BR-CUS-13) |
| Barra flotante | Barra inferior móvil tipo píldora con 4 íconos y botón de "Nuevo cliente" (persona con "+") aparte |
| Entregar (botón de Hoy) | Abre Nuevo Abibono precargado con los abonos `collected` libres (BR-DEP-13); su lugar en Hoy está pendiente (OQ-40) |
| **Entregar al líder** (botón de Dinero) | Acción principal de Dinero; abre Nuevo Abibono precargado (BR-DEP-13/14, ronda 26) |
| **Dinero total** | `money_total`: suma de los abonos no cancelados (Entregado + Cobrado + Por cobrar); base de los porcentajes de Dinero (BR-DEP-14) |
| **Precio de referencia** | Precio público vigente del título (en minibooks sin precio público, el colportor) que se muestra por título en Libros en físico; no es una suma. Cada ejemplar conserva su propio precio congelado (BR-INV-03) |
| **Corregir** (fecha de un abono) | Cambio de fecha mientras el cliente se crea: cambia también la fecha original y no deja historial; después, todo cambio es **prórroga** (BR-PAY-06) |
| Token de diseño | Variable CSS con un valor visual (tamaño de letra por rol, color, radio…) definida en `src/ui/tokens/tokens.css`; `--font-scale` escala toda la tipografía (BR-GEN-13) |
| Ubicación (del cliente) | `latitude` / `longitude` + `location_accuracy_m`; se elige con el **selector de ubicación** (pin al centro) que se abre con el botón **"Elegir en mapa"**, centrado en la ubicación actual (BR-CUS-08) |
| Avatar (del cliente) | `avatar_emoji`: emoji opcional; sin él, avatar por defecto derivado: ícono de persona sobre fondo neutro (BR-CUS-15) |
| Aviso de vencidos | Fila única "N cobros vencidos ›" en Hoy; abre Dinero ▸ Por cobrar ▸ Vencidos |
| Microícono de tipo | Único color de categoría: ícono pequeño (solo trazo) que distingue cobro / visita / capacitación |
| Iconos | Cada sección tiene un ícono propio; en móvil la barra inferior muestra íconos con su nombre (label) y el título está en la cabecera |

## Roles
| UI / docs | Código | Notas |
|---|---|---|
| Colportor | `colportor` | Vendedor de libros. Usuario de la v1 |
| Administrador | `admin` | Gestiona catálogo, ajustes, invitaciones. Modo conmutable en Ajustes |
| Líder | `leader` | Entrega libros y recibe dinero. **Fase 3** |

## Entidades
| UI / docs | Código (tabla) | Descripción |
|---|---|---|
| Cliente | `customer` | Persona a quien se vende o visita. Sin libros vendidos = prospecto (derivado) |
| Prospecto | *(derivado)* `is_prospect` | Cliente sin ejemplares vendidos |
| Título 🔶 | `title` | Un libro del catálogo (un registro por libro). Categoría cultural / religioso / minibook |
| Ejemplar 🔶 | `copy` | Una unidad física de un Título. Tiene `number` consecutivo por título y colportor |
| Número (de ejemplar) | `copy.number` | "Corazón tranquilo #12" |
| Abono | `payment` | Pago de un cliente (cuota inicial, programado o extra) |
| Prórroga | `payment_reschedule` | Cambio de fecha de un abono programado (historial) |
| Abibono 🔶 | `leader_deposit` | Entrega de dinero al líder, con recibo |
| Asignación de minibooks a un Abibono | `leader_deposit_minibook_allocation` | Cuánto de una entrada de minibooks se entrega |
| Entrada de minibooks 🔶 | `minibook_sale` | Venta en lote de un título minibook, sin cliente |
| Visita | `visit` | Cita para volver a ver a un cliente o prospecto (agregación) |
| Capacitación | `training` | Evento con una empresa, con fecha y hora |
| Recordatorio | `reminder` | Aviso de una visita o capacitación |
| Novedad | `copy_issue` | Descuadre de un ejemplar ("Con novedad") |
| Evento de abono | `payment_event` | Recortes, cancelaciones, reaperturas (solo inserción) |
| Evento de Abibono | `leader_deposit_event` | Confirmación y reapertura con motivo |
| Evento de ejemplar | `copy_event` | Historial (recibido, vendido, devuelto…) |
| ~~Favorito~~ | ~~`title_favorite`~~ | Eliminado en la ronda 26 (ADR-0043) |
| Factura | `customer_invoice` | N.º y fecha opcionales con **una o varias fotos**; no existe sin foto (ADR-0042) |
| Foto | `photo` | Imagen de info de cliente, de una factura o de un recibo |
| Ajustes | `app_settings` | Meta de bonificación |
| Meta (de bonificación) | `bonus_goal` | 4.000.000 por defecto, editable por admin |
| Perfil / Rol | `profile` / `user_role` | El perfil guarda el formato de hora (12 h/24 h) y si está activo |

## Categorías de Título
| UI | Código | Ganancia orientativa | Cuenta para bonificación |
|---|---|---|---|
| Cultural | `cultural` | ~50 % | **Sí** |
| Religioso | `religious` | ~15 % | No |
| Minibook | `minibook` | libre (precio colportor bajo, ~1.500 o gratis) | No |

## Estados
| UI | Código | Entidad |
|---|---|---|
| En físico | `in_stock` | `copy` (antes "En inventario"; renombrado en la ronda 20 para no confundirse con el módulo Inventario. En la tabla de *Hacer inventario* la columna vuelve a llamarse «En inventario» e incluye los con novedad, ronda 42) |
| Vendido | `sold` | `copy` |
| **Con novedad** (antes "Sin resolver") | `flagged` | `copy` |
| Perdido (lo asumo yo) | `lost` | `copy` |
| Devuelto al líder | `returned_to_leader` | `copy` |
| Por cobrar (antes "Sin reclamar") | `scheduled` | `payment` |
| Cobrado (antes "Reclamado"; tooltip: "ya lo recibiste, falta entregarlo al líder") | `collected` | `payment` |
| Entregado al líder (antes "Entregado") | `delivered` | `payment` |
| Cancelado | `canceled` | `payment` |
| Borrador / Confirmado | `draft` / `confirmed` | `leader_deposit` |
| Pendiente / Hecha / Cancelada | `pending` / `done` / `canceled` | `visit` |
| Apareció / Perdido / Eliminar | `found` / `lost` / `removed` | resolución de `copy_issue` (Apareció y Perdido se pueden deshacer, BR-COPY-11) |

## Tipos de abono (`payment.kind`)
| UI | Código | Nace |
|---|---|---|
| Cuota inicial | `down_payment` | cobrado |
| Abono programado | `scheduled` | por cobrar, con fecha |
| Abono extra | `extra` | cobrado, sin fecha acordada |

## Campos de abono
| UI | Código |
|---|---|
| Fecha acordada **inicial** | `original_due_date` (inmutable) |
| Fecha acordada (actual) | `due_date` (la del calendario) |
| Fecha real | `paid_at` |
| Valor acordado | `agreed_amount` |
| Valor real | `paid_amount` |
| Método de pago | `method`: `cash` (Efectivo) / `transfer` (Transferencia) |

## Campos de Abibono
| UI | Código |
|---|---|
| Título | `title` |
| Fecha | `deposit_date` |
| Efectivo | `cash_amount` |
| Transferencia | `transfer_amount` |
| Total | `total` (derivado) |
| Esperado | `expected` (derivado) |
| Diferencia | `difference` (derivado; + sobrante / − faltante) |
| Recibo | `photo` con `kind = deposit_receipt` |

## Campos de ejemplar
| UI | Código |
|---|---|
| Precio acordado | `agreed_price` |
| Precio público (congelado) | `public_price_snapshot` |
| Precio colportor (congelado) | `colportor_price_snapshot` |
| Recibido el (fecha recibido) | `received_at` (editable, no futura) |
| Fecha vendido | `sold_at` |
| Precio distinto | `price_differs` (derivado) |
| Diferencia (aumento / descuento) | `price_delta` (derivado) |

## Valores derivados (nunca almacenados editables)
| UI | Código | Definición |
|---|---|---|
| Deuda | `debt` | Σ precio acordado de ejemplares vendidos al cliente |
| Suma de abonos | `paid_total` | Σ valor real de abonos cobrados o entregados |
| Saldo pendiente | `balance` | `debt − paid_total + credit_applied` |
| Saldo a favor | `credit` | `max(0, −balance)` |
| Saldo restante | `remaining` | `max(0, balance)` |
| Total programado | `scheduled_total` | Σ valor acordado de abonos por cobrar |
| Sobrante de programados | `excess` | `scheduled_total − remaining`; dispara la **alerta de abonos que no cuadran** |
| Sin programar | `unscheduled` | Saldo aún sin abonos programados (informativo) |
| Vendidos (Hacer inventario) | `stocktake_sold` | Ejemplares vendidos + perdidos; el perdido lleva marca (ronda 42) |
| En inventario (Hacer inventario) | `stocktake_on_hand` | Ejemplares en físico + con novedad. Solo en esta pantalla se llama así; en el resto de la app, «En físico» |
| Total (Hacer inventario) | `stocktake_total` | Vendidos + En inventario: lo recibido que no se eliminó ni se devolvió al líder |
| Precio colportor (Hacer inventario) | `stocktake_colportor_total` | Σ precio colportor de vendidos y perdidos (reemplaza «Perdidos asumidos» y «A responder al líder») |
| Precio público (Hacer inventario) | `stocktake_public_total` | Σ precio público de vendidos y perdidos, sin aumentos ni descuentos |
| Por cobrar (total) | `to_collect_total` (antes `street_money` / «Dinero en la calle») | Σ saldos restantes = programado + sin programar (abonos `canceled` no cuentan) |
| Total de venta | `sales_total` | Σ precio acordado de los libros vendidos (= Venta al público + Diferencia) |
| **Por entregar** (sin subtítulo; ⓘ: "dinero que ya cobraste y aún no has entregado al líder") | `to_deliver_total` | Σ abonos `collected` no entregados; desglose Efectivo `cash_to_deliver` / Transferencia `transfer_to_deliver` |
| Vencido | `overdue` | abono `scheduled` con `due_date < hoy` |
| Fecha de la venta | `first_sale_at` / `last_sale_at` | |
| Cliente desde | `customer_since` | Fecha de la primera venta; en un prospecto, la de creación |
| Último abono | `last_payment_at` | Fecha real más reciente de sus abonos cobrados o entregados (incluye cuota inicial) |
| Próximo abono | `next_due_date` | Fecha acordada más temprana de sus abonos por cobrar (incluye vencidos) |
| Programado | `scheduled_total_global` | Σ valor acordado de los abonos por cobrar (literal, aunque supere lo que se debe) |
| Dinero total | `money_total` | Σ abonos no cancelados: entregado + cobrado + programado |
| Progreso de bonificación | `bonus_progress` | Σ precio colportor de culturales vendidos ÷ meta |

## Procesos y pantallas
| UI | Código / ruta | Notas |
|---|---|---|
| **Hoy** (alias "Pendientes del día", "Agenda del día") | `/hoy` | Resumen del día |
| **Nuevo cliente** | `/clientes/nuevo` | Ficha viva: crea el cliente y permite agregarle libros, abonos y factura en línea |
| **Hacer inventario** | `/hacer-inventario` | Cuadre con el líder; incluye totalizadores |
| Inventario (vista de culturales) / Inventario TODOS (cultural + religioso) | `view = cultural` / `view = all` | Minibooks siempre aparte |
| Libros en físico | `/inventario` | Ejemplares `in_stock` por título |
| Agregar a inventario | `/inventario/agregar` | Títulos por categoría; se agrega **por lote** con Resumen (BR-COPY-02) |
| Dinero | `/dinero` | Abonos y Abibonos presentados juntos |
| Modo administrador | `/admin` | |
| Totalizador | `totalizer` | Pieza registrada en `features/totals/registry.ts` |
| Devolución | `return` | Ejemplar vendido vuelve a inventario; motivo `customer_returned` o `wrong_registration` |
| Archivar | `archived_at` | Oculta un cliente sin ejemplares vendidos; reversible |
| Reabrir (Abibono) | `reopen` | Devuelve un Abibono confirmado a borrador con motivo |
| Alerta de abonos que no cuadran | `schedule_excess_alert` | BR-PAY-13 |
| Barra de vista | `ViewBar` | Composición única de pestañas, búsqueda, filtro, orden y chips activos en todos los módulos; vive en la Plantilla de lista (ADR-0029, ADR-0050) |
| Cuadre | *(concepto)* | Reconciliación de cuentas con el líder |
| Campaña | `campaign` | **Backlog**; ~3 meses |
| Formato de hora | `time_format` | `12h` (por defecto) o `24h`, elegido en Ajustes |
| Bonificación | *(concepto)* | Regalo de la casa publicadora al alcanzar la meta de compra cultural |

## Componentes de la interfaz (diseño ↔ código)
Biblioteca de componentes del lienzo (v1.1, 17/11/2026) ↔ código (ADR-0050). En el Storybook se ven con el nombre en español y la jerarquía del diseño. Los 46 nombres de íconos están en `07-historias-usuario/05-ui/HU-UI-03-icono.md`.

| En el diseño | Nivel | Código | Dónde |
|---|---|---|---|
| Fundamentos (`tok()`, `size()`) | Fundamentos | tokens CSS (`--color-*`, `--text-*`, `--size-*`…) | `src/ui/tokens/tokens.css` |
| Ícono (`Icono`) | Átomo | `Icon` | `src/ui/icons/` |
| Botón (`Boton`) | Átomo | `Button` | `src/ui/atoms/` |
| Pastilla de estado (`Pastilla`) | Átomo | `StatusPill` | `src/ui/atoms/` |
| Chip | Átomo | `Chip` | `src/ui/atoms/` |
| Etiqueta | Átomo | `DataTag` | `src/ui/atoms/` |
| Avatar | Átomo | `Avatar` | `src/ui/atoms/` |
| Campo de formulario (`Campo`) | Átomo | `Field` | `src/ui/atoms/` |
| Selección (`Seleccion`) | Átomo | `Choice`, `ChoiceGroup` | `src/ui/atoms/` |
| Pestañas (`Pestanas`) | Molécula | `Tabs` | `src/ui/molecules/` |
| Buscador | Molécula | `SearchBox` | `src/ui/molecules/` |
| Fila de dato (`FilaDato`) | Molécula | `DataRow` | `src/ui/molecules/` |
| Fila de lista (`FilaLista`) | Molécula | `ListRow`, `ListTable` | `src/ui/molecules/` |
| Aviso | Molécula | `Toast`, `ToastProvider` | `src/ui/molecules/` |
| Franja | Molécula | `Banner` | `src/ui/molecules/` |
| Tarjeta de métrica (`TarjetaMetrica`) | Molécula | `MetricCard` | `src/ui/molecules/` |
| Medidor | Molécula | `Gauge` | `src/ui/molecules/` |
| Historial | Molécula | `HistoryTimeline` | `src/ui/molecules/` |
| Menú (`Menu`) | Molécula | `Menu`, `SelectField` | `src/ui/molecules/` |
| Encabezado | Organismo | `PageHeader` | `src/ui/organisms/` |
| Isla | Organismo | `Island` | `src/ui/organisms/` |
| Navegación (`Navegacion`) | Organismo | `AppNav` | `src/ui/organisms/` |
| Diálogo (`Dialogo`) | Organismo | `ConfirmDialog` | `src/ui/organisms/` |
| Resumen de dinero (`ResumenDinero`) | Organismo | `MoneySummary` | `src/features/money/components/` |
| Estado vacío y de carga (`EstadoVacio`) | Organismo | `EmptyState`, `ListSkeleton` | `src/ui/organisms/` |
| Ventana de detalle (`VentanaDetalle`) | Organismo | `DetailWindow` | `src/ui/organisms/` |
| Barra de vista (composición) | Organismo | `ViewBar` | `src/ui/organisms/` |
| Plantilla de lista | Plantilla | `ListTemplate` | `src/ui/templates/` |
| Plantilla de detalle en islas | Plantilla | `DetailTemplate` | `src/ui/templates/` |

Valores de las props: en inglés, con su equivalente del diseño en cada HU (p. ej. `variant="primary"` = `variante="primario"`; `mode="side"` = `modo="lateral"`). Tema, plataforma y escala no son props: son `data-theme`, `data-platform` y `--font-scale` (ADR-0050).

