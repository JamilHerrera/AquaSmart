# Optimización RA 12.2.1 — cámara de computadora

> Fase 12.2.2 vigente: visor integrado solo 3D; AR.js aislado en laboratorio,
> js-aruco2 2.0.0 experimental. Los apartados 12.2/12.2.1 siguientes son antecedentes.
> Comandos, estructura, licencias, pruebas y limitaciones: [evaluacion controlada](21_aruco_controlled_evaluation.md).

Rama `feat/ar-feasibility`; trabajo previo conservado. El usuario confirmó que la
prueba física básica 12.2 funcionó con laptop/Hiro, con adquisición difícil. Esa
evidencia no valida todavía estas optimizaciones ni su estabilidad física.

## Cambios y parámetros iniciales

- Nuevo marcador **AquaSmart nítido**: diseño binario vectorial original, asimétrico,
  con módulos gruesos y contraste 0/255. SVG y `.patt` se generan juntos mediante
  `frontend/tools/generate_ar_marker.py`, biblioteca estándar. Plantilla 16×16, cuatro
  orientaciones -90°, tres canales BGR idénticos. No se intenta recuperar detalle
  ampliando las muestras de Hiro. Proporción interior/borde 0.5 coherente con ARToolkit.
- Hiro anterior permanece intacto y seleccionable. Solo se carga el patrón elegido,
  no se asignan todavía marcadores a tanques individuales. Mostrar un solo marcador.
- Accesos visibles en visor: **Abrir e imprimir marcadores** y **Descargar marcador
  seleccionado**. `/ar-assets/print.html` incluye ambos, impresión y descarga. SVG
  nítido de 150 mm totales: cuadro negro de 120 mm, margen blanco incluido. Imprimir
  al 100 %, sin recorte ni ajuste de proporciones; papel blanco mate. No es tamaño
  físico calibrado del tanque. La hoja funciona sin servicios externos.
- Confianza permanece **0.6**. No representa probabilidad calibrada ni corrige falta
  de enfoque. Identificador incorrecto o confianza no finita/baja no actualizan pose.
- Se corrigió una omisión del adaptador: ahora exige además el tipo PATTERN_MARKER
  (0 en ARToolkit5 0.3.2). Un evento UNKNOWN/BARCODE no puede renovar la pose aunque
  arrastre un idPatt anterior. Se añadió regresión específica; no se redujo confianza.
- Tres detecciones consecutivas antes de mostrar. Un fallo reinicia la confirmación;
  un intervalo mayor a 250 ms impide acumular coincidencias antiguas.
- Tolerancia de pérdida **180 ms** desde última coincidencia válida; después oculta
  y exige confirmar nuevamente. Se evalúa en cada RAF aunque no haya fotograma nuevo.
  No hay extrapolación; bloqueo del navegador retrasa evaluación hasta el siguiente RAF.
- Además exige una confirmación de tres fotogramas dentro de los últimos **300 ms**:
  aciertos aislados intercalados con fallos no pueden renovar indefinidamente la pose.
  Ese límite se añadió tras un fallo real del ensayo sintético al cambiar de marcador.
  No se aumentó la tolerancia ni se bajó el umbral para ocultar el problema.
- Suavizado exponencial con constante **70 ms**, interpolación de posición y slerp
  de orientación. Primera pose confirmada se coloca directamente; movimientos
  posteriores convergen sin teletransportes. Suavizado implica retraso; no mejora
  por sí mismo la adquisición. A 30 detecciones/s, confirmar añade unos 67 ms después
  del primer acierto; a 15/s, unos 133 ms. Son cálculos, no mediciones físicas.
- Escala **0.6 exclusivamente en RA integrada**, aplicada al grupo del modelo, no a
  la pose del marcador ni al nivel. El modo 3D, diseño del tanque, reglas y datos no cambian.
- Guía de encuadre no interactiva, instrucciones, estados **Buscando / Detectado /
  Perdido** acompañados de texto. No afirma detectar iluminación o desenfoque automáticamente.

El laboratorio independiente sigue usando Hiro y la ruta previa sin estabilización
detallada para conservar la referencia técnica y sus pruebas. La optimización principal
está en el visor integrado de AquaSmart.

## Cámara y diagnóstico opcional

Se consultan getSettings/getCapabilities solo después de permiso y sin nuevas
restricciones de enfoque. Algunos drivers no las proporcionan: se indica No informado.
No se fuerza autofocus si el dispositivo no lo soporta. No se registran deviceId,
groupId, etiquetas de cámara, fotogramas, audio ni datos en archivos/localStorage.

