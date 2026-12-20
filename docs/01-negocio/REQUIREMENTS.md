# Requisitos funcionales y criterios de aceptación

Formato: `RQ-<área>-NN` · fase `[F1]/[F2]/[F3]` · historia · **criterios de aceptación** (Dado/Cuando/Entonces). Cada criterio debe tener al menos una prueba (`03-arquitectura/TESTING.md`). Reglas completas en `01-negocio/BUSINESS-RULES.md`; flujos en `01-negocio/FLOWS.md` y `01-negocio/FLOWS-ALTERNATIVOS.md`.

**Plazo:** la fase 1 completa debe estar lista en **14 días** (ver `06-planificacion/ROADMAP.md`).

## Acceso, roles y administración
- **RQ-ACC-01 [F1]** Entro con correo + contraseña tras aceptar una invitación.
  - *Dado* un invitado, *cuando* abre su enlace y crea contraseña, *entonces* entra a **Hoy** con perfil y rol colportor creados. *Dado* alguien sin invitación, *entonces* no puede registrarse.
- **RQ-ACC-02 [F1]** Conmuto el modo administrador en Ajustes.
  - *Dado* un usuario sin rol admin, *entonces* no ve el conmutador y toda escritura admin es rechazada por el servidor.
- **RQ-ACC-03 [F1]** Cada colportor ve solo sus datos; el admin **tampoco** ve datos de negocio de otros.
  - *Dado* A y B, *cuando* A consulta cualquier tabla (incluso siendo admin), *entonces* nunca recibe filas de negocio de B (prueba RLS).
- **RQ-ACC-04 [F1]** Como admin, **invito** desde el panel: ingreso un correo y recibo un **enlace copiable** para enviar por WhatsApp; puedo **regenerarlo** si caduca.
  - *Entonces* el endpoint comprueba en servidor que quien llama es admin; la `service_role` nunca llega al cliente.
- **RQ-ACC-05 [F1]** Como admin, **genero un enlace de restablecimiento de contraseña** para un usuario.
- **RQ-ACC-06 [F1]** Como admin, **desactivo y reactivo** usuarios; uno desactivado no puede iniciar sesión y conserva sus datos.
- **RQ-ACC-07 [F1]** Elijo mi **formato de hora (12 h/24 h)** en Ajustes; por defecto 12 h.

## Catálogo (admin)
- **RQ-TIT-01 [F1]** Creo/edito/desactivo Títulos en **Catálogo** con todos sus campos.
  - *Dado* un título minibook, *entonces* el precio público es opcional; *dado* cultural/religioso, *entonces* es obligatorio y > 0.
  - *Cuando* desactivo un título con ejemplares, *entonces* no aparece al agregar a inventario y sus ejemplares siguen intactos y vendibles.
- **RQ-TIT-02 [F1]** Existe un script idempotente de carga inicial del catálogo.
- **RQ-TIT-03 [F1]** Edito la meta de bonificación (por defecto 4.000.000). *(El máximo de favoritos se eliminó en la ronda 26.)*

## Inventario y ejemplares
- **RQ-INV-01 [F1]** Agrego ejemplares **por lote** (ronda 26), **igual para libros y minibooks**.
  - *Cuando* toco tres veces "Corazón tranquilo" y una "Bebidas saludables", *entonces* veo "4 por agregar" y aún no existe ningún ejemplar nuevo.
  - *Cuando* confirmo "Agregar 4" en el Resumen, *entonces* se crean 4 ejemplares en una sola operación, con números consecutivos por título, precios copiados del título y la fecha del chip.
  - *Cuando* toco "Descartar", *entonces* no se crea nada. *Si* la operación falla, *entonces* no se crea ninguno (todo o nada).
