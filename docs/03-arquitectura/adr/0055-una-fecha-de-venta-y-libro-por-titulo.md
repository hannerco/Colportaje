# ADR-0055: Una sola fecha de venta al crear el cliente y elegir el libro, no el ejemplar

**Estado:** Aceptado (2026-12-08, ronda 43) · **Reemplaza:** ADR-0044 (elegir cada ejemplar) · **Cambia:** ADR-0049 (la venta ya no tiene que ser posterior al recibido), BR-COPY-04/06, BR-CUS-14/17, BR-PAY-03

## Contexto
Tres molestias del dueño al crear clientes:
1. **Tres fechas sueltas.** La ficha nueva pedía la fecha de venta de cada libro (dentro de «Agregar libro»), la fecha de la cuota inicial y la de la factura (el día en que se tomaba la foto). En la práctica son la misma: la cuota inicial es el dinero que el cliente da al comprar y la factura se escribe en ese momento. Registrando el 08/12 una venta del 03/12, la factura quedaba con 08/12.
2. **No se podía corregir un libro ya agregado.** El precio solo se cambiaba dentro de «Agregar libro»; una vez cerrado, había que quitar el libro y volver a ponerlo. Además, tocar el libro abría el ejemplar en Inventario, que aún decía «En físico» porque el cliente no se había guardado.
3. **No dejaba vender antes del recibido.** Si el colportor recibió el #12 el 01/12, se lo vendió a Pedro, recibió el #15 el 08/12 y ese día recordó que Juan le compró el 03/12, el único ejemplar que quedaba era el #15 y la app rechazaba la venta. Elegir el ejemplar también confundía: había que escoger entre el #12 y el #15 sin que eso significara nada en la vida real.

El dueño confirmó (2026-12-08) que el número del ejemplar no está en el libro físico: para la app los ejemplares de un título son iguales.

## Decisión
1. **Una sola «Fecha de venta» en la ficha nueva** (chip «Hoy ▾», nunca futura), en el encabezado de la sección Libros. **Solo existe mientras se crea el cliente:** al guardar desaparece y cada libro muestra su propia fecha, como antes (si Juan compra el 15/11 y vuelve el 10/01, cada libro dice su día; una fecha que encerrara a todos dejaría de ser cierta). De ella salen la fecha de venta de todos los libros, la de la cuota inicial y la de la factura; también «Cliente desde». Nada más pide fecha al crear el cliente. **En la base no se une nada:** cada libro, la cuota y la factura conservan su propia fecha, porque un cliente que vuelve a comprar tiene otra venta con otra fecha. Después de guardar, cada fecha se corrige por separado (como hoy).
2. **Cliente guardado que vuelve a comprar:** «Agregar libro» lleva un chip de fecha **para todo el grupo** que se agrega en esa vez, igual que el recibido por lote (BR-COPY-02). Lo que el cliente da al comprar y la factura de esa compra se registran **por separado**, como hasta ahora («Registrar abono» y «Foto de la factura»).
3. **Cuota inicial = solo lo que el cliente da al comprar.** Lo que promete pagar después, aunque sea el mismo día, es un abono programado. La ficha lo aclara con una línea corta y un ⓘ.
4. **Corregir un libro ya agregado** en la ficha nueva: el precio acordado se cambia en la misma lista, con el mismo campo de «Agregar libro». Tocar el libro no abre Inventario mientras se crea el cliente.
5. **Se elige el libro, no el ejemplar.** «Agregar libro» muestra un renglón por título («2 en físico»); el «+» toma el ejemplar de recibido más antiguo (a igual fecha, el de menor número) y, si se toca otra vez, el siguiente. Busca por título.
6. **Vender antes del recibido se permite con aviso** («Lo recibiste el 08/12, después de la venta»). Lo mismo al cambiar el recibido a una fecha posterior a la venta. Sale de la base de datos la regla que lo rechazaba (`received_at <= sold_at` en el *trigger* de `copy`) y el error `SOLD_BEFORE_RECEIVED`.
7. **Por cobrar** muestra «Hoy» en vez de la fecha cuando el abono es de hoy.

## Alternativas descartadas
- **Unir las tres fechas en un solo campo de la base** (p. ej. una «venta» con fecha). Rompe la recompra: un cliente con dos compras tiene dos fechas. Ya se descartó una entidad Venta (DECISION-LOG Q5).
- **Solo quitar la restricción y seguir eligiendo el ejemplar.** Arregla el bloqueo pero deja la confusión de escoger entre números que no significan nada.
- **Solo tomar el más antiguo sin quitar la restricción.** No arregla el caso del ejemplo: a veces el único que queda es el más nuevo.
- **Agrupar los libros por fecha de venta en la ficha guardada** (un encabezado por día, con sus libros debajo). Se propuso para que la ficha se viera igual antes y después de guardar; el dueño prefirió que cada libro muestre su fecha.
- **Entrar al libro para corregirlo (opción 2 del dueño).** Saca a la persona de una ficha que aún no está guardada y la lleva a una página que muestra datos que todavía no son ciertos. Las apps de venta (carrito, factura) corrigen cada renglón ahí mismo.

## Consecuencias
- Si el precio del título cambió entre dos entregas, el cliente queda con el precio congelado del ejemplar más antiguo; se puede cambiar en la misma lista.
- El historial de un ejemplar puede mostrar «Vendido 03/12» antes de «Recibido 08/12». Hacer inventario no se afecta porque cuadra con el estado actual de cada libro, sin cortes por fecha.
- Hace falta una migración que quite la comparación con `sold_at` del *trigger* de fechas de `copy`, y ajustar HU-CLI-13 (CA-3 y CA-6 pasan a aviso).
- El diseño de la ficha nueva («CrearV5», «CrearV5Movil») y de «Agregar libro» («CrearV5Libro», «CrearV5MovilLibro») cambia: se diseña en el lienzo antes de programar (`04-diseno/PROMPT-CLAUDE-DESIGN.md`, ronda 43).

## Referencias
BR-GEN-16 · BR-COPY-04 · BR-COPY-06 · BR-CUS-14 · BR-CUS-17 · BR-PAY-03 · BR-DEP-11 · ADR-0044 · ADR-0049 · ADR-0051 · DECISION-LOG ronda 43
