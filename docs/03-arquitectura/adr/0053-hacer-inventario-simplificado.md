# ADR-0053: Hacer inventario simplificado: tres columnas, precio colportor y precio público, y el perdido cuenta como vendido

**Estado:** Aceptado (2026-11-27, ronda 39) · **Ajustado:** 2026-11-29, ronda 42 (nombres, el perdido en Vendidos, el con novedad en En inventario, Precio público) · **Reemplaza:** ADR-0015 en los totalizadores y en las vistas, y ADR-0028 en «Perdidos asumidos» y «A responder al líder» · **Cambia:** BR-COPY-11, BR-COPY-14, BR-COPY-16, BR-GOAL-02..05, BR-GOAL-07 · **Diseño:** propuestas de escritorio en el lienzo (prompts de las rondas 39 y 42 en `04-diseno/PROMPT-CLAUDE-DESIGN.md`); programado según la propuesta 19, escritorio y celular (ronda 45, 2026-12-20)

## Contexto
Las reglas pedían una tabla por título con 8 columnas (Recibidos, Vendidos, En físico, Con novedad, Perdidos, Devueltos al líder, Compra, Venta al público), 9 totalizadores, las líneas «Perdidos asumidos» y «A responder al líder», dos vistas de la tabla (Inventario / TODOS) y además un selector Todos | Culturales | Religiosos para los totalizadores. Antes de diseñar el módulo, una sesión de preguntas con el dueño mostró que casi nada de eso le sirve en el cuadre con el líder.

El dueño, con la captura de su tabla de Notion (`04-diseno/referencias/ref-5-notion-hacer-inventario.png`: Vendidos · En inventario · Total, con la suma al pie): **"no me interesa saber los perdidos, devueltos, con novedad… Lo que me interesa en la tabla por título es Recibidos, vendidos y en físico"**. Al ver la primera propuesta (ronda 42) volvió a los nombres de su Notion: **"dejemos en inventario"**, **"prefiero que diga total en vez de recibidos"**. Sobre las pérdidas: **"cuando un libro se declara perdido, se suma como si fuera una venta, pero con el descuento de la ganancia. Es decir, si el precio colportor es de 80 y el precio público es de 100, entonces se toma como una venta con 20 de descuento"**.

## Decisión
1. **Un solo selector** para toda la pantalla: **Culturales | Religiosos | Todos**, abre en **Culturales**. Cambia la tabla, las cifras de dinero, el aviso y el mensaje copiado. En «Todos», una **sola lista mezclada** con un único total. Sin minibooks (llegan con su módulo).
2. **Tabla por título:** portada + título · **Vendidos · En inventario · Total**, y una **fila de total** al pie con la suma de cada columna.
   - `Vendidos` = ejemplares `sold` + `lost`.
   - `En inventario` = `in_stock` + `flagged`. Solo en esta pantalla se llama así; en el resto de la app es «En físico».
   - `Total` = Vendidos + En inventario: lo recibido que no se eliminó ni se devolvió al líder. Los devueltos se restan (10 recibidos y 2 devueltos → 8). Cada fila cuadra.
   - Solo salen los títulos con `Total > 0`, del más vendido al menos vendido; a igual venta, por nombre.
   - Tocar una fila abre los Ejemplares de ese título.
3. **Marcas en la celda:** si el título tiene perdidos, el número de **Vendidos** lleva una marca pequeña que, al pasar el cursor (en el celular, al tocarla), dice «1 de estos vendidos está perdido». Si tiene ejemplares con novedad, la marca va en **En inventario**: «1 de estos tiene novedad». Así se resolvió RV-08: en la ronda 39 el perdido no sumaba en Vendidos y la fila no cuadraba.
4. **Dos cifras de dinero**, ocultas cada vez que se entra («$ •••••») y con **un solo ojito** para las dos:
   - **Precio colportor** = Σ `colportor_price_snapshot` de los ejemplares `sold` **y** `lost` (lo que se le paga al líder).
   - **Precio público** = Σ `public_price_snapshot` de los ejemplares `sold` **y** `lost`: el precio real del libro, sin aumentos ni descuentos. No es la venta: un perdido se «vende» en su precio colportor, con un descuento igual a la ganancia, y esa venta no se muestra aquí.
   Ejemplo: 6 vendidos y 1 perdido, todos con $100.000 público y $80.000 colportor → Vendidos 7 (con marca), Precio colportor $560.000, Precio público $700.000.
5. **Aviso de novedad** arriba, solo si hay ejemplares `flagged` del alcance elegido: «2 libros con novedad», con **Ver**. Nunca bloquea.
6. **Copiar resumen** (acción principal): texto para WhatsApp con saludo y fecha, una línea por título **solo con vendidos y en inventario** (al líder no le interesa el total), la línea de total, Precio colportor y Precio público (siempre, aunque estén ocultos en la pantalla) y, si hay, una línea final con las novedades. Formato en BR-GOAL-05.
7. **Se quitan** de Hacer inventario: las columnas Con novedad, Perdidos, Devueltos y el dinero por título; los totalizadores Libros vendidos, Abonado al líder, Por cobrar, Diferencia, Ejemplares en físico, Total clientes y Total de venta; las líneas «Perdidos asumidos» y «A responder al líder» (`lost_assumed_value`, `owed_to_leader`).
8. **Se conserva:** cada cifra es una pieza registrada (añadir o quitar una cuesta una línea, BR-GOAL-02); el módulo sigue en el grupo «Dinero» de la barra lateral; la barra de meta sigue sin ubicar (DT-02, «todavía no la pondremos»).

## Alternativas descartadas
- **Dos controles (vistas de la tabla y selector de totalizadores):** permitían ver la tabla en un alcance y las cifras en otro.
- **Ronda 39, «Vendidos · En físico · Recibidos», con el perdido fuera de Vendidos y un aviso en la fila:** la fila no cuadraba a simple vista. El dueño prefirió los nombres de su Notion y que el perdido sume en Vendidos con una marca.
- **«Compra» y «Venta» (ronda 39, con Venta = público de vendidos + colportor de perdidos):** el dueño quiere ver el precio colportor y el precio público tal cual; la venta real es otra cosa.
- **Dos bloques (culturales y religiosos) con subtotales en «Todos»:** el dueño prefirió una sola lista.
- **«A responder al líder» aparte de «Mi compra»** (ADR-0028): el dueño lo ve como una sola cuenta, porque el perdido se paga igual.

## Consecuencias
- La identidad `Total = Vendidos + En inventario = sold + lost + in_stock + flagged` se prueba en el dominio.
- En Ejemplares, el ejemplar perdido sigue diciendo **Perdido** y el con novedad sigue siendo **Con novedad**; solo las cuentas de Hacer inventario los agrupan así.
- Los ejemplares devueltos al líder no cuentan en ninguna cifra de Hacer inventario.
- Ningún texto menciona que el líder pueda asumir una pérdida (BR-COPY-11).

## Referencias
BR-COPY-11/14/16, BR-GOAL-02..07 · FLOWS F-22 · RQ-TOT-01..06 · DECISION-LOG rondas 39 y 42 · RV-08 · ADR-0015, ADR-0028, ADR-0033