- **RQ-INV-02 [F1]** *(Eliminado en la ronda 26: ya no hay favoritos.)*
- **RQ-INV-03 [F1]** Veo mis libros en físico por título con cantidad y precio de referencia (precio público vigente); minibooks al final y fuera del total; "Por resolver" aparte.
- **RQ-INV-04 [F1]** Veo todos los ejemplares (sin minibooks) en 4 vistas (Todos, En físico, Vendidos, Con descuentos y aumentos) con filtro Estado, orden (Recibido, Vendido, Título, Precio acordado, Diferencia; vacíos al final) y búsqueda por título, número o cliente, usando la barra de vista común.
  - *Dado* el orden "Vendido", *entonces* la fecha de cada fila es la de venta y los no vendidos quedan al final sin fecha, en cualquier sentido.
- **RQ-INV-05 [F1]** Edito el precio acordado de un ejemplar vendido y veo Precio distinto y Diferencia.
  - *Dado* público 50.000 y acordado 45.000, *entonces* diferencia −5.000 (descuento); *dado* 55.000, *entonces* +5.000 (aumento).
- **RQ-INV-06 [F1]** Marco "Con novedad" (nota obligatoria) y resuelvo: **Apareció**, **Perdido (lo asumo yo)** o **Eliminar**.
  - *Entonces* un ejemplar `flagged` no cuenta como físico; "Perdido" lo deja `lost` y en *Hacer inventario* cuenta como vendido en Vendidos, Precio colportor y Precio público; "Eliminar" lo borra sin contar en nada.
  - *Entonces* ningún texto de la app menciona que el líder pueda asumir una pérdida.
  - *Cuando* deshago "Apareció" o "Perdido" (desde el aviso o el historial), *entonces* el ejemplar vuelve a Con novedad con la misma nota (ronda 26).
- **RQ-INV-10 [F1]** Elimino un ejemplar En físico o Con novedad (nota opcional), nunca uno vendido, y puedo deshacerlo desde el aviso (BR-COPY-17).
- **RQ-INV-07 [F1]** **Devuelvo** un ejemplar vendido (motivo: *cliente lo devolvió* / *me equivoqué*) sin alterar abonos cobrados ni Abibonos.
  - *Dado* un cliente con un solo ejemplar a 50.000 que pagó 30.000 (ya entregados en un Abibono confirmado), *cuando* se devuelve, *entonces* deuda 0, abonos 30.000, Abibono intacto, **Saldo a favor 30.000**, el ejemplar conserva su `received_at`.
  - *Dado* ese cliente con otro ejemplar de 20.000, *cuando* se devuelve el de 50.000, *entonces* deuda 20.000, abonos 30.000, saldo a favor 10.000.
  - *Entonces* con motivo *me equivoqué*, no cuenta como devolución en estadísticas.
- **RQ-INV-08 [F1]** Agrego ejemplares con una **fecha de recibido pasada** (chip "Hoy ▾") y puedo **editar "Recibido el"** después (no futura, no posterior a la venta); el cambio queda en el historial.
- **RQ-INV-09 [F1]** **Devuelvo al líder** ejemplares `in_stock` en lote (libros por unidad, minibooks por cantidad tomando los más antiguos), sin importar su fecha de recibido, con nota obligatoria; puedo deshacerlo por ejemplar con nota.
  - *Entonces* no cuentan en ninguna cifra de *Hacer inventario* (salen del Total, Precio colportor y Precio público).

## Clientes
- **RQ-CUS-01 [F1]** Creo clientes con o sin libros (prospectos).
  - *Dado* un cliente sin ejemplares, *entonces* es prospecto: no aparece en listas por defecto ni en "Total clientes".
- **RQ-CUS-02 [F1]** La ficha muestra deuda, abonos (con Cancelados plegable), saldo pendiente/a favor, sin programar, fechas de venta derivadas, facturas, fotos, visitas.
- **RQ-CUS-03 [F1]** Pestañas Todos, Deudores, Saldados y Archivados; selector de orden (Más recientes por fecha de creación, Última modificación, Nombre, Saldo pendiente (antes «Mayor deuda»), Próximo abono incluidos vencidos) con sentido invertible y vacíos al final; interruptor "Incluir prospectos" (solo en Todos); cada fila muestra el saldo pendiente y, en escritorio, el último abono.
- **RQ-CUS-04 [F1]** Búsqueda local difusa sobre nombre, teléfono, información, dirección y libros (BR-CUS-07).
  - *Dado* "María Gómez" guardada, *cuando* busco "maria gomes", *entonces* aparece.