El apartado **Diagnóstico técnico de RA** está cerrado por defecto. Muestra, si está
abierto, resolución solicitada/efectiva/procesada, FPS configurados, enfoque y rangos
permitidos, FPS de render/detección, última confianza, contadores y tiempos locales.
React actualiza métricas una vez por segundo y solo si ese apartado está abierto.
La confianza es la última del patrón seleccionado, no una medida de calidad óptica.
Rechazados cuenta coincidencias de ese patrón bajo el umbral; no todos los contornos
que el motor descartó internamente. No inferir la causa física solo desde ese contador.

Perfiles comparables, seleccionables antes o durante RA:

| Perfil | Captura solicitada | Procesamiento si entrega lo solicitado |
| --- | --- | --- |
| Equilibrado, predeterminado | 640×480 | 640×480 |
| Captura HD, proceso 640 | 1280×720 | 640×360 |
| Captura HD, proceso 960 | 1280×720 | 960×540 |

Las restricciones son ideales, no garantías. No se amplía artificialmente una captura
menor; se mantiene la relación efectiva. Render y video comparten rectángulo/proporción.
960×540 procesa 2.25 veces los píxeles de 640×360, sin implicar una proporción exacta
de tiempo/costo. Cambiar perfil o marcador durante RA detiene y reconstruye la sesión;
cambiarlos en modo 3D solo prepara la elección, sin reiniciar su renderer ni pedir cámara.
Solo se procesan nuevos tiempos de video hasta 30 Hz; render FPS no equivale a detección.

## Procedimiento físico: diez intentos

No hay resultados físicos de esta fase. Mantener misma cámara, navegador, tamaño
impreso, fondo y luz; seleccionar el marcador correcto, evitar reflejos, no acercarlo
por debajo del enfoque mínimo. Cámara despejada y otra app de videollamada cerrada.
Abrir desde Tanques → Visualización 3D, preparar/descargar marcador **antes** de capturar.
Abrir diagnóstico si se desea medir, iniciar RA y esperar cámara/motor listos.

Cada intento: retirar marcador al menos dos segundos, introducirlo con borde completo,
medir adquisición, mantener cinco segundos, cubrir durante 100 ms aproximadamente,
descubrir y observar; después cubrir dos segundos, verificar ocultación y descubrir
para medir recuperación. No grabar video para esta prueba; anotar solo números.

| Intentos | Condición |
| --- | --- |
| 1–4 | Frontal, luz uniforme, quieto; marcador alrededor de un tercio del ancho del video |
| 5–6 | Inclinación moderada (~20°), borde completo |
| 7–8 | Movimiento lateral lento, sin sacar el borde |
| 9 | Mayor distancia, conservando un patrón enfocado y legible |
| 10 | Retorno a condición frontal para comprobar repetibilidad |

Anotar por intento: marcador/perfil; captura efectiva; tiempo hasta detección y
recuperación; interrupciones visibles durante cinco segundos; FPS; último valor de
confianza y observación breve. Separar tiempo de permisos/carga del tiempo de reconocer.
La adquisición del diagnóstico empieza cuando el motor está preparado; recuperación
empieza al declararse perdido, por lo que no sustituye el tiempo desde reaparición
que observa la persona. No mezclar ambas definiciones en una comparación.

Primero realizar diez intentos con AquaSmart/equilibrado. Para una comparación justa,
repetir el mismo bloque de diez con Hiro/equilibrado y después con los dos perfiles HD.
Son diez por configuración: un bloque sirve de aceptación inicial; cuatro bloques
permiten la comparación completa. No repartir diez muestras entre cuatro opciones
y afirmar superioridad concluyente. Alternar orden si se repite para reducir aprendizaje.

### Criterios propuestos de aceptación (no resultados)

- Al menos **9/10 adquisiciones en ≤3 s** bajo las condiciones acordadas.
- Al menos **9/10 recuperaciones en ≤1 s** desde volver a mostrar el marcador.
- Sin desaparición por oclusión breve de ~100 ms; una pérdida sostenida debe ocultar
  dentro de **300 ms observados** (180 ms configurados más margen de planificación).
- En movimiento lento, seguimiento sin saltos bruscos ni retraso percibido mayor
  a aproximadamente 250 ms; describirlo como apreciación, no medida instrumental.
- Detección observada ≥15 FPS en el perfil elegido, sin bloqueo sostenido del visor.
- Diez exposiciones separadas de fondo vacío/marcador distinto: **0 activaciones**;
  esto no demuestra tasa universal de falsos positivos.
