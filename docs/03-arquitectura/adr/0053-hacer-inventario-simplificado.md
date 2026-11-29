# ADR-0053: Hacer inventario simplificado: tres columnas, Compra y Venta, y el perdido se cobra como vendido

**Estado:** Aceptado (2026-11-27, ronda 39) · **Reemplaza:** ADR-0015 en los totalizadores y en las vistas, y ADR-0028 en «Perdidos asumidos» y «A responder al líder» · **Cambia:** BR-COPY-11, BR-COPY-14, BR-COPY-16, BR-GOAL-02..05, BR-GOAL-07 · **Diseño:** pendiente (prompt de la ronda 39 en `04-diseno/PROMPT-CLAUDE-DESIGN.md`)

## Contexto
Las reglas pedían una tabla por título con 8 columnas (Recibidos, Vendidos, En físico, Con novedad, Perdidos, Devueltos al líder, Compra, Venta al público), 9 totalizadores, las líneas «Perdidos asumidos» y «A responder al líder», dos vistas de la tabla (Inventario / TODOS) y además un selector Todos | Culturales | Religiosos para los totalizadores. Antes de diseñar el módulo, una sesión de preguntas con el dueño mostró que casi nada de eso le sirve en el cuadre con el líder.

El dueño, con la captura de su tabla de Notion (`04-diseno/referencias/ref-5-notion-hacer-inventario.png`: Vendidos · En inventario · Total, con la suma al pie): **"no me interesa saber los perdidos, devueltos, con novedad… Lo que me interesa en la tabla por título es Recibidos, vendidos y en físico. Además los totalizadores (a) compra y (b) venta al público"**. Sobre las pérdidas: **"igual nos cobran el precio colportor, solo que pues no tenemos ganancia del libro. Es como si lo hubiéramos vendido a precio colportor"**.

## Decisión
1. **Un solo selector** para toda la pantalla: **Culturales | Religiosos | Todos**, abre en **Culturales**. Cambia la tabla, las tarjetas y el mensaje copiado. En «Todos», una **sola lista mezclada** con un único total. Sin minibooks (llegan con su módulo).
2. **Tabla por título:** portada + título · **Vendidos · En físico · Recibidos**, y una **fila de total** al pie con la suma de cada columna.
   - `Vendidos` = ejemplares `sold`. `En físico` = `in_stock`.
   - `Recibidos` = ejemplares no eliminados y no devueltos al líder = `sold + in_stock + flagged + lost`. Los devueltos al líder se restan (10 recibidos y 2 devueltos → 8).
   - Solo salen los títulos con `Recibidos > 0`, del más vendido al menos vendido; a igual venta, por nombre.
   - Tocar una fila abre los Ejemplares de ese título.
3. **El perdido no aparece como vendido (opción B, provisional):** un ejemplar `lost` cuenta en Recibidos pero **no** en Vendidos; la fila no cuadra a simple vista y lleva un **aviso** («1 perdido»). Igual con `flagged`: cuenta en Recibidos y la fila lleva aviso («1 con novedad»). **El dueño no está muy convencido**: quizá el perdido sí deba sumarse en Vendidos, con un aviso en la fila (RV-08).
4. **Dos tarjetas de dinero**, ocultas cada vez que se entra («$ •••••») y con **un solo ojito** para las dos:
   - **Compra** = Σ `colportor_price_snapshot` de los ejemplares `sold` **y** `lost`.
   - **Venta** = Σ `public_price_snapshot` de los `sold` + Σ `colportor_price_snapshot` de los `lost` (el perdido se cobra como vendido a precio colportor: sin ganancia).
   Ejemplo: 6 vendidos a $60.000 público / $40.000 colportor y 1 perdido → Compra $280.000, Venta $400.000.
5. **Aviso de novedad** arriba, solo si hay ejemplares `flagged` del alcance elegido: «2 libros con novedad», con **Ver**. Nunca bloquea.
6. **Copiar resumen** (acción principal): texto para WhatsApp con saludo y fecha, una línea por título, la línea de total, Compra y Venta (siempre, aunque estén ocultas en la pantalla) y, si hay, una línea final con las novedades. Formato en BR-GOAL-05.
7. **Se quitan** de Hacer inventario: las columnas Con novedad, Perdidos, Devueltos, Compra y Venta por título; los totalizadores Libros vendidos, Abonado al líder, Por cobrar, Diferencia, Ejemplares en físico, Total clientes y Total de venta; las líneas «Perdidos asumidos» y «A responder al líder» (`lost_assumed_value`, `owed_to_leader`).
8. **Se conserva:** cada tarjeta es una pieza registrada (añadir o quitar una cuesta una línea, BR-GOAL-02); el módulo sigue en el grupo «Dinero» de la barra lateral; la barra de meta sigue sin ubicar (DT-02, «todavía no la pondremos»).

## Alternativas descartadas
- **Dos controles (vistas de la tabla y selector de totalizadores):** permitían ver la tabla en un alcance y las cifras en otro.
- **Columna «Total» = Vendidos + En físico (como en Notion):** siempre cuadra y esconde el libro con novedad; el dueño prefirió «Recibidos», que cuenta lo que entregó el líder.
- **Dos bloques (culturales y religiosos) con subtotales en «Todos»:** el dueño prefirió una sola lista.
- **«A responder al líder» aparte de «Mi compra»** (ADR-0028): el dueño lo ve como una sola cuenta, porque el perdido se paga igual.

## Consecuencias
- La identidad `Recibidos = Vendidos + En físico + Con novedad + Perdidos` sigue siendo cierta en el dominio (y se prueba), pero en la pantalla solo se ven tres columnas y los avisos explican la diferencia.
- En Ejemplares, el ejemplar perdido sigue diciendo **Perdido**; solo las cuentas de Hacer inventario lo tratan como vendido a precio colportor.
- Los ejemplares devueltos al líder no cuentan en ninguna cifra de Hacer inventario.
- Ningún texto menciona que el líder pueda asumir una pérdida (BR-COPY-11).

## Referencias
BR-COPY-11/14/16, BR-GOAL-02..07 · FLOWS F-22 · RQ-TOT-01..06 · DECISION-LOG ronda 39 · ADR-0015, ADR-0028, ADR-0033