- **RQ-CUS-05 [F1]** Dirección en texto (manual) + ubicación con coordenadas + enlace de Maps opcional; **"Abrir en Maps"** lleva las coordenadas a la app de mapas del celular.
  - *Dado* un cliente con coordenadas, *entonces* "Abrir en Maps" abre `…/maps/search/?api=1&query=<lat>,<lng>`; *dado* solo enlace pegado, abre ese enlace; *dado* solo dirección en texto, busca esa dirección; *dado* nada, el botón no aparece.
- **RQ-CUS-11 [F1]** Búsqueda de clientes por nombre, teléfono, información, dirección y libros (BR-CUS-07); "Crear «texto»" desde un resultado vacío abre Nuevo cliente con ese nombre.
- **RQ-CUS-12 [F1]** Orden por Última modificación (BR-CUS-16) y sentido invertible en todos los criterios (BR-CUS-05).
- **RQ-CUS-13 [F1]** Factura con una o varias fotos, N.º opcional y fecha automática editable; no existe factura sin foto; un cliente puede tener varias; las fotos se pueden borrar (BR-CUS-17, ADR-0042); barra "Abonado el N % de la deuda" derivada (BR-CUS-10).
- **RQ-CUS-10 [F1]** Avatar con **emoji** opcional por cliente (ADR-0037).
  - *Dado* un cliente sin emoji, *entonces* se ve el avatar por defecto sobre fondo neutro; *dado* un emoji, *entonces* se ve en la lista, la tabla y la ficha.
  - *Entonces* el selector carga solo al abrirse y permite **quitar** el emoji; solo se acepta **un** emoji; no afecta la búsqueda.
- **RQ-CUS-09 [F1]** Elegir la ubicación con el botón **"Elegir en mapa"**, que abre un **selector con pin al centro** centrado en la ubicación actual (ADR-0036).
  - *Entonces* el permiso se pide solo al tocar el botón; el mapa muestra el pin fijo al centro y el círculo de precisión; **Confirmar** guarda las coordenadas del centro.
  - *Dado* precisión > 50 m, *entonces* aparece "Ubicación aproximada" y se puede repetir.
  - *Dado* permiso negado o sin GPS, *entonces* el selector se abre igual (último punto elegido o vista de Colombia) con un aviso discreto para ubicar el pin a mano.
  - *Entonces* en la ficha el mapa con pin carga **al tocar**, no al abrir la ficha.
- **RQ-CUS-06 [F1]** **Archivo** un cliente solo si no tiene ejemplares vendidos; sus abonos programados se cancelan con confirmación; sus abonos cobrados siguen en Dinero; lo restauro desde Archivados.
- **RQ-CUS-07 [F1]** Al crear un cliente, un aviso **no bloqueante** si hay mismo teléfono o nombre casi idéntico.
- **RQ-CUS-08 [F1]** La ficha ofrece **llamar** y **WhatsApp** cuando hay teléfono.

## Nuevo cliente y libros de un cliente
- **RQ-SAL-01 [F1]** **"Nuevo cliente"** (persona con "+") abre una **ficha viva** que se guarda sola; secciones en línea Libros → Abonos → Factura, sin orden obligatorio (BR-CUS-14).
  - *Dado* que escribo el nombre "Luz Marina", *entonces* el cliente existe (prospecto si no tiene libros). *Dado* que salgo sin nombre, *entonces* no se crea nada.
  - *Cuando* agrego un ejemplar, *entonces* queda `sold` con `customer_id`, `sold_at` y `agreed_price = precio público`; una cuota inicial queda `collected`; los programados `scheduled`.
  - *Entonces* **"Vender" no aparece** en ninguna etiqueta, ruta ni botón.
