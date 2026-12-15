# Fase 12.2.3 — Escáner experimental de tanques

## Alcance y evidencia física

El usuario confirmó reconocimiento inicial satisfactorio de IDs 0, 1 y 2 con la
cámara integrada de su laptop, patrones mostrados en teléfono y resolución efectiva
640×480. La rapidez fue una apreciación del usuario, no una medición cronometrada.
**Esto no valida la superposición 3D física de esta fase**, pendiente de su revisión.

El dashboard añade **Escanear tanque** junto a los tanques. Conserva el visor 3D
sin cámara y reutiliza `createTank`, `setTankLevel`, Three.js y el Overview existente.
No añade peticiones, polling, dependencias, modificaciones backend, SQLite o IoT.

## Duplicado a 270°: causa y corrección

Se inspeccionaron candidatos y resultados nativos en Edge. El mismo marcador
produjo contornos exterior/interior de casi la misma geometría, desplazados 1–3 px.
En los candidatos los vértices comienzan desde índices distintos. El filtro nativo
`AR.Detector.prototype.notTooNear` compara índices iguales y omite esa coincidencia.
Una vez decodificado el código, las esquinas ya tienen orientación canónica.

El adaptador de AquaSmart normaliza **después de decodificar**: mismo ID y todas
las esquinas canónicas dentro de `min(4 px, 2 % del lado menor)`. No cambia el
algoritmo distribuido, el diccionario, Hamming 0 ni las aserciones anteriores.
No es un conjunto por ID: dos etiquetas físicamente separadas con el mismo ID
permanecen como dos detecciones. Orientaciones contradictorias tampoco se fusionan.

Se mantienen `createRawDetector()` y el diagnóstico nativo para reproducir el
duplicado. La prueba original de 270° ahora pasa **sin modificarla**; otra prueba
confirma simultáneamente resultado bruto `[1,1]` y normalizado `[1]`. Dos marcadores
sintéticos separados dan `[1,1]`, y el escáner rechaza esa escena como ambigua.
Etiquetas prácticamente superpuestas a unos pocos píxeles no pueden distinguirse
con certeza mediante esta webcam: límite residual, no garantía universal.

## Asociación e identidad

`src/ar/aruco/selection.ts` contiene la asociación explícita de la demo:

| Marcador | UUID estable del tanque semilla |
| --- | --- |
| 0 | `30000000-0000-4000-8000-000000000001` |
| 1 | `30000000-0000-4000-8000-000000000002` |
| 2 | `30000000-0000-4000-8000-000000000003` |

La selección no depende del nombre ni del orden de la respuesta. Si falta el UUID,
hay varios marcadores, un ID desconocido o tanques duplicados, no se selecciona
arbitrariamente. Las etiquetas no son autenticación y pueden copiarse; no usar este
mapeo demostrativo como autorización, calibración o identificación comercial segura.

## Pose y superposición

POSIT1 produce dos soluciones planares. `pose.ts` calcula el error RMS de
reproyección de ambas con focal aproximada `max(ancho,alto)`, tamaño de marcador
unitario y coordenadas centradas. Rechaza puntos detrás de cámara, valores no
finitos, entradas degeneradas y errores >3 px. Si las dos soluciones difieren >12°
o >0,1 unidades y sus errores distan ≤0,75 px, oculta modelo y datos. Son guardas
de ingeniería de esta prueba, **no umbrales calibrados mediante ensayos físicos**.

Las soluciones prácticamente equivalentes no se consideran ambiguas. Se exigen
dos detecciones consecutivas del mismo tanque antes de mostrarlo. Cambiar etiqueta,
perderla o detectar ambigüedad oculta inmediatamente el modelo anterior; no se
conserva una pose temporal heredada. Si el vídeo deja de entregar frames durante
500 ms, se emite una pérdida y se oculta la representación.

`overlay.ts` convierte los ejes POSIT a Three.js con `F R F` y traslación z negativa,
sin cambiar la geometría existente. El tanque se escala a 0,6 unidades del marcador
y se orienta desde su base. Vídeo, contornos y WebGL comparten el mismo rectángulo,
sin espejo ni recorte; la relación de aspecto sigue la captura procesada.

No hay intrínsecos reales ni corrección de distorsión. Pueden existir desplazamiento,
oscilación y rechazos con inclinación/reflejos. Ante una solución rechazada, ajustar
el encuadre; no reducir umbrales para forzar una apariencia estable. La cámara no
mide agua ni confirma una fuga. Los sensores del modelo son ubicaciones propuestas.

## Responsabilidades, datos y recursos

- `src/ar/aruco/detector.ts`: detector bruto, normalización geométrica y SVG.
- `camera.ts`: captura compartida con laboratorio, canvas efímero, sin micrófono,
  grabación, persistencia ni transmisión; permisos tardíos cancelables, pérdida por
  vídeo detenido y cierre al ocultar/abandonar la página.
  El escáner desactiva la pose ilustrativa del laboratorio para ejecutar únicamente
  su cálculo con guardas; no resuelve POSIT dos veces por fotograma.
- `selection.ts` y `pose.ts`: guardas de identidad y pose, sin API ni estado IoT.
- `overlay.ts`: GPU/escena/modelo reutilizado, proyección y nivel actualizable.
- `TankScanner.tsx`: modal accesible, inicio/parada explícitos, mensajes saneados,
  confirmación de dos frames, liberación de cámara y GPU, y referencias al Overview.
  Actualiza métricas como máximo dos veces/s; el anuncio no incluye cada FPS.
- `MarkerSheet.tsx`: IDs, nombres asociados, descarga SVG e impresión. El SVG
  procede del diccionario fijo local, sin HTML suministrado por usuarios.
