# Preguntas abiertas, supuestos y seguimientos

**Estado actual: no queda ninguna pregunta abierta de producto ni de arquitectura, salvo las decisiones de diseño (§3), OQ-34 (con el módulo Minibooks), OQ-40/41 (Hoy) y OQ-44 (pantalla de Iniciar sesión, ronda 31). En la ronda 26 se confirmaron OQ-30, 31, 32, 35 y 36 y se resolvió OQ-33.** Todas las dudas del documento original se resolvieron en la entrevista (ver `00-contexto/DECISION-LOG.md`, rondas 7–9). Este archivo conserva:

1. **Seguimientos (SG-*)** — cosas ya decididas que requieren una acción concreta, con responsable.
2. **Cosas por revisar (RV-*)** — decisiones que el dueño quiere reevaluar con uso real.
3. **Decisiones de diseño (DT-*)** — se toman con el diseño (ver `04-diseno/DESIGN-BRIEF.md` §11).
4. **Backlog declarado.**
5. **Tabla de resolución** de las preguntas abiertas anteriores (para trazabilidad).

Si aparece una duda nueva, se agrega aquí con ID `OQ-*` y un supuesto por defecto, y se pregunta al dueño.

---

## 1. Seguimientos (decididos, con acción pendiente)

| ID | Qué | Quién | Cuándo |
|---|---|---|---|
| SG-01 | ~~Repetir la medición de latencia desde un celular~~ | — | **Cerrado (2026-11-11):** los servidores ya están creados en us-east-1 / iad1 |
| SG-02 | **Crear las cuentas nuevas** de Supabase y Vercel y hacer login por CLI (`supabase login`, `vercel login`) siguiendo `05-operacion/GUIA-DESPLIEGUE-PASO-A-PASO.md` | Dueño | Cuando llegue el momento de desplegar |
| SG-03 | **Repositorio GitHub `Colportaje`**: creado y con la documentación subida (2026-11-04). Pasó a **privado** el 2026-11-10 (**resuelto**); ya se puede subir código. Nunca claves ni datos reales | Dueño | Hecho |
| SG-04 | **Fecha de diseño en Claude Design**: se pensó para los días 1–3, pero el diseño tomó más días. Se mantiene el plazo de 14 días y **William** ayudará a programar rápido cuando la visual esté definida (ronda 24) | Dueño | Al cerrar el diseño |
| SG-05 | **Aviso de tratamiento de datos (Ley 1581) — dejar para el final y recordárselo al dueño**: el agente redacta la **plantilla con huecos** (responsable y correo de contacto) en `docs/05-operacion/AVISO-DATOS-PLANTILLA.md`; el dueño define responsable y alguien con criterio legal la revisa antes de abrir a otros colportores | Agente / dueño | Antes del piloto con otros |
| SG-06 | **Decidir el paso a Supabase Pro (~25 USD/mes)** cuando el equipo use la app con dinero real (copias diarias, sin pausa) | Dueño | Tras validar con los colportores |
| SG-07 | **Presentar la app a Emprendum** (marca "Colportor") cuando se valide con los colportores | Dueño | Tras validar |
| SG-09 | **Proveedor de teselas: decidido (2026-11-20), OpenFreeMap** con MapLibre GL (ADR-0036); falta **probar la geolocalización en un iPhone real** y revisar sus términos antes de producción (el permiso puede repetirse en cada apertura) | Agente + dueño | Al implementar la ficha de cliente |
| SG-10 | **Elegir y probar el selector de emojis** (candidato `frimousse`; verificar mantenimiento activo), asegurar que sus datos queden guardados para funcionar **sin conexión** y revisar cómo se ve cada emoji en Android e iPhone | Agente | Al implementar el avatar |
| SG-11 | ~~**Fechas en el caché sin conexión**~~ (hallado en HU-CLI-04): el caché se guardaba como JSON y los `Date` volvían como texto al reabrir sin conexión | — | **Cerrado (2026-11-15):** el persister guarda las fechas marcadas y las restaura como `Date`; `CACHE_BUSTER` pasó a `v2` (descarta cachés viejas). Prueba: `tests/offline/offline-dates.test.ts` (DECISION-LOG #36) |
| SG-12 | **Renovar el token de Supabase de la CI** (`SUPABASE_ACCESS_TOKEN`, 90 días, creado el 2026-11-21): crear uno igual (permisos en `05-operacion/DEPLOYMENT.md` §5.4) y cargarlo con `gh secret set SUPABASE_ACCESS_TOKEN --repo hannerco/Colportaje`. Si vence, fallan keep-alive, backups y migraciones | Dueño | **Antes del 2027-02-19** |
| SG-08 | Nombre de dominio propio y correo SMTP para enviar invitaciones por correo (hoy: enlace por WhatsApp) | Dueño | Opcional, futuro |

## 2. Cosas por revisar con uso real

| ID | Tema | Estado actual | Condición para reabrir |
|---|---|---|---|
| RV-01 | **Nombres "Catálogo / Libros / Ejemplar / Título"** en la interfaz | Decisión del agente (el dueño propuso "Títulos y Ejemplares" por considerarlos menos ambiguos, pero prefirió confiar en la recomendación): *Catálogo* en el admin, *Libros* para el colportor, *Ejemplar* para la unidad, *Título* sobre todo en código y tooltips | Si el dueño ve **confusión** en uso, pide el cambio |
| RV-02 | **Ubicación y existencia de la barra de meta** | En Hoy | Si no le gusta (DT-02) |
| RV-03 | **Nombre "Abibono"** | Se conserva (chiste interno), tooltip "Entrega al líder" | Si confunde a nuevos colportores |
| RV-04 | Orden de recorte de abonos programados (BR-PAY-13: más próximo tras abono extra, más lejano tras devolución) | Sugerencia modificable por el usuario en el modal | Si resulta incómodo |
| RV-05 | **Tamaño de la letra en móvil** | Escala inicial: texto principal 17 px, secundario 15, mínimo 13 (basada en iOS/Material). El dueño siente que en los diseños el móvil se ve grande | Al ver la app en un dispositivo real: ajustar `--font-scale` o los tokens por rol (BR-GEN-13); cambiarlo es una sola variable |
| RV-06 | ~~Flujo de venta: asistente vs ficha viva~~ | **Resuelto (2026-11-03):** el dueño habló con usuarios del Notion y decidió **ficha viva** ("Nuevo cliente"); ya no hay "Vender" (ADR-0035) | — |
| RV-07 | **Pestañas del cliente solapadas con el filtro de estado** (Todos / Deudores / Saldados / Archivados vs. filtro Pagando / Vencido / Saldado) | Se conservan por ser lo más sencillo y visual (ronda 19) | Si resultan redundantes o confusas en la siguiente versión |
| RV-08 | **El libro perdido en la columna Vendidos de Hacer inventario** | Opción B (ronda 39): el perdido **no** suma en Vendidos; cuenta en Recibidos y la fila lleva el aviso «1 perdido». En el dinero sí cuenta como vendido a precio colportor. **El dueño no está muy convencido:** quizá sí deba sumarse en Vendidos, con un aviso en la fila | Al ver el diseño o al usar el módulo con datos reales |

## 3. Decisiones de diseño
Ver `04-diseno/DESIGN-BRIEF.md` §13: DT-01 (total de deuda en Clientes), DT-02 (barra de meta), DT-03 ("Con novedad"), DT-04 (íconos), DT-05 (~~antigüedad~~, cancelada en la ronda 21), DT-06 (barra de vista), DT-07 (tonos de los microíconos de tipo de evento), **DT-09 (redefinir "Hoy": ver abajo)**, **DT-10 (identificador visual del Título; cerrada en la ronda 28)**. **DT-11 cerrada** (ronda 26): Entregado en azul marino con candado (ronda 27), según la exploración elegida de Dinero. Las diferencias entre el diseño exportado y los docs, y lo que falta por diseñar, están en `04-diseno/pendientes/`. **DT-08 cerrada** (ronda 19): ítem del sidebar bajo Hoy + botón en Clientes.

**DT-09 · Redefinir "Hoy" (2026-11-04) — parcialmente cerrada en la ronda 25.** Decidido: Hoy es un resumen con (1) una línea de calendario del día con conteos por tipo, (2) **Por cobrar** con cobro rápido, (3) el número de libros en físico y la barra de meta; sin semana ni agenda, y "Agregar al inventario" no va en Hoy. Ver BR-CAL-07/09 y `04-diseno/HOY-BORRADOR.md`. **Pendiente:** lugar de la tarjeta «Por entregar» (OQ-40) y las formas geométricas de los microíconos (OQ-41).

**DT-10 · Identificador visual del Título — cerrada (ronda 28, 2026-11-11).** Cada título tiene una **imagen** que el equipo sube desde el panel de Admin (BR-TIT-02 `imagen`); se descartan el ícono y el emoji. Las portadas de ejemplo están en `04-diseno/referencias/portadas/` y tienen proporciones distintas (673×995, 600×600, 500×667, 373×551), así que se recortan a una proporción fija; esa proporción y si la imagen es obligatoria se definen al diseñar Admin. **Ronda 34 (2026-11-22):** cuadrada, 600 × 600, centrada sin recortar con fondo transparente; no es obligatoria.

## 4. Backlog declarado (explícito por el dueño)
- **Campañas** (tabla, filtros, metas por campaña, apartado de Metas ampliado: "en la nueva etapa tendrá muchas cosas").
- **Exportar "Hacer inventario" a PDF y CSV** ("en el futuro se podrá descargar"). Hoy: solo **Copiar resumen**.
- Cortes históricos de "Hacer inventario".
- Reembolsos a clientes.
- **Fusión de clientes duplicados.**
- Edición masiva de "Recibido el".
- Recordatorios/seguimiento de personas interesadas en minibooks.
- ~~Posible eliminación de totalizadores~~ **Hecho en la ronda 39:** en Hacer inventario solo quedan Compra y Venta.
- Migración de fotos a Cloudflare R2 al 70 % de uso.
- ~~Vista de clientes vencidos~~ (ya cubierta por el filtro de Estado «Vencido», BR-CUS-13).
- **Comprobante de abono compartible (idea próxima, ronda 25):** al cobrar un abono se genera una **imagen** con el nombre del colportor, los abonos cobrados, lo que falta y la fecha del próximo pago, con botón «Compartir por WhatsApp» hacia el número del cliente. Por verificar al implementar: generar la imagen, el menú de compartir del celular y un enlace `wa.me` son gratuitos; enviar la imagen automática al chat del cliente requiere la API de WhatsApp Business (de pago). Mínimo deseado: crear la imagen para mandarla. Módulo aún sin crear.
- **Filtro de clientes por libro** (hoy la búsqueda ya encuentra por título, BR-CUS-07).
- ~~Buscador "Agregar libro del inventario" de la ficha~~ (resuelto en la ronda 26, ADR-0044).
- **Orden inteligente de títulos** (idea futura, fuera de la v1): que Agregar al inventario muestre primero los libros que más pide el colportor (reemplaza la idea de favoritos, eliminada en la ronda 26).
- **"Ver facturas"** de un cliente o de todos (posible, ADR-0042).
- Invitaciones por correo automáticas (con dominio + SMTP propio).
- Offline de escritura y push (**fase 2**) y vista de líder (**fase 3**).

## 5. Tabla de resolución de preguntas anteriores

| ID previo | Tema | Resolución |
|---|---|---|
| OQ-01 | "Recientes" | Fecha de creación descendente + selector de orden (BR-CUS-05) |
| OQ-02 | Barra de meta | En Hoy; sujeta a diseño (DT-02) |
| OQ-03 | "Con novedad" | Resolución Apareció / Perdido (lo asumo yo) / Eliminar; diseño abierto (DT-03); sin mención al líder (BR-COPY-11) |
| OQ-04 | Máx. favoritos | 6, editable por admin (BR-INV-02). **Ronda 26:** los favoritos se eliminaron (ADR-0043) |
| OQ-05 | `received_at` editable | Sí: fecha pasada al agregar y edición en línea (BR-COPY-04) |
| OQ-06 | Hora de inicio del día | 07:00; sin recordatorios por defecto (BR-CAL-04) |
| OQ-07 | Tope saldo a favor | Monto ≤ saldo a favor vigente (BR-MBK-07) |
| OQ-08 | Fotos de recibo | Una por defecto, "Añadir otra" (BR-DEP-09) |
| OQ-09 | Compartir "Hacer inventario" | Solo "Copiar resumen"; PDF/CSV futuro (BR-GOAL-05) |
| OQ-10 | Borrado de cliente | Se reemplaza por **Archivar** (BR-CUS-09) |
| OQ-11 | Abono entre varios Abibonos | No; completo en uno (BR-DEP-08) |
| OQ-12 | Libros perdidos | El colportor asume; en Hacer inventario se cobra como vendido a precio colportor (BR-COPY-11, BR-GOAL-07, ronda 39) |
| OQ-13 | Nombres definitivos | Cerrados en `00-contexto/GLOSSARY.md`; revisión RV-01/RV-03 |
| OQ-14 | Ordenamientos de ejemplares | Recibido, vendido, título, precio acordado, diferencia |
| OQ-15 | Visibilidad de cifras | BR-GOAL-06 |
| OQ-16 | Abonos programados tras devolución | Alerta y recorte; `canceled` conservado (BR-PAY-13) |
| OQ-20 | Número de ejemplar offline (F2) | Provisional con marca; puede cambiar al sincronizar (BR-COPY-05) |
| OQ-21 | Búsqueda | Fuse.js |
| OQ-22 | UI | ~~Tailwind + shadcn/ui~~ → **CSS Modules + tokens + Radix, íconos Lucide y Storybook** (ADR-0050, ronda 31); estilo Notion |
| OQ-23 | Captura de fotos | `<input type=file capture>` |
| OQ-24 | Invitaciones | Desde el panel de admin: enlace copiable (BR-USR-05) |
| OQ-25 | Nombre de la app | **Colportor** (marca de Emprendum) |
| OQ-26 | Ley 1581 | Plantilla con huecos; SG-05 |
| OQ-27 | Región | **us-east-1** (medido) — ADR-0002 |
| OQ-28 | Plan de Supabase | Cuenta nueva, dos proyectos, ping anti-pausa, backups cada 2 días; Pro más adelante (SG-06) |
| OQ-29 | Vercel Hobby | Cuenta nueva, plan gratuito; decidido sobre Render |

## 6. Supuestos de reglas pendientes de confirmar (surgidos al preparar el dominio, 2026-10-29)
El código que los aplicaba se descartó el 2026-11-04; los supuestos quedan como valor por defecto para cuando se programe. El dueño ya resolvió ese día: orden de recorte, motivo de cancelación, prórroga y minibooks perdidos (ADR-0033).

| ID | Supuesto | Dónde vive | Estado |
|---|---|---|---|
| OQ-30 | Desempates deterministas: dos abonos programados con la misma fecha se recortan por orden de creación y luego por id; en el FIFO de minibooks, ejemplares recibidos el mismo día salen por número y luego por id | BR-PAY-13 | **Confirmado (ronda 26)** |
| OQ-31 | Los "2 meses" de la prórroga se cuentan **desde hoy**, en meses calendario (31/12 + 2 meses = 28/02) y el límite exacto sí se acepta sin confirmar | BR-PAY-06 | **Confirmado (ronda 26)** |
| OQ-32 | "Entregado al líder" en los totalizadores de minibooks suma solo asignaciones de Abibonos **confirmados** (un borrador aún no se entregó), igual que "Total abonado" | BR-MBK-08 | **Confirmado (ronda 26)**; se construye con el módulo Minibooks |
| OQ-33 | Editar un abono **por cobrar** solo cambia su valor acordado; las fechas se cambian únicamente con una prórroga | BR-PAY-06/11 | **Resuelto (ronda 26, ADR-0045):** el valor se edita; la fecha se **corrige** durante la creación del cliente y se **prorroga** después |
| OQ-34 | La fecha de una entrada de minibooks acepta cualquier día válido (no se restringe a no futura) y una venta normal ignora el cliente que se envíe | BR-MBK-02 | Por confirmar **con el módulo Minibooks** |
| OQ-35 | Al borrar una entrada de minibooks, el historial de cada ejemplar registra `returned` con motivo `wrong_registration` (no cuenta como devolución de un cliente) | BR-MBK-09 | **Confirmado (ronda 26)**; se construye con el módulo Minibooks |
| OQ-36 | Borrar un abono cobrado se trata como disparador de BR-PAY-13 con orden "más próximo" y motivo `manual` | BR-PAY-13 | **Confirmado (ronda 26)** |
| OQ-38 | **Avatar por defecto sin emoji:** ícono de persona (es derivado, el dominio no lo almacena) | `BR-CUS-15` | **Resuelto (ronda 19)** |
| OQ-39 | El diseño no pinta el monto en rojo cuando el cliente está vencido (lo marca el ícono de estado) | `BR-CUS-13` | **Resuelto (ronda 24)**: el monto no va en rojo |
| OQ-40 | **¿Qué pasa con la tarjeta «Por entregar» en Hoy?** A) se quita (vive solo en Dinero, con «Nuevo Abibono»; Hoy pierde el botón «Entregar», BR-DEP-13); B) se queda más abajo y sin acento; C) se queda arriba como hoy. Supuesto del asistente: **A**. El dueño dijo que será «menos importante» y su orden de Hoy no la nombra | `BR-CAL-07/08`, `BR-DEP-13` | **Por confirmar** (ronda 25) |
| OQ-41 | **¿Qué son las «figuras geométricas» del calendario?** Supuesto: los microíconos de tipo de evento (cobro / visita / capacitación), cada uno con una forma propia; la forma exacta la define Claude Design | `BR-CAL-07`, DT-07 | **Por confirmar** (ronda 25) |
| OQ-42 | **¿Dónde se guardan los backups?** Opciones: un repositorio privado de GitHub solo para backups cifrados, o un bucket de otro proveedor (p. ej. Cloudflare R2, gratis hasta 10 GB). Supuesto del asistente: repositorio privado aparte, con el archivo cifrado, mientras pese poco | `DEPLOYMENT.md` §8, HU-BASE-07 | **Resuelto (2026-11-16):** repositorio privado de GitHub solo para backups cifrados; **al llegar a 3 GB se migra a Cloudflare R2** (ver DECISION-LOG, derivada 49) |
| OQ-43 | **Fotos en iPhone: ¿Safari codifica WebP?** La compresión usa el canvas del navegador (`toBlob('image/webp')`). Si un navegador no sabe codificar WebP, entrega otro formato; hoy la app lo rechaza con `IMAGE_ENCODING_FAILED` para no subir el original (BR-PHO-01) y el bucket solo acepta WebP. Supuesto del asistente: verificarlo en un iPhone real junto con SG-09; si falla, agregar un codificador WebP en WebAssembly como respaldo (no cambia el contrato de `ImageCodec`) | `BR-PHO-01`, HU-BASE-05 | **Por verificar** en dispositivo real | **Respondida (2026-11-22, #55):** no lo codifica (el dueño no pudo subir fotos desde su iPhone 14); la app usa JPEG (PNG en portadas) cuando no hay WebP y el bucket de fotos acepta `image/jpeg`.
| OQ-44 | **Pantalla de Iniciar sesión sin diseño.** El back de sesión está hecho (HU-BASE-03), pero sin esta pantalla nadie puede usar la app fuera del Storybook. Supuesto: se diseña con la biblioteca actual (una isla con correo, contraseña, botón principal y la franja de sin conexión). Mientras tanto, HU-PAN-BASE-02 queda bloqueada | `04-diseno/pendientes/FALTA-TRANSVERSAL.md`, HU-PAN-BASE-02 | **Resuelta (2026-11-19):** el dueño pidió que se programe sin diseño, acorde a lo ya montado (DECISION-LOG 100). Si más adelante la diseña, se ajusta |
