# Fase 12.5: finalización funcional del prototipo académico

## Alcance y estado

Rama `feat/final-prototype`, desde `5cdc153`, con main y origin/main coincidentes y
árbol inicialmente limpio. Sensores interactivos y portal estaban integrados.
La ejecución Windows del commit base fue exitosa en
[AquaSmart CI](https://github.com/acostaanton2003-afk/AquaSmart/actions/runs/50119962064).
No se incorporaron dependencias ni se accedió a la base personal.
Esta entrega es candidata a validación visual/física, no una congelación aprobada.

## Responsabilidades y flujo de datos

- `tankTelemetry.ts` transforma el Overview existente en tres roles con valor,
  estado y mensajes. Resuelve UUID y alertas activas del backend; no replica sus
  umbrales. `rule_code` opcional tipa un campo ya enviado por la API.
- `TankDiagnostics.tsx` presenta esos estados con texto y símbolos.
  `modelTelemetry.ts` aplica colores a materiales existentes, conservando selección.
  Una posible fuga exige inspección humana; el modelo no localiza ni confirma fugas.
- `flowVisual.ts` añade seis flechas en dos InstancedMesh con geometría compartida.
  Los adaptadores `modelSession.ts` y `aruco/overlay.ts` reutilizan su RAF y liberan
  geometrías, materiales y buffers de instancias al cerrar.
- El estado del simulador procede del polling existente de `SimulationPanel` y
  pasa por App y Dashboard. No hay un segundo polling para el modelo.
- `sensorInteraction.ts` conserva raycasting exacto y, solo si falla, prueba ocho
  rayos cercanos: radio 10 px con ratón y 14 px táctil. Exige un único rol candidato.
- `PoseSmoother` filtra exclusivamente poses previamente aceptadas por ArUco.
  La pérdida, ambigüedad o sustitución del marcador sigue retirando el modelo.
- `water_balance.py` limita numéricamente los caudales sintéticos a volumen
  disponible y capacidad. `simulation.py` lo utiliza antes de publicar lecturas.
  Las reglas de anomalías, contratos HTTP y almacenamiento no cambiaron.

```mermaid
flowchart LR
  S[Simulador: balance de volumen] --> R[Reglas existentes]
  S --> API[FastAPI Overview]
  R --> API
  API --> P[Polling existente]
  P --> T[Telemetría por UUID y rol]
  T --> D[Diagnóstico y modelo compartido]
  P --> I[Inspector de sensores]
  C[Cámara: memoria temporal] --> A[Detector ArUco]
  A --> V[Validación de identidad y pose]
  V --> F[Suavizado acotado]
  F --> D
```

SQLite continúa reservado a reportes, fotografías, historial e idempotencia.
Las mediciones y alertas sintéticas permanecen en memoria. Ninguno de esos
almacenamientos se conecta al procesamiento de imágenes de cámara.

Protocolos conservados: navegador–FastAPI mediante HTTP/JSON en loopback;
fotografías mediante multipart y respuestas JPEG procesadas; persistencia mediante
sqlite3 local y consultas parametrizadas. La cámara utiliza MediaDevices y buffers
RGBA temporales hacia el detector; Three.js presenta mediante WebGL, sin servidor
de vídeo ni conexión de cámara a FastAPI. El portal no consulta monitoreo.

## Representación hidráulica y diagnóstico

Las flechas señalan entrada hacia el tanque y salida hacia fuera en los tramos
rectos de tubería. La velocidad ilustrativa es `0.08 + 0.4 * min(q, 40) / 40`
ciclos por segundo para q positivo. No expresa velocidad física del fluido.
Cero detiene el desplazamiento; lectura ausente o sensor sin comunicación también
lo detiene, con indicación distinta y menor opacidad. Una pausa o error del estado
de simulación detiene el movimiento; los valores disponibles siguen siendo las
últimas lecturas. Movimiento reducido conserva flechas estáticas. No hay RAF extra.

Las alertas activas del backend determinan crítico/advertencia y sus mensajes;
la ausencia de lectura se distingue de cero. No se deducen anomalías por umbrales
nuevos en React. El panel de sensores queda junto al modelo, con desplazamiento
interno; en móvil su altura está acotada. Se conserva la selección por teclado.
Sensores mejora iluminación y opacidad estructural, sin reconstruir geometrías.

## Corrección del generador sintético

Se reprodujo en una instancia aislada un nivel interno exactamente cero con
entrada 12.583 L/min y salida 32.099 L/min. El generador anterior calculaba salida
y después limitaba únicamente el nivel; podía publicar un caudal sin volumen.
Ahora, para intervalo Δt en minutos y volumen V en litros:

`salida <= entrada + V / Δt`

`entrada <= salida + (capacidad - V) / Δt`

`V siguiente = V + (entrada - salida) * Δt`

Los caudales publicados son medias disponibles del intervalo. En vacío puede
existir paso de entrada a salida, pero la salida no supera la entrada. En lleno
se limita la entrada aceptada; no se modela un rebose. Con intervalo cero se
aplican límites en los extremos sin integrar volumen. Se rechazan capacidades
inválidas. No se cambiaron umbrales de detección, esquemas ni persistencia.

Un **0 % redondeado no demuestra volumen exactamente cero**: 0.04 % de 50 m³ son
20 litros, suficientes para sostener brevemente una salida de 32 L/min. La prueba
distingue ese caso del error reproducido. No se introdujo aceleración artificial
del tiempo ni un modelo certificado de presión, bombas o hidráulica.

## Seguimiento y recursos

Suavizado exponencial de posición y orientación con constante temporal 45 ms.
Para un escalón pequeño, la convergencia teórica del 95 % ronda 135 ms. La primera
pose, movimiento reducido, interrupciones superiores a 150 ms, saltos mayores de
0.75 unidades de marcador o 45 grados se aplican directamente. No hay retención
de poses inválidas, extrapolación ni identidad heredada al sustituir un marcador.

Ensayo sintético determinista: 60 posiciones alternas ±0.04 unidades, cada 33 ms;
RMS bruto 0.0400 y filtrado 0.01415. Demuestra atenuación para esa señal artificial,
no mide estabilidad física ni latencia de webcam. La pérdida de contexto WebGL
cierra recursos y presenta un error recuperable; en ArUco también detiene la cámara.

## Evidencia de pruebas

- Base: 300 backend + 170 frontend + 15 herramientas SQL = 485 aprobadas.
- Final: **328 backend + 179 frontend + 15 herramientas SQL = 522 aprobadas**.
- Las 179 incluyen cuatro integraciones HTTP reales: lectura/historial, escenarios
  y alertas/mapa, fotografía/seguimiento, reintento idempotente tras respuesta perdida.
- TypeScript, Vite y guardia de artefactos de producción aprobados. Bases y puertos
  de CI temporales; cierre gradual de sus procesos y descendientes confirmado.
- Edge: sensores en 3D y ArUco, clic/toque/arrastre/teclado, niveles 0/15/50/65/100,
  lectura ausente, tres modos, dos temas y anchos 1440/768/390/360 sin desbordamiento.
- Edge con cámara sintética: cambios reales de píxeles por flujo positivo, quietud
  con cero, pausa y movimiento reducido; estados crítico/sin comunicación; pérdida
  sintética de contexto WebGL, retirada del canvas y cierre de tracks.
- Portal compilado: enlaces, temas, cuatro anchos, sin consultas de monitoreo ni
  excepciones no capturadas. No se utilizó cámara física ni lector de pantalla.

Se corrigieron durante el desarrollo una colisión entre nombres del estado de
cámara/simulación y un tipado de construcción de telemetría. Un ensayo Edge fue
interrumpido por recarga HMR y se repitió con fuentes estables; no se relajaron
criterios ni se eliminaron pruebas. La comparación de píxeles previa de nivel/modo
usa movimiento reducido para aislarla de las nuevas flechas móviles.

### Rendimiento local observado

Edge, canvas 640×480, pixel ratio 1, 10 calentamientos y 120 muestras; tiempo de
render + `gl.finish`, no FPS de webcam ni benchmark generalizable:

| Indicador | Base | Final |
|---|---:|---:|
| Meshes | 40 | 42 |
| Geometrías | 21 | 22 |
| Materiales | 9 | 11 |
| Llamadas de dibujo | 42 | 44 |
| Triángulos | 2724 | 2784 |
| Mediana render | 1.1 ms | 1.2 ms |
| P95 render | 2.2 ms | 2.2 ms |
| Mediana/P95 selección CPU | 0.1/0.2 ms | 0.1/0.4 ms |
| Geometrías después de liberar | 0 | 0 |

No se midió memoria total del proceso ni consumo energético. El chunk compartido
del visor pasa de 537.03 a 540.57 kB minificado; Vite conserva su advertencia de
500 kB. También permanece el aviso de deprecación Starlette/TestClient/httpx.
No se añadieron dependencias para silenciar avisos.

## Inventario de archivos de esta fase

- Documentación: AGENTS.md, README.md, documentation/03_architecture.md,
  04_development_roadmap.md, 07_codebase_guide.md y este documento nuevo.
- Backend: app/simulation.py, app/water_balance.py (nuevo),
  tests/test_simulation.py y tests/test_water_balance.py (nuevo).
- Frontend, transmisión de estado: src/App.tsx, src/api/monitoring.ts,
  src/components/Dashboard.tsx y SimulationPanel.tsx.
- Modelo/visores: src/ar/TankViewer.tsx, aruco/TankScanner.tsx, aruco/overlay.ts,
  industrialTank.ts, modelSensors.ts, modelSession.ts, sceneLighting.ts,
  sensorInteraction.ts y viewer.css.
- Módulos nuevos: src/ar/flowVisual.ts, modelTelemetry.ts, tankTelemetry.ts,
  TankDiagnostics.tsx y aruco/poseSmoother.ts.
- Regresiones: src/ar/finalPrototype.test.ts y TankDiagnostics.test.tsx (nuevos),
  sensorInteraction.test.ts y src/components/SimulationPanel.test.tsx.
- Ensayos aislados: frontend/labs/aruco/benchmarkScene.ts, scannerFixture.tsx,
  tools/check-scanner-browser.mjs, measure-tank-browser.mjs y los nuevos
  check-final-prototype-browser.mjs y measure-pose-browser.mjs.

Revisión final: 38 archivos cambiados/nuevos; cero nombres de bases, claves o .env
real y cero coincidencias con los patrones de secretos revisados. Es una revisión
acotada, no una garantía de detección de todos los formatos posibles. Sin commits.

## Revisión acotada de seguridad

`npm audit --omit=dev`: cero avisos conocidos; auditoría completa: tres paquetes
con avisos altos en la cadena experimental AR.js/ARToolKit/Axios. No se ocultaron
mediante overrides. La guardia de build confirmó que esos módulos no están en
el grafo ni en los artefactos habituales. Nunca distribuir `dist-labs` junto a
`dist`. El laboratorio anterior conserva su evidencia y restricciones.

Consulta OSV de ocho versiones instaladas: FastAPI, Starlette, Pydantic, Pillow,
Psycopg, Uvicorn, h11 y httpx sin registros encontrados. No equivale a auditoría
exhaustiva de todas las dependencias transitivas ni prueba de penetración.

Se revisaron CORS restringido a orígenes locales, guardas de escritura loopback y
Origin, límites de reportes/fotografías, procesamiento JPEG, errores saneados,
transacciones SQLite y validación al abrir. No se modificaron estos mecanismos.
No hay autenticación multiusuario: **no publicar el prototipo en internet**.
La cámara solo se activa explícitamente; sus imágenes se procesan en memoria,
sin almacenamiento ni transmisión. No se modificaron Supabase ni credenciales.

## Validación manual y congelación

1. Ejecutar `Iniciar-AquaSmart.bat` normalmente; no lanzar una segunda sesión sobre
   puertos ocupados. Para instalación y recuperación consultar README y guía de equipo.
2. En Tanques abrir Visualización 3D; probar Exterior/Transparente/Sensores,
   rotación, zoom, reinicio, selección con ratón y teclado, panel lateral y alertas.
3. Iniciar/pausar escenarios normal, nivel bajo, fuga posible y sin comunicación.
   Comprobar flechas, últimas lecturas y diagnóstico; no esperar que un tanque de
   50 m³ se vacíe en segundos con caudales de decenas de litros/minuto.
4. Probar ambos temas y anchos 1440/768/390/360 al 100 %; activar movimiento
   reducido del sistema y comprobar que las flechas permanecen estáticas.
5. En Escanear tanque activar cámara, alternar IDs 0/1/2, retirar/ocultar marcador
   y presentar detección ambigua. Nunca debe quedar el tanque anterior visible.
   Repetir diez veces: registrar tiempo hasta aparición, temblor percibido,
   pérdida/recuperación y cualquier asociación incorrecta. Comparar condiciones
   equivalentes con la fase anterior; no aceptar empeoramiento de identidad.
6. Cerrar y reabrir visor/cámara; verificar indicador de cámara apagado al cerrar.
   La validación física de esta fase queda pendiente del usuario.

Los ensayos automatizados no escribieron reportes personales. No es necesario
crear ni borrar reportes en esa base para revisar estas funcionalidades.
Tras aprobación visual/física, registrar este único incremento con commit y PR,
revisar CI verde y entonces acordar congelación académica. Mantener únicamente
correcciones de bloqueos durante la congelación; funcionalidades comerciales,
autenticación, despliegue, hardware y documentación académica son fases futuras.