- **RQ-SAL-05 [F1]** Cierre de la ficha nueva (BR-CUS-14, AF-112): cabecera con **Descartar** y **Guardar cliente**; pantalla **Resumen** con **Guardar cliente** y **Seguir editando**.
  - *Dado* que toco Descartar, *entonces* se pide confirmación con lo que se perderá y, al confirmar, el cliente desaparece y sus libros vuelven al inventario.
  - *Dado* que salgo de la creación de cualquier forma sin tocar Guardar cliente, *entonces* se abre la misma confirmación (Seguir editando / Descartar); sin nombre, salgo directo.
  - *Dado* que ya toqué Guardar cliente, *entonces* Descartar ya no existe; Archivar sí.
  - *Dado* que cierro la app sin tocar ningún botón, *entonces* el cliente queda guardado como estaba.
- **RQ-SAL-07 [F1]** Quitar un libro: *Dado* una ficha **en creación** (antes de "Guardar cliente"), *entonces* el ejemplar vuelve al inventario sin preguntas ni modal (AF-114). *Dado* un cliente **ya guardado**, *entonces* se activa el flujo de devolución (F-16).
- **RQ-SAL-06 [F1]** Plan de abonos automático (BR-PAY-15): *Dado* saldo $140.000 y abonos de $30.000, *entonces* se crean $50.000, $30.000, $30.000, $30.000 (el sobrante va al más próximo) y la fila mayor no lleva marca. Editar un abono a mano acepta cualquier entero.
  - *Dado* hoy 07/11 y frecuencia quincenal, *entonces* las fechas sugeridas son 15/11, 30/11, 15/12, 30/12; *dado* mensual, 30/11, 30/12, 30/01, 28/02 (ronda 26).
  - *Dado* un cliente ya guardado que debe $100.000 con $40.000 programados, *cuando* aplico un plan, *entonces* reparte solo $60.000 y no toca los existentes.
- **RQ-SAL-02 [F1]** Un cliente existente compra de nuevo: abro su ficha y uso "Agregar libro"; el saldo se recalcula.
- **RQ-SAL-03 [F1]** Solo puedo agregar ejemplares `in_stock`; desde la ficha puedo agregar y quitar ejemplares.
- **RQ-SAL-04 [F1]** Avisos informativos en línea, sin bloqueo.
  - *Dado* abonos programados y ningún libro, *entonces* aparece "Aún no tiene libro" y el usuario puede seguir editando.
  - *Dado* programados que superan el saldo, *entonces* aparece una franja con **Revisar**; el modal solo se abre con Revisar o ante devolución, abono extra o baja de precio.

## Abonos
- **RQ-PAY-01 [F1]** Registro cuota inicial, abono programado y abono extra (pago fuera del plan, sin fecha acordada).
- **RQ-PAY-02 [F1]** Cobro un abono programado con monto/fecha reales (no futura) y método.
  - *Dado* acordado 50.000 y pagado 30.000, *entonces* `collected` por 30.000, saldo conserva 20.000 y se **sugiere** (no se crea) otro abono.
- **RQ-PAY-03 [F1]** Doy prórroga: `original_due_date` no cambia, `due_date` sí, se inserta historial.
  - *Cuando* aplazo dos veces, *entonces* hay 2 filas de historial y la fecha original sigue siendo la primera.
  - *Cuando* la nueva fecha no es posterior a la actual, *entonces* se rechaza (puede ser anterior a hoy, con aviso, ADR-0049); *cuando* cae a más de 2 meses desde hoy, *entonces* la app pide confirmar la fecha.
  - *Dado* un cliente en creación, *cuando* corrijo la fecha de un abono, *entonces* cambian la fecha actual y la original y no queda historial (ronda 26).