- Tres cambios de perfil y tres salidas/reentradas sin capturas anteriores activas;
  indicador apagado al cerrar o volver a 3D. No se reactiva solo al volver a la pestaña.

Si no se cumplen, conservar 3D, registrar condiciones y ajustar una variable por vez.
No bajar confianza indiscriminadamente ni ampliar retención para simular seguimiento.

## Verificación técnica y límites

Las 398 pruebas anteriores se conservan. Regresiones nuevas cubren confirmación,
pérdida acotada sin fotogramas nuevos, reacquisición, convergencia sin overshoot,
metadata de cámara sin identificadores, descarga, diagnóstico oculto y perfiles sin
reiniciar 3D. Suite completa: ejecutar el comando habitual `backend/tools/run_ci.py`.
Generación reproducible desde raíz:

~~~powershell
.\backend\.venv\Scripts\python.exe -B frontend/tools/generate_ar_marker.py
~~~

El verificador Edge usa exclusivamente canvas sintético y una copia temporal sin DB
personal. Comprueba ambos temas/cuatro anchos, modelo dinámico, nuevo patrón, pérdida,
recuperación, rechazo del Hiro con patrón nuevo y perfiles de captura/proceso. No
equivale a foco, iluminación, reflejos o rendimiento físicos. Sus medidas son de ese
ensayo de escritorio, no un benchmark de cámara o una garantía de mejora.

No nuevas dependencias, no backend/SQLite/IoT, no MindAR, no cambios industriales.
El riesgo de **Axios 1.13.1 incrustado** permanece: tres avisos altos de su cadena,
sin override que los oculte. No distribuir comercialmente este empaquetado hasta
resolverlo y revisar licencias. [Riesgos vigentes](19_integrated_tank_viewer.md).

## Resultado real y bloqueo pendiente

**No dar esta fase por aceptada todavía.** Backend 300, frontend final 93 (incluidas
cuatro integraciones HTTP), generador SQL 15: **408 aprobadas**, conservando los 398
casos previos y añadiendo diez. TypeScript, Vite y git diff --check aprobados. La primera
compilación detectó un tipo opcional de getCapabilities y se corrigió sin dependencias.
Permanece la deprecación existente Starlette/httpx y el aviso de chunks grandes.

El verificador Edge ampliado **falla** en un caso negativo: reemplazar directamente
el dibujo por Hiro dentro de un contorno que permanece en el mismo sitio puede mantener
o recuperar detección del patrón anterior, con confianza reportada **1.0**. Se observó
con captura sintética viva y sin excepción del visor. El intervalo vacío previo sí
permite rechazar Hiro, pero no se usa para esconder el fallo de sustitución directa.
El comando opcional conserva la aserción y termina con error en ese caso.

Se corrigió la omisión del tipo PATTERN_MARKER y se añadió el límite de confirmación
reciente; ambas protecciones tienen regresión y son necesarias, pero **no resuelven
este falso positivo del flujo nativo**. Cambiar el motivo del marcador tampoco lo
eliminó. El historial temporal del motor es una hipótesis compatible, no una causa
confirmada internamente. ARToolkit documenta arSetMarkerExtractionMode y un historial
predeterminado, pero esa función no aparece en la API JS distribuida inspeccionada.
No se parcheó WASM ni se añadieron reinicios artificiales o validación visual paralela.
[API nativa](https://www.artoolkitx.org/artoolkit5/doc/apiref/ar_h/index.html).

Antes de ese fallo pasaron: render/ratón/zoom/reset, ambos temas/cuatro anchos, nivel
desde simulación HTTP, nuevo marcador encontrado/perdido/recuperado, cuatro giros y
los tres perfiles sintéticos con streams anteriores terminados. Muestras parciales
de un ensayo: equilibrado 51 FPS render/21 detección; HD→640 36/16; HD→960 43/20.
No son un benchmark, una ventaja estadística ni medidas de cámara física. Los servicios
temporales terminaron gradualmente con puertos libres; no se usó SQLite personal.

Para cerrar: resolver o aceptar explícitamente el alcance de ese caso negativo y
realizar los diez intentos físicos. No afirmar ausencia de falsos positivos, mejora
física o aprobación comercial. Mantener 3D disponible. Evaluar una API/build upstream
con control del historial o una comparación aislada de otro motor requiere decisión
posterior; no se cambia MindAR ni se instalan dependencias en esta fase.
