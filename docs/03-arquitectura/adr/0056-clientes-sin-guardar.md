# ADR-0056: Clientes sin guardar: lo que se escribe en Nuevo cliente nunca se pierde

**Estado:** Aceptado en reglas (2026-12-08, ronda 44); falta el diseño (FC-21) y programarlo · **Cambia:** ADR-0051 (lo que vive solo en el teléfono y «al salir no queda nada») y BR-CUS-14

## Contexto
Desde ADR-0051, todo lo que se escribe en «Nuevo cliente» vive solo en la memoria de la pantalla hasta pulsar «Guardar cliente». Quejas repetidas del campo:
1. Cerraban la app mientras creaban el cliente y, al abrirla, se había borrado.
2. Tocaban «atrás» sin querer y perdían todo.
3. «Guardar cliente» no respondía y, al salir y volver a entrar para reintentar, el cliente se había perdido (la causa, la entrada vencida, se arregló aparte: DECISION-LOG ronda 44 (1)).

Revisado en el código (2026-12-08):
- La flecha de la pantalla y el menú preguntan «¿Salir sin guardar?», pero el **«atrás» de Android** (botón o gesto) sale sin preguntar.
- **Cerrar la app** no pregunta: la app instalada no muestra el aviso del navegador al salir.
- **Al abrir la cámara** para una foto, Android puede cerrar la app por detrás en teléfonos con poca memoria; al volver se recarga en blanco.

Preguntar al salir no cubre los dos últimos casos: no hay a quién preguntarle. Las apps conocidas (Gmail, WhatsApp, Notion) guardan solas y preguntan solo al descartar; Instagram pregunta «¿Guardar borrador o descartar?». Se le presentó al dueño y eligió guardar solo.

## Decisión
1. **Se guarda solo.** Todo lo de «Nuevo cliente» (datos, emoji, ubicación, libros con su precio y su fecha, cuota inicial, abonos a mano, fotos y facturas) se guarda a cada cambio como un **cliente sin guardar**. Salir por donde sea (flecha, «atrás» de Android, menú, cerrar la app, que Android la cierre) **no pregunta** y nada se pierde. **"acepto que se guarde"**.
2. **En el teléfono y en la nube.** Se guarda en el teléfono al instante y sube a la nube cuando hay señal, así se ve en todos los equipos. Las fotos también suben. Si dos equipos lo cambian a la vez, vale lo último que se escribió. **"En la nube"**, **"Teléfono + nube"**.
3. **No cuenta en nada.** Un cliente sin guardar **no es cliente** (sigue ADR-0051: solo existe al pulsar «Guardar cliente»). No suma en el total de clientes; sus libros siguen **En físico** (otro cliente puede llevárselos y, al guardar, se avisa que ese libro ya no está en físico); su cuota inicial y sus abonos no aparecen en Dinero ni en un Abibono. **"no debería contar nada en la app"**.
4. **Se ve arriba en Clientes**, marcado como borrador (un ícono o rayas; lo define el diseño), con «Continuar», en la vista Todos (no es deudor ni saldado) y al buscar su nombre. No suma en el total. **"en la lista de clientes debería aparecer arriba con un ícono o con rayitas para saber que es un borrador no guardado"**.
5. **Pueden ser varios, pero la app empuja a terminar.** Al tocar «Nuevo cliente» con un cliente sin guardar, pregunta «Tienes a María sin guardar»: el botón principal es **«Continuar con María»** y hay una forma discreta, **«Crear otro cliente»**, que pregunta otra vez antes de dejarla. Si confirma, María **sigue sin guardar** en la lista y se abre un cliente nuevo en blanco. **"lo que no me gusta es que obligue a guardarlo … que no sea evidente que puedo agregar un nuevo cliente"**; **"María queda guardada aparte"**.
6. **Descartar es a propósito.** Solo se borra con «Descartar», con confirmación; borra sus datos y sus fotos del teléfono y de la nube. No se borra solo ni caduca.
7. **«Guardar cliente» no cambia:** guarda cliente, libros, cuota y abonos en una sola transacción y el cliente sin guardar desaparece. Las fotos que ya subieron con el borrador pasan al cliente sin volver a subirse.
8. **Al cerrar sesión** se borra la copia del teléfono (por si el celular es compartido); la de la nube sigue y vuelve al entrar.

## Alternativas descartadas
- **Solo preguntar al salir (incluido el «atrás» de Android).** No cubre cerrar la app ni que Android la cierre al abrir la cámara.
- **Preguntar en cada salida «¿Guardar borrador, Descartar o Seguir editando?»** (como Instagram). Un toque más cada vez, sin cubrir más casos.
- **Solo en el teléfono.** Más simple y sin señal funciona igual, pero no se ve en el otro equipo. El dueño prefirió la nube.
- **Que cuente como cliente** (en el total, con sus libros y su cuota). Si se descarta, habría que devolver libros y dinero, y las cuentas se descuadrarían mientras tanto.
- **Uno solo, obligando a terminarlo o descartarlo.** El dueño no quiere obligar.

## Consecuencias
- Falta el **diseño** (FC-21): la fila «sin guardar» en Clientes (celular y escritorio), la pregunta al tocar «Nuevo cliente» y la segunda confirmación, y cómo se ve que se está guardando solo. Se programa después de diseñarlo.
- La cuota inicial que el colportor ya recibió no aparece en Dinero hasta guardar el cliente; la fila «sin guardar» en Clientes es lo que lo recuerda.
- Un mismo libro puede estar en dos clientes sin guardar; el primero que se guarda se lo lleva.
- Necesita una tabla nueva con RLS (`customer_draft`: dueño, datos, última edición), una carpeta de fotos de borradores en Storage y una cola en el teléfono que sube los cambios al volver la señal, sobre la misma idea de la bandeja de fotos (ADR-0054).
- Hay que atrapar el «atrás» de Android en Nuevo cliente para que salga guardando y no en blanco.

## Referencias
ADR-0051, ADR-0054, BR-CUS-14, BR-CUS-18 · DECISION-LOG ronda 44