- **RQ-PAY-04 [F1]** Los abonos vencidos aparecen en Hoy solo como **aviso único** que abre Dinero ▸ Por cobrar ▸ Vencidos; el detalle se ve en Dinero y en el calendario.
- **RQ-PAY-05 [F1]** Un abono en un Abibono confirmado está bloqueado (se desbloquea solo reabriendo el Abibono).
- **RQ-PAY-06 [F1]** **Alerta de abonos que no cuadran** (BR-PAY-13).
  - *Dado* saldo restante 20.000 y programados 40.000 (4 × 10.000), *cuando* el cliente da un abono extra de 20.000, *entonces* aparece el modal con sobrante 20.000; **Recortar** cancela los **2 más próximos**.
  - *Dado* una devolución con el mismo sobrante, *entonces* **Recortar** cancela los **2 más lejanos**.
  - *Entonces* los cancelados quedan `canceled` con motivo, visibles en "Cancelados", y **no** cuentan en calendario, Hoy ni por cobrar.
  - *Cuando* el sobrante es menor que un abono, *entonces* se reduce su `agreed_amount` y el valor anterior queda en `payment_event`.
  - *Cuando* elijo "Dejar como está" (solo disponible si el cliente aún debe algo), *entonces* la ficha muestra un aviso persistente.
  - *Cuando* el saldo es 0 o a favor, *entonces* "Dejar como está" no se ofrece.
  - *Dado* programados menores que el saldo, *entonces* no hay alerta, solo "sin programar".

## Dinero y Abibonos
- **RQ-DEP-01 [F1]** Veo lo **"Por entregar (Cobrado)"** en la tarjeta de Dinero (total y desglose en efectivo y transferencia) con "Entregar al líder" (BR-DEP-14).
- **RQ-DEP-09 [F1]** En Abonos de clientes veo el medidor con el % entregado, las tarjetas Entregado / Cobrado / Por cobrar (tocables para filtrar) y Dinero total; uso las vistas Todos / Por cobrar / Por entregar / Entregados / Cancelados, el filtro de método, la búsqueda y el orden. En Por cobrar veo los vencidos, los totales programado y sin programar y puedo cobrar desde la fila.
  - *Dado* entregado $1.420.000, cobrado $385.000 y por cobrar $935.000, *entonces* Dinero total es $2.740.000 y el medidor marca 52 %.
  - *Dado* un abono cancelado de $50.000, *entonces* no aparece en Todos ni en ningún total; sí en Cancelados.
- **RQ-DEP-10 [F1]** Puedo cobrar un abono desde la ficha, Hoy y Dinero (BR-PAY-05).
- **RQ-DEP-02 [F1]** Armo un Abibono vinculando abonos `collected` y asignaciones de minibooks; efectivo/transferencia se autocalculan y son editables; el total no.
- **RQ-DEP-03 [F1]** Esperado vs. entregado y diferencia siempre visibles; nota obligatoria si ≠ 0.
  - *Dado* abonos por 100.000 y entrega 95.000, *entonces* diferencia −5.000 y no se confirma sin nota.
- **RQ-DEP-04 [F1]** Sin recibo no se confirma; con recibo, los abonos pasan a `delivered`. Una foto por defecto, "Añadir otra" disponible.
- **RQ-DEP-05 [F1]** Un Abibono sin abonos vinculados (donación) es válido con nota.
- **RQ-DEP-06 [F1]** Un abono no puede estar en dos Abibonos; título y fecha son automáticos y editables.
- **RQ-DEP-08 [F1]** Entrego al líder: el botón "Entregar al líder" de Dinero (o "Entregar" en Hoy, si se conserva) abre Nuevo Abibono precargado (BR-DEP-13).
  - *Dado* abonos cobrados libres por 30.000 en efectivo y 20.000 por transferencia, *entonces* el asistente abre con ambos seleccionados, efectivo 30.000 y transferencia 20.000, total 50.000 y esperado 50.000.
  - *Cuando* desmarco el de 20.000, *entonces* los montos se recalculan sin recargar.
- **RQ-DEP-07 [F1]** **Reabro** un Abibono confirmado con motivo obligatorio; vuelve a borrador, sus abonos a `collected`, y queda en el historial. Siempre puedo editar la nota y añadir fotos.