- `scanner.css`: ambos temas mediante variables existentes y disposición adaptable.
- `Dashboard.tsx`: botón y carga diferida del modal; conserva navegación y visor 3D.
- Laboratorio: imports de compatibilidad reutilizan los módulos compartidos; se
  conservan las pruebas originales y la evidencia AR.js, no se parchean sus criterios.

El panel muestra nombre, nivel, capacidad nominal, entradas/salidas, estado de
alertas y comunicación de sensores. Si falta una muestra, indica “Sin muestras”.
Con sensor offline identifica la última lectura conservada. No fabrica valores.

## Seguridad de distribución

js-aruco2 sigue fijado a **2.0.0**, ahora clasificado como dependencia de ejecución
porque entra en el build. No se instaló ninguna otra dependencia. Se conservan el
puente CommonJS/ESM, los avisos y la revisión de licencias de la fase anterior;
los avisos oficiales acompañan a `public/aruco/LICENSE-js-aruco2.txt`.

El build ahora permite expresamente js-aruco2 y **continúa rechazando** AR.js,
ARToolKit, Axios e imports de laboratorios en el grafo de producción. También
escanea firmas/nombres de los archivos generados. `build-integrity.json` distingue
`arjsIncluded: false` de `arucoExperimental: true`. Distribuir solo `frontend/dist/`.
La auditoría de producción, que ya incluye js-aruco2, devuelve cero avisos conocidos;
los tres paquetes afectados de gravedad alta de AR.js siguen visibles en desarrollo.
No se aplicaron overrides ni correcciones ficticias al Axios incrustado del laboratorio.

## Verificación ejecutada y límites

Resultados acumulados de las suites ejecutadas: **300 backend + 135 frontend +
15 SQL = 450 aprobadas**, sin omisiones, incluidas las cuatro integraciones HTTP
reales y la prueba original de 270°. Conserva las 430 aprobadas anteriores y
resuelve la pendiente. Una corrida completa inicial aprobó 448 casos; al añadir
dos regresiones de cierre/aspecto, el test de pagehide necesitó sincronizar la
actualización React con `act`, sin cambiar sus aserciones. Tras esa corrección se
repitió únicamente todo el frontend con HTTP aislado: 135/135, build y cierre de
servicios correctos. No se afirma una única corrida del orquestador con los 450.
TypeScript,
Vite y revisión de artefactos aprobados. Se mantienen avisos de chunk Three.js grande
y deprecación Starlette/httpx; no se añaden dependencias para silenciarlos.

Nuevas regresiones: duplicado bruto/corregido, dos etiquetas físicas del mismo ID,
UUIDs con lista invertida, desconocidos/ausentes/múltiples, pose degenerada o
ambigua, cambio de modelo/lectura, ausencia de fetch, permisos rechazados y limpieza.

Edge real con stream **sintético** comprobó IDs 0→1→2→0, superposición Three real,
actualización de nivel y de píxeles, pérdida/recuperación, ambos temas a 1440/768/
390/360 px, cámara explícita, tracks terminados y canvas GPU eliminado. Sin
excepciones JavaScript ni solicitudes externas en ese entorno. No usa backend ni
SQLite personal. Una repetición inicial no detectó cambio de píxeles porque el
visor quedaba fuera de la zona capturada; se corrigió el encuadre del ensayo,
conservando la comparación real de píxeles sobre la escena visible.

Los primeros casos unitarios del modal necesitaron el mismo stub `showModal` que
los tests existentes. La prueba de permisos reveló una DOMException de otro realm;
se corrigió la clasificación por nombre permitido, sin mostrar la excepción.
No se eliminaron pruebas para obtener estos resultados.

Comandos desde la raíz:

```powershell
.\backend\.venv\Scripts\python.exe -B backend/tools/run_ci.py
```

Con el laboratorio loopback disponible, desde `frontend`:

```powershell
npm.cmd run lab:aruco
# En otra consola:
node tools/inspect-aruco-contours.mjs
node tools/check-scanner-browser.mjs
npm.cmd run build
```

`compare-recognition-browser.mjs` sigue siendo una reproducción negativa de AR.js,
no una prueba corregida por incorporar ArUco. No confundir ambos motores.

## Validación física pendiente del usuario

1. Abrir AquaSmart local mediante el lanzador habitual. No reiniciar una sesión
   existente innecesariamente. Ir a Tanques → **Escanear tanque**.
2. Descargar/imprimir desde el modal. ID 0 corresponde al Tanque Demo 1, ID 1 al 2
   e ID 2 al 3. También sirven los mismos códigos del laboratorio ya validados.
3. Activar cámara, mostrar una etiqueta y comprobar nombre, modelo, nivel,
   capacidad, entradas/salidas y alertas frente al dashboard.
4. Cambiar directamente 0→1→2: no debe persistir información/modelo del anterior.
5. Mostrar dos etiquetas, incluidas dos copias del mismo ID: deben ocultarse
   modelo/datos por ambigüedad. Retirar todas y volver a mostrar una: debe recuperar.
6. Girar 270°, probar inclinación moderada y ocultar parte del borde. Si la pose no
   es confiable debe ocultarse, nunca fijarse artificialmente sobre el tanque previo.
7. Mantener abierto el escáner durante la simulación: el agua y datos deben seguir
   las lecturas existentes. No es una medición mediante cámara.
8. Probar claro/oscuro y tamaños de ventana. Detener, reactivar, cerrar, ocultar
   pestaña y comprobar que se apague el indicador de cámara. Revisar impresión.

Criterio de aceptación física propuesto: identificación correcta de los tres tanques,
cero cambios al tanque equivocado, pérdida/ambigüedad sin modelo retenido, recuperación
consistente y ausencia de cámara activa tras cerrar. Registrar alineación y estabilidad
observadas; **no afirmar superposición física validada antes de esta revisión**.
