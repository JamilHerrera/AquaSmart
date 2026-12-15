# Fase 12.2.2 — Evaluación controlada de reconocimiento

> Registro de 12.2.2. El duplicado y la integración posteriores se describen en
> [fase 12.2.3](22_aruco_tank_scanner.md); conservar estos resultados como evidencia histórica.

## Decisión y alcance vigente

El visor 3D integrado continúa como funcionalidad principal: Three.js, geometría y
Overview existentes, sin cámara, detector ni polling adicional. AR.js se conserva
en `frontend/labs/arjs/`, fuera del grafo y de los recursos públicos del build
habitual. js-aruco2 es un segundo laboratorio independiente; no sustituye aún al
visor ni representa mediciones físicas. Backend, SQLite e IoT no se modifican.

## Revisión previa de js-aruco2

- Versión fijada: **2.0.0**, única versión publicada observada; metadata modificada
  el 19 de junio de 2025. Repositorio pequeño (57 commits observados), sin garantía
  de mantenimiento activo ni suite upstream funcional: su script test es un placeholder.
- Sin dependencias directas, transitivas ni opcionales propias; sin scripts de instalación.
  Tarball inspeccionado antes de instalar: 156.518 bytes comprimidos, 424.088
  descomprimidos, 28 archivos. No incluye tipos TypeScript.
- Auditoría previa de un lock temporal que contenía únicamente js-aruco2: cero
  avisos conocidos. Esto no demuestra ausencia de defectos o vulnerabilidades.
- Metadata MIT. Se inspeccionaron los encabezados MIT de `aruco.js`, `cv.js`,
  `posit1.js` y `svd.js`; estos son los únicos módulos utilizados. El archivo de
  licencias completo también contiene avisos BSD y LGPL de componentes/referencias
  del paquete, incluido AForge. No deducir todas las obligaciones de la etiqueta npm.
  Se conserva íntegro en el laboratorio; POSIT2 no se incorpora. Revisar licencias
  antes de una distribución comercial y si cambia el conjunto de archivos.
- Compatibilidad: CommonJS antiguo con exportaciones `this.AR`/`this.POS`.
  Vite 8 no lo convirtió automáticamente en el build: se implementó un puente ESM
  limitado a cuatro rutas del paquete fijado. Conserva algoritmos y encabezados,
  reemplaza únicamente exportaciones y dos imports locales; no modifica node_modules.
  Una versión distinta exige revisión. Tipos locales mínimos describen la API usada.

