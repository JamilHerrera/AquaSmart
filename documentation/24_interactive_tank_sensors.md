# Fase 12.4 — Sensores interactivos compartidos

## Preparación y línea base

`main` estaba limpio e igual a la referencia local `origin/main` en **054b7e4**.
El historial confirmó el PR #16 (`72c9853`, modelo industrial) y PR #17 (`054b7e4`,
portal publicitario). Se creó `feat/interactive-tank-sensors` sin sobrescribir trabajo.

Se consultó la API pública de GitHub, sin credenciales ni operaciones de escritura:
[Windows validation del merge](https://github.com/acostaanton2003-afk/AquaSmart/actions/runs/50107871149/job/154496665277)
terminó con `success`. La línea base local aprobó **300 backend + 151 frontend +
15 SQL = 466 pruebas**, incluidas las del portal y cuatro integraciones HTTP reales.

## Funcionalidad y alcance

Se pueden seleccionar nivel, caudal de entrada y caudal de salida mediante clic o
toque sobre su geometría, en el visor industrial y en ArUco. El componente seleccionado
se resalta y un panel consulta el mismo Overview que ya actualiza la aplicación.
Hay tres botones nativos de selección y un botón de deselección como alternativa
accesible. No se añaden polling, peticiones, dependencias ni reglas de detección.

El panel informa nombre, tipo, función, lectura, unidad, comunicación, fecha/hora
de medición y alertas exclusivamente del sensor seleccionado. Incluye alertas
archivadas identificadas como tales. Un cero se muestra como cero; lectura ausente,
fecha inválida/ausente o comunicación no informada se indican expresamente.
La fecha usa la zona `America/Tegucigalpa`, coherente con el historial existente.
Nunca se sustituye una fecha ausente por la hora actual ni “habilitado” por “en línea”.

Todo sigue siendo **sintético e ilustrativo**, sin certificación industrial ni
medición por cámara. Se mantienen modos, zoom, rotación, perspectiva inicial, UUID,
guardas de pose, cierre de cámara y portal publicitario. No cambian backend, SQLite,
IoT, autenticación ni dependencias. No hay animación hidráulica, IA o sensores físicos.

## Responsabilidades y comunicación

Archivos afectados: módulos `sensorRoles`, `modelSensors`, `sensorInteraction` y
`SensorInspector`; fábrica industrial, sesiones/visores y sus CSS; pruebas nuevas y
regresiones de ambos visores; fixtures y verificadores Edge/benchmark; AGENTS.md,
README, arquitectura, roadmap y guía del código. No se modifican los archivos del
portal, las dependencias ni los módulos backend/base de datos.

Inventario de esta fase (rutas relativas):

- Documentación: `AGENTS.md`, `README.md`, `documentation/03_architecture.md`,
  `04_development_roadmap.md`, `07_codebase_guide.md` y este archivo.
- Producción bajo `frontend/src/ar/`: `sensorRoles.ts`, `modelSensors.ts`,
  `sensorInteraction.ts`, `SensorInspector.tsx`, `industrialTank.ts`, `modelSession.ts`,
  `TankViewer.tsx`, `viewer.css`, `aruco/overlay.ts`, `aruco/TankScanner.tsx` y
  `aruco/scanner.css`.
- Pruebas bajo `frontend/src/ar/`: `sensorInteraction.test.ts`,
  `SensorInspector.test.tsx`, `ModelViewer.test.tsx`, `aruco/TankScanner.test.tsx`.
- Soporte bajo `frontend/labs/aruco/`: `benchmarkScene.ts`, `scannerFixture.tsx`,
  `sensorProjection.ts`; herramientas bajo `frontend/tools/`:
  `measure-tank-browser.mjs`, `check-portal-browser.mjs`, `check-sensor-browser.mjs`.

```mermaid
flowchart LR
  Pointer[Clic o toque liberado] --> Interaction[sensorInteraction]
  Interaction --> Raycast[Raycasting de geometría existente]
  Raycast --> Role[Rol level / inlet / outlet]
  Keyboard[Botones nativos / teclado] --> Selection[Selección UUID + rol]
  Role --> Selection
  Role --> Highlight[modelSensors: resaltado]
  Keyboard --> Highlight
  Selection --> Resolver[resolveSensor]
  Overview --> Resolver
  Resolver --> Inspector[SensorInspector]
  Tracking[Pérdida / ambigüedad / cambio de marcador] --> Clear[Limpiar selección y contexto]
  Clear --> Selection
  Clear --> Highlight
```

- `sensorRoles.ts`: vocabulario del modelo, etiquetas/funciones y asociación de
  sensor por UUID del tanque + tipo/rol de caudal. Si hay más de una coincidencia,
  no elige arbitrariamente. No depende de Three.js en ejecución.
- `modelSensors.ts`: modifica únicamente los uniformes emisivos de materiales
  existentes de las tres carcasas. Guarda el rol visual seleccionado por instancia;
  restaura los demás según el modo actual, sin clonar materiales o geometrías.
- `sensorInteraction.ts`: raycasting, gestos, contexto y listeners. Solo devuelve
  roles; React no recibe meshes, matrices, rayos ni detalles internos del modelo.
- `industrialTank.ts`: conserva la fábrica existente y reaplica el resaltado al
  cambiar Exterior/Transparente/Sensores, sin reconstruir componentes.
- `modelSession.ts`: integra el controlador en el canvas de OrbitControls; expone
  `selectSensor` y callback de rol. Al detener libera listeners antes de GPU.
- `aruco/overlay.ts`: usa el mismo controlador sobre la pose aumentada; mantiene
  el UUID actualmente representado y borra selección al ocultarse/cambiar tanque.
- `TankViewer.tsx`: mantiene selección `{tankId, role}`, reinicia al cambiar tanque
  y enlaza interacción/panel con Overview. La alternativa accesible permite consultar
  datos incluso si el renderizador no puede prepararse.
- `aruco/TankScanner.tsx`: admite selección solo con tanque y pose confiables,
  comprueba contexto actual y generación de sesión, limpia al perder/ambiguar/cambiar
  marcador, detener u ocultar la página. No restaura selecciones de un tanque anterior.
- `SensorInspector.tsx`: asociación y presentación compartidas. Deriva los datos
  de cada Overview nuevo, no conserva copias de lecturas ni consulta FastAPI.

Flujo: gesto → rol geométrico → callback con contexto → selección UUID/rol → filtro
de Overview → panel. La selección accesible recorre el mismo método de resaltado.
Al actualizar Overview se renuevan lectura/estado/alertas sin recrear el modelo.

## Gestos, oclusión y accesibilidad

El raycasting ocurre únicamente en `pointerup`: un desplazamiento superior a seis
píxeles, cancelación, salida del canvas, puntero secundario o cambio del contexto
del tanque cancela la selección. No se interceptan movimientos continuamente ni se
impide el funcionamiento de OrbitControls. Los listeners de captura se ejecutan
antes de que OrbitControls libere su captura del puntero.

Se intersecta la geometría real, respetando componentes opacos que tapan sensores.
La estructura transparente permite seleccionar a través de ella. No hay hitboxes
ocultas, geometría adicional ni detecciones por nombre del tanque. En ArUco el
canvas gráfico acepta eventos, mientras los contornos siguen sin interceptarlos;
`touch-action: pan-y` conserva el desplazamiento vertical de la interfaz.

Los botones nativos permiten Tab y Enter/Espacio, tienen nombres completos y
`aria-pressed`, foco visible y deselección explícita. El anuncio de selección permanece
montado y solo contiene la selección, no cada actualización de lecturas. No se afirma
validación audible con lector de pantalla ni certificación global de accesibilidad.

## Guardas y corrección de matrices

No se conserva selección tras pérdida, pose ambigua, varios marcadores o cambio de
UUID. Un callback atrasado solo puede aplicarse si pertenece a la sesión y al UUID
actualmente seguido. El panel también exige que su selección coincida con el tanque
actual: una segunda barrera contra información de otro tanque.

El ensayo Edge descubrió una diferencia en su figura auxiliar: copiar una matriz
manual con `matrixAutoUpdate=false` no actualiza por sí solo la matriz mundial en
Three.js 0.185. Se añadió `matrixWorldNeedsUpdate=true` tras aplicar la pose, tanto
al auxiliar como al overlay. Así un raycast anterior al siguiente frame usa la
pose reciente. La regresión verifica dos traslaciones manuales sin depender del render.
No se alteran estimación de pose, Hamming, confirmación ni reglas de anomalías.

## Pruebas y evidencia

Se conservan las pruebas existentes, incluidas las tres del portal. Las nuevas cubren:
los tres sensores, ratón/toque, arrastre/cancelación/multitouch, oclusión, cambio de
contexto, limpieza de listeners, materiales reutilizados, conservación entre modos,
pose reciente, asociación UUID/rol, cero/ausente, fechas, comunicación desconocida,
alertas relacionadas, callbacks obsoletos y datos dinámicos.

`check-sensor-browser.mjs` usa Edge real con imágenes y datos sintéticos. Comprueba
raycasting real de los tres componentes en ambos visores, toque mediante CDP,
rechazo de arrastre, Tab/Enter/Espacio, lecturas cero/ausentes, cambio/pérdida de marcador,
ambos temas a 1440/768/390/360 px, cierre de GPU/cámara y ausencia de solicitudes
externas o excepciones no controladas. **No usa cámara física.**

`check-portal-browser.mjs` comprueba el portal compilado en un preview loopback
aislado 5186, su enlace al dashboard y ambos temas/cuatro anchos. No consulta
`/monitoring` ni utiliza la base personal. Las integraciones HTTP existentes validan
el dashboard contra FastAPI/SQLite temporales. El código y el bundle del portal no
se modifican por esta fase.

Durante el desarrollo hubo fallos de ensayo que no se ocultan: una recarga de Vite
al optimizar imports nuevos invalidó una sesión CDP; el evento Enter necesitó su
carácter de pulsación Windows completo; y la figura auxiliar AR necesitó actualizar
la matriz mundial. Se conservaron los criterios de selección y se corrigieron
las causas. No se declararon éxitos esos intentos fallidos.

Resultado final de Windows validation local: **300 backend + 170 frontend + 15 SQL
= 485 aprobadas**, sin fallos ni omisiones. Conserva las 466 de la línea base y añade
19 regresiones. Sigue incluyendo las tres pruebas del portal y las cuatro
integraciones HTTP. Los procesos y bases temporales se cerraron mediante su
mecanismo propio; no se utilizó SQLite personal. TypeScript y Vite
conservan el escaneo del grafo y artefactos: AR.js, ARToolKit y Axios no pueden
entrar en la distribución habitual. No se añadieron overrides o dependencias.

## Comparación de rendimiento

Mismo script de Edge headless, 640×480, pixel ratio 1, 10 calentamientos y 120
muestras, render seguido de `gl.finish()`. Conteos idénticos antes/después:

| Métrica | Antes | Después |
| --- | ---: | ---: |
| Meshes | 40 | 40 |
| Geometrías únicas | 21 | 21 |
| Materiales | 9 | 9 |
| Llamadas de dibujo | 42 | 42 |
| Triángulos | 2.724 | 2.724 |
| Geometrías tras liberar | 0 | 0 |
| Mediana render + espera GPU | 1,4 ms | 0,8 ms |
| P95 | 6,3 ms | 1,5 ms |

Las tareas concurrentes y JIT influyen: **no se atribuye una mejora de velocidad a
la selección**. Son muestras locales, no FPS de cámara ni comparación estadística.
La medición adicional de raycast + resaltado CPU observó mediana 0,1 ms y P95
0,2 ms en 120 muestras. Ese trabajo ocurre al soltar un gesto, no por fotograma.
No se reconstruyen recursos gráficos. El chunk compartido pasó de 530,19 a
537,03 kB minificados; continúa el aviso existente >500 kB, sin servicios nuevos.

## Ejecución reproducible

Desde la raíz:

```powershell
.\backend\.venv\Scripts\python.exe -B backend/tools/run_ci.py
```

Desde `frontend`, con el laboratorio loopback 5184 ya activo o iniciado mediante
`npm.cmd run lab:aruco`:

```powershell
node tools/check-sensor-browser.mjs
node tools/check-scanner-browser.mjs
node tools/check-industrial-browser.mjs
node tools/check-model-browser.mjs
node tools/measure-tank-browser.mjs
npm.cmd run build
```

Para verificar el portal compilado: `npm.cmd run preview -- --port 5186 --strictPort`
y, en otra consola, `node tools/check-portal-browser.mjs`. Si los puertos están
ocupados, no detener ni adoptar sus procesos automáticamente.

## Validación manual pendiente

1. En AquaSmart → Tanques → Visualización 3D, seleccionar nivel, entrada y salida
   con ratón. Revisar el resaltado y los datos frente al dashboard.
2. Arrastrar para rotar, usar zoom/reset y comprobar que arrastrar no selecciona.
   Elegir otro sensor, pulsar el mismo para deseleccionar y probar el botón explícito.
3. Recorrer los botones con Tab y activarlos con Enter/Espacio. Probar los tres
   modos, ambos temas y un teléfono/tablet con toque. Los componentes pequeños
   pueden requerir acercamiento; los botones son la alternativa accesible.
4. Mantener una selección mientras cambia la simulación: la lectura y alertas deben
   actualizarse sin cambiar la asociación. Las lecturas ausentes y cero se cubren
   con fixtures aislados; no modificar semillas ni reportes para forzarlas.
5. Escanear ID 0, 1 y 2, seleccionar sensores y cambiar directamente de marcador.
   Retirar/ocultar etiquetas o mostrar varias: deben desaparecer selección y datos
   anteriores. Recuperar marcador: comenzar sin selección. Detener/cerrar y comprobar
   el indicador de cámara apagado.
6. Abrir “Acerca de AquaSmart” / `/portal.html`, comprobar los enlaces de regreso y
   que el contenido publicitario siga identificado como propuesta académica.

**Experiencia física con cámara, toque en hardware real y lector de pantalla:
pendientes de validación.** La pose sigue aproximada; los botones no convierten
la ubicación ilustrativa en un diseño industrial certificado ni una autorización
de acceso. Sensores detrás de componentes opacos pueden requerir rotar o cambiar
modo. No se garantiza tamaño mínimo táctil de cada pieza 3D; usar los controles
accesibles si resulta pequeña. No hay autenticación comercial añadida.
