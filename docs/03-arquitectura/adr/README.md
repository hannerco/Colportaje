# Registro de decisiones de arquitectura (ADR)

Un ADR por decisión relevante. Formato: contexto → decisión → alternativas descartadas → consecuencias → referencias. Estado: **Aceptado** (decidido con el dueño), **Propuesto** (recomendado, sin discutir), **Reemplazado por ADR-NNNN**.

**Regla:** no se editan ADRs aceptados para cambiar de opinión; se crea uno nuevo que lo reemplaza y se actualiza el estado del anterior. Toda decisión nueva significativa requiere ADR. Fuente de las respuestas del dueño: `00-contexto/DECISION-LOG.md`.

## Índice
| ADR | Tema | Estado |
|---|---|---|
| 0001 | Multiusuario, roles e invitación | Aceptado |
| 0002 | Stack, plataformas y región (us-east-1, medida) | Aceptado (revisado) |
| 0003 | Offline por fases (+ lectura sin conexión en F1) | Aceptado (revisado) |
| 0004 | Idioma, formato y glosario | Aceptado |
| 0005 | Cliente como agregado y valores derivados | Aceptado |
| 0006 | Prospectos derivados | Aceptado |
| 0007 | Títulos con categoría y catálogo de admin | Aceptado |
| 0008 | Ejemplares: número, snapshots, novedad | Aceptado |
| 0009 | Abonos: una tabla, prórrogas, parciales, cancelación y alerta | Aceptado (revisado) |
| 0010 | Cuadre del Abibono | Aceptado |
| 0011 | Minibooks | Aceptado |
| 0012 | Calendario con tres tipos de evento | Aceptado |
| 0013 | Política de fotos | Aceptado |
| 0014 | Búsqueda y dirección | Aceptado |
| 0015 | Totalizadores en Hacer inventario | Reemplazado en parte por ADR-0053 |
| 0016 | Meta de bonificación | Aceptado |
| 0017 | Favoritos y agregar a inventario (antigüedad cancelada, ronda 21) | Reemplazado en parte por ADR-0043 |
| 0018 | Navegación base | Aceptado (base; el diseño decide) |
| 0019 | Arquitectura en capas y pruebas | Aceptado |
| 0020 | Copias de seguridad | Aceptado |
| 0021 | Rendimiento percibido | Aceptado |
| 0022 | Borrado lógico, archivado y bloqueos de dinero entregado | Aceptado (revisado) |
| 0023 | Numeración de ejemplares | Propuesto |
| 0024 | Campañas diferidas | Aceptado |
| 0025 | Devoluciones, saldo a favor y sin reembolsos | Aceptado (revisado) |
| 0026 | Elección de ejemplares uno por uno | Aceptado (ampliado por ADR-0044) |
| 0027 | Invitaciones y restablecimiento por enlace desde el panel de admin | Aceptado |
| 0028 | Pérdidas, "A responder al líder" y devolución al líder | Reemplazado en parte por ADR-0043 y ADR-0053 |
| 0029 | Estilo Notion, barra de vista única y navegación por íconos | Aceptado (stack de UI reemplazado por ADR-0050) |
| 0030 | Formato regional y preferencias de usuario | Aceptado |
| 0031 | Tarjeta "Por entregar" en Hoy | Aceptado (revisado) |
| 0032 | Principios de diseño: minimalismo, color con propósito, anti-IA | Aceptado |
| 0034 | Design system con tokens (tamaño de letra ajustable por una variable) | Aceptado |
| 0035 | "Nuevo cliente" con ficha viva (reemplaza al asistente "+ Vender") | Aceptado |
| 0036 | Ubicación del cliente: coordenadas, selector con pin y mapa interactivo | Aceptado |
| 0037 | Avatar del cliente con emoji opcional | Aceptado |
| 0038 | Guardado, resumen y descarte de la ficha de cliente nueva | Aceptado (facturas reemplazadas por ADR-0042) |
| 0039 | Plan de abonos automático | Reemplazado por ADR-0052 (ronda 38) |
| 0040 | Dinero: vistas, estados con color y deuda sin programar | Reemplazado en parte por ADR-0046 |
| 0033 | Recorte, motivos de cancelación, prórroga y signo del saldo a favor | Aceptado (lo que obligaba —confirmar más de 2 meses, recorte obligatorio— lo reemplaza ADR-0052) |
| 0041 | Alcance del back de Clientes, Inventario y Dinero, y reglas de extensibilidad | Aceptado |
| 0042 | La factura como entidad propia, siempre con foto | Aceptado |
| 0043 | Inventario según el diseño: agregar por lote, sin favoritos, devolver por unidad y deshacer | Aceptado |
| 0044 | "Agregar libro" en la ficha lista cada ejemplar en físico | Reemplazado por ADR-0055 (ronda 43) |
| 0045 | Plan de abonos: días de pago, corregir frente a prorrogar y cliente existente | Reemplazado por ADR-0052 (ronda 38) |
| 0046 | Dinero según la exploración elegida: tarjeta única, Dinero total y cancelados aparte | Aceptado |
| 0047 | Fechas del plan sin separación mínima y sin arrastre | Reemplazado por ADR-0052 (ronda 38) |
| 0048 | Librerías de cálculo puro en el dominio | Aceptado |
| 0049 | Registrar el pasado (empezar a usar la app a mitad de campaña) | Aceptado |
| 0050 | Front con Storybook y la biblioteca de componentes del diseño (CSS Modules + tokens + Radix, Lucide, nombres en inglés) | Aceptado |
| 0051 | El cliente nuevo solo existe al guardarlo | Aceptado (el §3, subir las fotos, lo cambia ADR-0054; lo que vive solo en el teléfono y «al salir no queda nada», ADR-0056) |
| 0052 | Abonos a mano, sin plan automático; nada obliga, todo es aviso | Aceptado (reemplaza ADR-0039 y, en lo que obliga, ADR-0033 y ADR-0045) |
| 0053 | Hacer inventario simplificado: tres columnas, precio colportor y precio público, y el perdido cuenta como vendido | Aceptado (reemplaza en parte ADR-0015 y ADR-0028) |
| 0054 | Bandeja de fotos: ninguna foto se pierde sin que la persona lo decida | Aceptado (cambia ADR-0051 §3) |
| 0055 | Una sola fecha de venta al crear el cliente y elegir el libro, no el ejemplar | Aceptado (reemplaza ADR-0044; cambia ADR-0049) |
| 0056 | Clientes sin guardar: lo que se escribe en Nuevo cliente nunca se pierde | Aceptado en reglas; falta diseño (FC-21) (cambia ADR-0051 y BR-CUS-14) |

## Plantilla
```markdown
# ADR-NNNN: Título
Estado: Aceptado | Propuesto · Fecha: AAAA-MM-DD

## Contexto
## Decisión
## Alternativas descartadas
## Consecuencias
## Referencias
(BR-*, RQ-*, DECISION-LOG Q#, otros ADRs)
```