Fuentes consultadas: [repositorio y API](https://github.com/damianofalcioni/js-aruco2),
[versión npm](https://www.npmjs.com/package/js-aruco2?activeTab=versions) y
[licencias oficiales](https://github.com/damianofalcioni/js-aruco2/blob/master/LICENSE.txt).

## Aislamiento efectivo

`npm run build` solo tiene `index.html` como entrada. El plugin de producción
rechaza módulos de AR.js, ARToolKit, Axios, js-aruco2 y laboratorios en el grafo.
Después, `check-production-build.mjs` inspecciona nombres y firmas en los archivos
generados. El build emite `build-integrity.json`; no se limita a ocultar un botón,
una bandera o un import diferido. Los marcadores/calibración anteriores se trasladan
al directorio público **del laboratorio**, conservando su contenido.

Solo se debe distribuir `frontend/dist/`. **Nunca** `dist-labs/`, node_modules ni
el servidor de desarrollo. Las dependencias AR.js existentes pasan a devDependencies;
se mantienen para laboratorio y regresiones, no son nuevas dependencias.
`npm audit --omit=dev` devuelve cero; la auditoría completa sigue mostrando **tres
paquetes de gravedad alta** por la cadena AR.js → ARToolKit → Axios. No se ocultan
mediante overrides. El bundle incrustado conserva Axios 1.13.1: aislarlo no lo repara.
El laboratorio es exclusivamente local/sintético, sin aprobación comercial.

Builds observados: visor 3D final 543,70 kB JS (136,57 kB gzip); aplicación 419,31 kB
(128,50 gzip); laboratorio ArUco completo, incluyendo React y POSIT1, 259,21 kB
(84,30 gzip); laboratorio AR.js: entrada 775,66 kB más motor 1.616,25 kB
(209,43 y 612,23 gzip). Son tamaños de estos builds, no solo de los detectores.
Three.js mantiene el aviso de chunk >500 kB; no se añaden optimizaciones especulativas.

## Funcionamiento y responsabilidades

- `labs/aruco/detector.ts`: diccionario ARUCO_MIP_36h12, IDs de ejemplo 0/1/2,
  SVG del generador oficial y POSIT1 opcional. Distancia Hamming máxima **0**:
  coincidencia exacta, sin corregir bits. No equivale a confianza AR.js 0.6.
  No hay filtro que descarte otros IDs para hacer pasar los ensayos.
- `camera.ts`: propiedad inmediata de la captura, cancelación aun con permiso
  pendiente, máximo 30 procesamientos/s y 640 px de ancho, sin micrófono, archivos,
  red, grabación ni persistencia de fotogramas. Un canvas efímero procesa cada imagen;
  otro dibuja esquinas/IDs. Detiene tracks al cerrar, ocultar o fallar.
- `main.tsx`: inicio/parada explícitos, estado, resolución efectiva, FPS de detección
  y tiempo del último procesamiento; UI de métricas limitada a cuatro actualizaciones/s,
  salvo cambios de identidad. Descarga SVG e impresión de tres marcadores con margen.
- `fixtures.ts` y `detector.test.ts`: imágenes RGBA sintéticas deterministas;
  geometría y condiciones declaradas, resultados sin filtrar.
- `tools/check-aruco-browser.mjs`: Edge real con canvas como cámara sintética;
  nunca activa hardware. Ciclos repetidos, sustituciones, pérdida y recuperación.
- `tools/compare-recognition-browser.mjs`: comparación nativa equivalente y
  reproducción de la aserción negativa AR.js; **debe seguir fallando** mientras
  devuelva el ID anterior sobre Hiro. El verificador anterior permanece intacto.

## Evidencia nueva de reconocimiento

Edge y pruebas del detector coinciden:

| Ensayo | Resultado observado |
| --- | --- |
| IDs 0, 1, 2, frontal, borde de 240 px | ID correcto y cuatro esquinas |
| Secuencia directa 0→1→2→0→2→1 con borde inmóvil | Identidad nueva en cada fotograma procesado |
| Giros 0°, 15°, 90°, 180° | Una detección correcta |
| Giro 270° | **Dos detecciones ID 1 para un solo marcador** |
| Tamaños 80, 140 y 280 px | ID correcto |
| Inclinación afín .4; intensidades 30/150 | ID correcto; no es inclinación física calibrada |
| Blanco y patrón ajedrez incorrecto | Sin detecciones |
| Oclusión 5 %, 15 %, 35 % desde el borde | Sin detección, sin asignación de otro ID |
| Pérdida y recuperación | Identidad borrada y recuperada correctamente |

El duplicado a 270° es una limitación real del ensayo con este rasterizador/detector;
no se cambió la aserción `[1]`, no se deduplicaron resultados ni se eliminó la prueba.
No demuestra un ID falso diferente, pero impide considerar impecable la evaluación.
La oclusión revela baja tolerancia; no se afirma ausencia universal de falsos positivos.

En Edge, cámara **sintética**: tres ciclos completos, sustitución 0→1→2, pérdida,
recuperación y todos los tracks terminados. Sin solicitudes externas, excepciones
JavaScript ni desbordamiento a 1440, 768, 390 y 360 px en ese ensayo.

## Comparación nativa con AR.js

Mismo proceso Edge, entrada 640×480, cuadrado negro de 240 px, frontal y alto
contraste. Diccionarios/dibujos distintos; cinco calentamientos y 50 muestras por
motor, solo detección (sin captura, render ni pose). Una ejecución local observó:

| Motor | Mediana | P95 |
| --- | ---: | ---: |
| AR.js/ARToolKit | 15,0 ms | 16,9 ms |
| js-aruco2 | 14,5 ms | 15,9 ms |

Diferencia pequeña: no prueba superioridad estadística ni predice FPS de cámara
física. La corrida independiente ArUco observó 15,0/16,2 ms. El orden fijo,
hardware, JIT y carga del equipo limitan la comparación.

La reproducción AR.js confirmó: Hiro frío ID -1/confianza 0; patrón elegido
ID 0/confianza 1; sustitución directa por Hiro **cinco veces ID 0/confianza 1**;
cinco blancos eliminan el historial y Hiro vuelve a rechazarse. El comando termina
con error deliberadamente. No atribuir el fallo al suavizado de React: aquí no
se usa el visor, vídeo ni TrackingStability.

Se conserva el verificador anterior con SHA-256
`73004D7FBD306CB3C2578D74C16C43574E207AAD29FF6183A7B11B622B37D4F3`.
Hiro SVG mantiene SHA-256
`CC5FBE0945F84E9BA055B2276544FD0A9DCFE4FF9DDAF28FAB690845D3AB3718`.

## Pose y recomendación

POSIT1 devuelve rotación/traslación finitas sobre el marcador frontal sintético.
Se usa tamaño unitario y focal aproximada `max(ancho,alto)`: no son metros ni
distancias verificadas. Faltan intrínsecos, distorsión de lente, calibración,
evaluación de ambigüedad planar y estabilidad con movimiento real.
El orden de esquinas se reutiliza; no se reconstruye ni conecta todavía el tanque.

**Recomendación: mantener js-aruco2 como candidato experimental, sin adoptarlo
todavía como motor definitivo.** Es más pequeño, sin Axios, identifica códigos por
fotograma y supera el cambio de identidad que bloquea AR.js. Antes de integrarlo:
validación física y resolver/entender la detección duplicada conservando esta regresión.
AR.js queda como laboratorio comparativo; el desarrollo principal continúa con 3D.

## Ejecución y prueba física desde laptop

Desde `frontend`, después de `npm.cmd ci`:

```powershell
npm.cmd run lab:aruco
```

Abrir http://127.0.0.1:5184/ en Edge/Chrome actualizado. No requiere backend ni SQLite.
Si el puerto está ocupado, no detener su propietario automáticamente. Para AR.js:
`npm.cmd run lab:arjs`, http://127.0.0.1:5185/. Compilaciones independientes:
`npm.cmd run build:lab:aruco` y `npm.cmd run build:lab:arjs`; no distribuirlas como app.

1. Descargar los tres SVG o imprimir desde el laboratorio. No usar Hiro con ArUco.
2. Papel mate o segunda pantalla, margen blanco completo; comenzar con borde de
   6–10 cm, iluminación uniforme, sin reflejos. Mostrar una sola etiqueta.
3. Activar cámara y conceder permiso. Elegir integrada/USB desde ajustes de cámara
   del navegador; detener antes de cambiarla. Verificar resolución, FPS e IDs.
4. Hacer diez intentos: cinco adquisiciones desde ausencia de marcador y cinco
   cambios directos entre IDs manteniendo el borde aproximadamente fijo. Registrar
   tiempo de adquisición, ID observado, errores y pérdidas, sin guardar imágenes.
5. En cada intento mantenerlo 10 s, inclinarlo moderadamente, retirarlo y volverlo
   a presentar. Observar el caso 270°, oclusiones y duplicados sin ocultarlos.
6. Criterios propuestos: ≥9/10 adquisiciones correctas en ≤2 s bajo buena luz;
   cero IDs equivocados durante sustitución; pérdida visible ≤500 ms; recuperación
   ≤2 s; detección sostenida ≥15 FPS a 640×480. No convertirlos en resultados.
7. Detener tres veces, volver a iniciar y comprobar que el indicador del navegador
   apaga la cámara. Cerrar/ocultar página también debe detenerla.

**Cámara física, calibración, rendimiento en equipos modestos y aprobación final:
pendientes del usuario.** No hay resultado físico nuevo inventado.

## Comandos de verificación

Resultados realmente ejecutados al cierre:

- Backend: **300/300**; generador SQL: **15/15**.
- Frontend completo: **115 aprobadas de 116**, incluidas **4/4 integraciones HTTP**
  contra FastAPI y SQLite temporales. Las **408 anteriores** siguen aprobadas;
  se añaden 22 casos aprobados y el caso fallido de 270°. Total: **430 aprobadas,
  una fallida**, sin omisiones en la corrida completa.
- El orquestador `run_ci.py` termina con error por esa regresión; no alcanza su
  paso final de build. **TypeScript y los tres builds se ejecutan aparte**.
- Edge ArUco: positivo para ciclo de vida sintético, cambio de IDs, pérdida y
  recuperación; el informe conserva los duplicados. Comparación AR.js termina
  con error por el falso positivo confirmado, sin cambiar el criterio.
- Edge del nuevo `modelSession.ts`: render real, zoom/reset, cambio de nivel,
  ambos temas, cuatro anchos y limpieza idempotente, sin backend ni cámara física.
- `git diff --check` sin errores. Sin modificaciones de backend ni database.
- Advertencias existentes: deprecación Starlette/httpx y chunks Three.js grandes.

La primera compilación ArUco falló por el formato CommonJS; el puente ESM resolvió
el build y el navegador. Un error de codificación introducido al generar el visor
desde PowerShell se corrigió en el código, conservando su prueba y sus criterios.
La primera corrida completa tuvo ese segundo fallo; la repetición confirma que
solo queda la duplicación del detector. No se presentan esos intentos como éxitos.

```powershell
# Desde la raíz: todas las suites y HTTP con datos/puertos aislados.
.\backend\.venv\Scripts\python.exe -B backend/tools/run_ci.py
# Desde frontend, con ambos laboratorios activos:
node tools/check-aruco-browser.mjs
node tools/compare-recognition-browser.mjs
npm.cmd run build
```

La suite completa permanece roja si falla la regresión experimental de 270°;
la comparación AR.js conserva también su salida de error. No omitir esos fallos
ni presentar un build correcto como aprobación completa de reconocimiento.