## Minibooks
- **RQ-MBK-01 [F1]** Registro ventas (título, cantidad, monto ≥ 0, método, fecha, nota) sin cliente; descuentan stock; sin stock se bloquea con atajo.
- **RQ-MBK-02 [F1]** No afectan libros vendidos, compra, venta al público, diferencia, por cobrar ni saldos.
- **RQ-MBK-03 [F1]** Asigno parte del dinero de una entrada a un Abibono; solo lo asignado suma a "Total abonado".
- **RQ-MBK-04 [F1]** Entrego un minibook con origen `client_credit`: reduce saldo a favor (monto ≤ saldo a favor), no es ingreso, no va a Abibono, descuenta stock.
- **RQ-MBK-05 [F1]** Totalizadores propios: vendidos, ingresos, costo, ganancia neta, entregado, stock.

## Calendario
- **RQ-CAL-01 [F1]** Tres tipos: abono programado, visita, capacitación; filtro por tipo; la semana empieza el domingo.
- **RQ-CAL-02 [F1]** Visitas con cliente opcional/etiqueta, hora opcional, estado; convertir visita en cliente.
- **RQ-CAL-03 [F1]** Capacitaciones con fecha y hora, lugar, notas.
- **RQ-CAL-04 [F1]** Recordatorios (inicio del día 07:00, 1 día, 1 semana, personalizado), sin valor por defecto, dentro de la app y descartables.
- **RQ-CAL-05 [F1]** **Hoy** muestra, en este orden: una línea de **calendario del día** con conteos por tipo (cobros, visitas, capacitaciones), la sección **Por cobrar** (vencidos y de hoy, máximo 5 y "Ver todos"), el número de **libros en físico**, y la barra de meta (BR-CAL-07/09). Su lugar para la tarjeta "Por entregar" está pendiente (OQ-40).
  - *Entonces* **no** hay semana ni agenda aparte ni subtítulos; cada fila tiene máximo 2 líneas.
  - *Dado* 2 abonos vencidos y 1 de hoy, *entonces* se ven 3 filas con el nombre del cliente, los vencidos arriba; *dado* más de 5, *entonces* se ven 5 y "Ver todos".
  - *Cuando* toco "Cobrar" en una fila, *entonces* se abre un formulario con el monto acordado, la fecha de hoy y método transferencia; al confirmar queda cobrado (BR-PAY-05).
- **RQ-CAL-06 [F2]** Push de recordatorios.
- **RQ-CAL-07 [F1]** La tarjeta **"Por entregar"** (BR-CAL-08) existe en **Dinero**; su permanencia en Hoy está pendiente (OQ-40).
  - *Dado* abonos cobrados no entregados por 30.000 en efectivo y 20.000 por transferencia, *entonces* la cifra principal es **50.000** y el desglose muestra Efectivo 30.000 · Transferencia 20.000.
  - *Dado* 10.000 de esos abonos en un Abibono **borrador**, *entonces* siguen contando; *dado* que el Abibono se **confirma**, *entonces* dejan de contar.
  - *Dado* dinero de minibooks o abonos `canceled`, *entonces* **no** cuentan.
  - *Cuando* toco el ojo, *entonces* los montos se ocultan y la preferencia persiste en el dispositivo.
  - *Cuando* toco el botón **"Entregar"**, *entonces* abre Nuevo Abibono con los abonos cobrados preseleccionados y efectivo/transferencia autocalculados; no se crea borrador hasta guardar.
  - *Cuando* toco el resto de la tarjeta, *entonces* abre Dinero.
  - *Entonces* la tarjeta usa el color de acento y es el elemento más destacado de Hoy.
  - *Dado* total 0, *entonces* muestra "Nada por entregar" y el botón "Entregar" no aparece.

## Totalizadores, metas y cuadre
- **RQ-TOT-01 [F1]** "Hacer inventario" con un selector **Culturales | Religiosos | Todos** (abre en Culturales) y una tabla por título **Vendidos · En inventario · Total** con los totales al pie (rondas 39, 42 y 45).
  - *Dado* 10 recibidos, 2 devueltos al líder, 6 vendidos y 2 en físico, *entonces* la fila dice 6 · 2 · **8**.
  - *Dado* 10 recibidos, 6 vendidos, 3 en físico y 1 con novedad, *entonces* la fila dice 6 · **4** · 10, con marca en En inventario («1 de estos tiene novedad»).
  - *Entonces* solo salen los títulos con Total > 0, del más vendido al menos vendido.
- **RQ-TOT-02 [F1]** **Precio colportor** y **Precio público**, ocultos al entrar, con un ojito para los dos; sin minibooks.
- **RQ-TOT-03 [F1]** Barra de meta (sin cifras) = Σ precio colportor de culturales vendidos ÷ meta. **Ubicación sin decidir (DT-02); no va en Hacer inventario por ahora.**
  - *Dado* 1.000.000 de compra cultural y meta 4.000.000, *entonces* barra al 25 %.
- **RQ-TOT-04 [F1]** Cada tarjeta es una pieza registrada (agregar/quitar con una línea).
- **RQ-TOT-05 [F1]** El perdido cuenta como vendido, una venta con descuento a precio colportor (BR-GOAL-07).
  - *Dado* 6 vendidos y 1 perdido, todos con precio público 100.000 y colportor 80.000, *entonces* la fila dice **7** vendidos con marca («1 de estos vendidos está perdido»), Precio colportor = 560.000 y Precio público = 700.000.
- **RQ-TOT-06 [F1]** **Copiar resumen** deja en el portapapeles el texto de BR-GOAL-05 del alcance elegido: por título, vendidos y en inventario; con Precio colportor y Precio público aunque estén ocultos. (PDF y CSV: mejora futura.)

## Fotos, conexión y calidad
- **RQ-PHO-01 [F1]** Compresión obligatoria (WebP ≤1280 px ~150 KB) + miniatura; bucket privado con URLs firmadas.
- **RQ-PHO-02 [F1]** Alerta de uso al admin al 70 %.
- **RQ-OFF-00 [F1]** **Lectura sin conexión:** sin internet la app abre y permite consultar lo último sincronizado; para registrar exige conexión con mensaje claro.
- **RQ-QLT-01 [F1]** Mobile-first y legible en escritorio (menú lateral, tablas), estilo visual **Notion**, barra de vista idéntica en todos los módulos, íconos propios por sección (barra inferior en móvil con ícono y nombre, ronda 19).
- **RQ-QLT-02 [F1]** PWA instalable; despliegue en us-east-1 (Supabase) e iad1 (Vercel), elegidas midiendo la latencia (ADR-0002).
- **RQ-QLT-03 [F1]** Tooltips en: estados de abono, fecha acordada vs. real, diferencia, esperado vs. entregado, con novedad, saldo a favor, prospecto, Abibono ("Entrega al líder"), título vs. ejemplar.
- **RQ-QLT-04 [F1]** Backups cada 2 días al inicio, luego semanales, con guía de restauración probada; ping anti-pausa cada 3 días.
- **RQ-QLT-06 [F1]** Principios visuales (ADR-0032): **una sola acción principal global** ("Nuevo cliente", sin repetirse), más de 5 opciones agrupadas, sidebar estilo Notion, color solo en acento/rojo semántico/microíconos de tipo de evento, sin elementos de la lista negra anti-IA, filas de máximo 2 líneas, tooltips solo con ⓘ.
- **RQ-QLT-05 [F1]** COP enteros `$1.250.000`, zona America/Bogota, español, `dd/mm/aaaa`, tema claro/oscuro automático.
- **RQ-OFF-01 [F2]** Offline de escritura: base local, cola idempotente, cola de fotos, indicadores, número de ejemplar provisional.
- **RQ-LDR-01 [F3]** Vista de líder y transferencia de libros con aceptación del colportor.
