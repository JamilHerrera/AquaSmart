# Guía de comprensión del código de AquaSmart

> Fase 12.5: flujo ilustrativo y diagnóstico compartidos por visor 3D y ArUco,
> inspección junto al modelo y suavizado acotado de pose. Corrección interna del
> balance de volumen sintético; contratos, reglas de detección y SQLite conservados.
> Sin dependencias nuevas. 522 pruebas aprobadas; validación física pendiente.
> [Responsabilidades, flujo, pruebas y limitaciones](25_final_academic_prototype.md).

## Finalización funcional compartida (12.5)

`tankTelemetry.ts` resuelve lecturas y alertas por UUID/rol sin umbrales nuevos.
`TankDiagnostics.tsx` muestra estados y `modelTelemetry.ts` colorea materiales.
`flowVisual.ts` comparte flechas instanciadas entre `modelSession.ts` y
`aruco/overlay.ts`, dentro del RAF existente; `PoseSmoother` filtra poses válidas
y se reinicia al perder/cambiar marcador. App transmite el estado de simulación
ya consultado, sin polling adicional. Los paneles quedan junto al modelo.
`backend/app/water_balance.py` limita los caudales sintéticos antes de crear
lecturas; API, reglas de anomalías y persistencia permanecen iguales.

Las pruebas nuevas están en `test_water_balance.py`, `test_simulation.py`,
`finalPrototype.test.ts`, `TankDiagnostics.test.tsx` y regresiones de interacción
y SimulationPanel. `check-final-prototype-browser.mjs` prueba píxeles, pausas,
movimiento reducido y pérdida WebGL; `measure-pose-browser.mjs` mide solo una
señal sintética. Instalación/configuración siguen en README; los ensayos Edge
usan el laboratorio aislado, sin abrir SQLite personal.
Consultar [evidencia, rendimiento, seguridad y validación](25_final_academic_prototype.md).

## Sensores interactivos compartidos (12.4)

`sensorInteraction.ts` convierte clic/toque liberados en roles de sensor mediante
raycasting. `modelSensors.ts` resalta materiales existentes y conserva el modo.
Los adaptadores `modelSession.ts` y `aruco/overlay.ts` comunican solo roles/contexto
a React. `SensorInspector.tsx` y `sensorRoles.ts` resuelven datos del Overview por
UUID del tanque y función. No se añade polling. El escáner limpia al cambiar/perder
marcador o cerrar; el portal permanece independiente. Flujo, responsabilidades,
pruebas y límites: [sensores interactivos](24_interactive_tank_sensors.md).

## Portal informativo y marketing académico

`frontend/portal.html` sirve una entrada Vite independiente en
`http://127.0.0.1:5173/portal.html`; el dashboard conserva `/`. `src/portal.tsx` inicializa
el tema compartido y monta `PortalPage.tsx`; `portal.css` mantiene su presentación aislada
y accesible. El enlace “Acerca de AquaSmart” del dashboard permite descubrir el portal.

La página comunica el problema, la propuesta, beneficios del prototipo y el segmento B2B
propuesto en San Pedro Sula/Valle de Sula. Expone posicionamiento, mensajes, canales y
acciones de marketing como hipótesis académicas. No afirma que haya campañas, CRM o
analítica integrados, ni recopila contactos. “Explorar la demo local” dirige al dashboard.
Telemetría, tanques y anomalías siguen siendo sintéticos; no se atribuyen ahorros medidos,
sensores físicos ni confirmación automática de fugas. No agrega dependencias ni servicios.

`PortalPage.test.tsx` comprueba mensajes, límites declarados, navegación y CTA; `App.test.tsx`
verifica el enlace de retorno al portal. Vite compila `index.html` y `portal.html` al mismo
`frontend/dist/`, conservando el escaneo de integridad del build. Alcance, posición y
limitaciones vigentes: [entrega académica](15_academic_delivery.md#portal-y-mercadeo-digital).

## Portal informativo y marketing académico

`frontend/portal.html` sirve una entrada Vite independiente en
`http://127.0.0.1:5173/portal.html`; el dashboard conserva `/`. `src/portal.tsx` inicializa
el tema compartido y monta `PortalPage.tsx`; `portal.css` mantiene su presentación aislada
y accesible. El enlace “Acerca de AquaSmart” del dashboard permite descubrir el portal.

La página comunica el problema, la propuesta, beneficios del prototipo y el segmento B2B
propuesto en San Pedro Sula/Valle de Sula. Expone posicionamiento, mensajes, canales y
acciones de marketing como hipótesis académicas. No afirma que haya campañas, CRM o
analítica integrados, ni recopila contactos. “Explorar la demo local” dirige al dashboard.
Telemetría, tanques y anomalías siguen siendo sintéticos; no se atribuyen ahorros medidos,
sensores físicos ni confirmación automática de fugas. No agrega dependencias ni servicios.

`PortalPage.test.tsx` comprueba mensajes, límites declarados, navegación y CTA; `App.test.tsx`
verifica el enlace de retorno al portal. Vite compila `index.html` y `portal.html` al mismo
`frontend/dist/`, conservando el escaneo de integridad del build. Alcance, posición y
limitaciones vigentes: [entrega académica](15_academic_delivery.md#portal-y-mercadeo-digital).

## Modelo industrial compartido (12.3)

`tankScene.ts` delega el modelo de los visores a `industrialTank.ts`. Este último
construye componentes, comparte recursos por instancia y aplica modos de material.
`sceneLighting.ts` ilumina ambas escenas; `TankViewControls.tsx` comparte controles.
`modelSession.ts` y `aruco/overlay.ts` mantienen sus responsabilidades de cámara y
recursos. El Overview, UUID y reglas de pose no cambian. Estructura, diagrama de
conexiones, pruebas, configuración y pendientes: [modelo industrial](23_industrial_tank_model.md).

## Escáner de tanques integrado (12.2.3)

`Dashboard` carga `src/ar/aruco/TankScanner.tsx` por acción explícita. El módulo
`src/ar/aruco/` contiene detector/cámara compartidos, asociación UUID, guardas de
pose, overlay Three.js y hoja de marcadores. El modal recibe el mismo Overview;
ningún fetch nuevo. `labs/aruco/` conserva sus imports y pruebas originales.
AR.js permanece en `labs/arjs/`, fuera del grafo de producción. Dependencias,
proyección, recursos, pruebas y pendientes: [guía vigente](22_aruco_tank_scanner.md).

## Reconocimiento/estabilidad RA (12.2.1, antecedente)

- `src/ar/trackingStability.ts`: tres confirmaciones, pérdida máxima 180 ms, suavizado
  de pose (70 ms), estados búsqueda/detectado/perdido; sin modificar reglas IoT.
- `cameraDiagnostics.ts`: perfiles 640/HD y allowlist de capacidades/settings; ningún
  identificador de cámara, fotograma, persistencia o cambio automático de enfoque.
- `session.ts`: procesa nuevos tiempos de video hasta 30 Hz, conserva confianza 0.6,
  aplica estado/suavizado y escala RA .6; métricas locales. 3D permanece sin esa escala.
- `TankViewer.tsx`/`viewer.css`: selectores, descargas, impresión, guía no interactiva,
  estados en texto y diagnóstico cerrado, con actualización solo al abrirlo.
- `tools/generate_ar_marker.py`: SVG binario nítido original y .patt de cuatro giros
  con biblioteca estándar. `public/ar-assets/aquasmart.*` y `print.html`; Hiro intacto.
- Pruebas nuevas de pose/tiempos, metadata privada y UI. Verificador Edge amplía los
  ensayos sintéticos a perfiles y patrón nuevo; no valida foco/cámara física.

Flujo: elección → Session propia → marcador seleccionado → TrackingStability → pose
suavizada; Overview actualiza agua independientemente. Límites, riesgo Axios y
protocolo físico de diez intentos: [guía vigente](20_ar_recognition_stability.md).

## Visor integrado por tanque (12.2 reorientada)

- `TankCard.tsx`: botón Visualización 3D; `Dashboard.tsx`: selección por ID y lazy/Suspense.
- `src/ar/TankViewer.tsx`: dialog nativo, foco/Escape, HUD de sensores/alertas del tanque,
  modo 3D/RA, errores saneados y propiedad de sesión. No fetch, reloj ni polling nuevo.
- `session.ts`: reutiliza el ciclo de vida previo; añade modo detallado, actualización
  de nivel sin recrear renderer, OrbitControls del propio Three.js, zoom/reset y resize.
- `tankScene.ts`: geometría detallada opcional, agua proporcional al porcentaje, dos
  tuberías y tres posiciones propuestas; nombres de piezas permiten ampliaciones futuras.
  No datos inventados: null oculta agua; clamp solo visual, sin alterar lectura/reglas.
- `viewer.css`: estilos acotados con variables semánticas, ambos temas y layout móvil.
- Nuevas pruebas TankViewer y geometría; se conservan las anteriores. Verificador Edge
  acepta modo integrado sobre una copia temporal: ratón, píxeles renderizados, cambio
  de nivel vía simulador real, regreso desde RA sintética y Escape. No cámara física.
- Se elimina override de Axios sin corregir el bundle: tres avisos altos visibles.

Flujo: App/polling existente → Dashboard → TankViewer → Session/escena. AR.js solo se
carga al activar cámara. Sin cambios backend, API o SQLite. Configuración, pruebas,
licencias, riesgo pendiente y pasos de laptop: [guía vigente](19_integrated_tank_viewer.md).

## Prueba independiente RA (12.2)

- `frontend/ar.html`: entrada Vite adicional con CSP de conexiones locales. `App.tsx`
  permanece intacto. `npm run ar` sirve en loopback 5183, sin arrancar backend.
- `src/ar/main.tsx`, `ArFeasibility.tsx`: montaje, tema, controles, mensajes y descarte
  de resultados obsoletos; no cámara automática. Detiene al ocultarse o salir.
- `src/ar/session.ts`: stream sin audio, AR.js diferido, listener getMarker propio,
  seguimiento acotado, cámara/canvas alineados y ownership de recursos pendientes/activos.
- `src/ar/tankScene.ts`: tres mallas compartidas RA/3D con relleno fijo ilustrativo;
  no sensores, reglas ni mediciones. `ar.css` está separado del dashboard.
- `public/ar-assets/`: patrón/calibración locales, marcador SVG derivado y licencias.
- `src/ar/*.test.*`: UI, errores, cancelación, eventos de seguimiento simulados y
  liberación. `tools/check-ar-browser.mjs`: Edge real aislado, render y tracking con
  stream sintético, cuatro anchos/ambos temas; no certifica cámara física.
- `vite.config.ts`: build multipágina conserva dashboard y añade ar.html. Versiones
  exactas y override transitivo en package.json/lock; no nuevas dependencias Python.

Flujo: clic → sesión propia → cámara sintética o física local → reconocimiento Hiro →
pose del tanque ilustrativo. Alternativa 3D comparte geometría y no pide permiso.
Sin conexión a FastAPI/SQLite: el módulo de datos queda para otra subfase autorizada.
Configuración, comandos USB, riesgo del Axios incrustado, licencias, pruebas y
aceptación pendiente del S22: [guía RA](18_ar_feasibility.md).

Antecedente de fase 11.4: integración continua y estabilidad operacional sobre `30417b0` (PR #13). Conserva frontend, SQLite, contratos y reglas IoT.

## Integración continua y procesos Windows (11.4)

- `.github/workflows/validation.yml`: un job Windows, PR hacia main, push main y manual;
  acciones oficiales fijadas a SHA, cachés de descargas, permisos de lectura.
- `backend/tools/run_ci.py`: suites completas y reportes obligatorios sin omisiones,
  HTTP real con puertos/datos temporales, cierre verificado, TypeScript y build.
- `windows_job.py`: encapsula APIs estándar Windows mediante ctypes; Jobs anónimos
  contienen descendientes, con cierre de handles como última contención.
- `service_host.py`: se une al Job antes de crear servicios; recibe START/STOP por stdin
  privado. Uvicorn recibe should_exit y espera solicitudes/lifespan pendientes.
- `vite_service.mjs`: reutiliza Vite instalado, abre el servidor y espera server.close().
- `demo_launcher.py`: mantiene BAT, ESTADO/ABRIR/DETENER; solicita parada de ambos
  servicios, espera 20 segundos, informa fallback forzado y verifica árboles/puertos.
  Los logs y caché Vite usan el directorio local; CI proporciona uno temporal aislado.
- `test_launcher_processes.py`: procesos nativos, reinicio, fallos parciales, BAT en ruta
  con espacios, reporte/foto pendientes, SQLite y árbol forzado sin afectar un proceso ajeno.
  `test_demo_launcher.py` cubre también dobles/errores/Ctrl+C; `test_ci_workflow.py`
  comprueba sintaxis JSON compatible con YAML, estructura y rechazo de pruebas omitidas.

Flujo: workflow → run_ci → pytest/generador → hosts privados + Vitest HTTP → cierre →
TypeScript/build. El Job exterior contiene incluso descendientes de pruebas fallidas.
No hay endpoint HTTP de apagado, nuevas dependencias ni acceso a la base personal.
Configuración, comandos, costos y límites: [CI](17_continuous_integration.md).
Colaboración: [CONTRIBUTING](../CONTRIBUTING.md). Operación: [lanzador](13_demo_launcher.md).
Se reutiliza la semilla original; las nuevas mediciones y alertas solo viven en memoria.
Guion, umbrales y limitaciones: [11_iot_demo.md](11_iot_demo.md). No se necesitan credenciales remotas.
Instalación, comandos y verificación visual: [README](../README.md).
Para el equipo y la presentación: [15_academic_delivery.md](15_academic_delivery.md).
Arquitectura consolidada vigente: [03_architecture.md](03_architecture.md).
Las decisiones y procedimientos remotos anteriores se conservan en
[10_monitoring_api.md](10_monitoring_api.md) y [09_supabase_setup.md](09_supabase_setup.md).

## Estructura y responsabilidades

### Estabilización backend 11.3

- `incident_routes.py`: guardas y streaming acotado; parsing y operaciones bloqueantes
  mediante el thread pool existente. No accede a `_lock`/`_data` del motor.
- `simulation.py`: métodos públicos de creación, consulta, foto y transición de reportes;
  Pillow antes del lock y serialización de cambios/caché dentro de él. El worker IoT
  ejecuta ticks en hilos sin cambiar las fórmulas, escenarios o límites.
- `incident_migrations.py` (nuevo): versiones 0/1 → 2, con tabla aditiva de idempotencia;
  `incident_storage.py`: transacción, restricción de claves y probe del archivo existente.
- `incident_reports.py`: hash del comando validado, replay antes de validaciones variables
  y límite; sin publicación en caché antes de COMMIT. El replay devuelve el detalle actual.
- `main.py`: arranque/parada síncronos delegados y encabezado opcional permitido en CORS;
  `routes.py`/`local_repository.py`: proceso, fuente y SQLite diferenciados.
- `frontend/src/api/monitoring.ts` y `ReportForm` en `IncidentPanel.tsx`: cambio mínimo
  para enviar UUID opcional y reutilizarlo al reintentar sin cambios tras perder respuesta.
  No cambia diseño ni guarda la clave fuera de la instancia del formulario.
- Pruebas nuevas: `test_backend_stabilization.py`, `test_report_idempotency.py` y
  `test_incident_migrations.py`; helper HTTP de persistencia admite encabezados opcionales.
  Frontend añade regresiones del formulario y una integración real de respuesta perdida.

Flujo: cuerpo validado en hilo → foto saneada sin lock → RLock → búsqueda de replay o
transacción reporte/foto/evento/clave → COMMIT → caché → respuesta. Migraciones de arranque,
contratos HTTP, recuperación y límites: [almacenamiento local](14_local_incident_storage.md).
No se incorporan dependencias, autenticación comercial o fuentes remotas. Los recuentos
de las fases siguientes se conservan como evidencia histórica, no pruebas de esta fase.

Validación 11.3 ejecutada: 278 pruebas backend (252 anteriores + 26 nuevas), 59 frontend
(55 unitarias y cuatro integraciones HTTP reales) y 15 del generador SQL, todas aprobadas.
TypeScript/Vite y `git diff --check` correctos. La nueva integración descarta la respuesta
de un POST realmente confirmado y reenvía desde React con la misma clave: persiste un solo
reporte con foto. Se verifican reinicios reales, rollback de migración/creación, carreras
HTTP y conexiones SQLite independientes. Permanece un aviso Starlette/HTTPX existente.
No se certifican carga comercial, varios workers, fallos físicos de disco ni reintentos
tras recargar la página; no se usaron datos personales o Supabase.

### Estabilización frontend 11.2

La rama `fix/frontend-stabilization` se creó desde main limpio. No cambia backend,
contratos, base de datos, dependencias ni diseño visible. Se conserva la contribución
del PR #11 y se corrige el ciclo de vida de su región viva.

- `Dashboard.tsx`: región `status` siempre montada, inicialmente vacía. Compara IDs
  activos con el conjunto anterior; anuncia solo altas posteriores, con gravedad,
  tanque y mensaje. Los registros iniciales no se presentan como alertas nuevas.
  Un hijo identificado permite insertar contenido aun si dos IDs tienen el mismo texto.
  El polling sin altas no modifica el anunciador; al cerrar/eliminar alertas se limpia
  su mensaje anterior. La lista visible conserva `ul/li`, sin emitir toda la lista.
- `SimulationPanel.tsx`: el contador sigue visible, sin aria-live. Una región estable
  contiene solo ejecución/pausa y escenario confirmado por FastAPI. El texto no cambia
  con cada ciclo; errores de consulta y del simulador conservan `role=alert`.
- `IncidentPanel.tsx`: estado explícito del detalle (carga/éxito/error), ligado al ID
  seleccionado. Un error termina la carga y, si existe, conserva el detalle anterior
  con advertencia; una respuesta correcta limpia el error. El polling reutiliza una
  petición en curso en vez de cancelarla cada dos segundos; timeout de ocho segundos.
  Cambio de selección/desmontaje cancela la lectura. Revisiones y selección vigente
  descartan respuestas/errores antiguos y lecturas anteriores a un cambio de estado.
  Los resultados de comandos anteriores no sustituyen el incidente seleccionado.
- `styles.css`: utilidad `sr-only`, disponible para lectores sin cambiar distribución.
  Las pruebas de los tres componentes cubren transiciones y mutaciones DOM, además
  de las integraciones HTTP existentes. No se prueba audio mediante jsdom.

Resultado ejecutado: 54 pruebas frontend aprobadas (51 unitarias y tres integraciones
HTTP reales), frente a 37 en la auditoría: 17 regresiones adicionales netas. TypeScript,
Vite y `git diff --check` correctos. Las integraciones usaron backend intacto, SQLite
nuevo y puerto 18091, sin tocar reportes del usuario. Edge sobre el build temporal
confirmó región vacía antes de la primera alerta, misma región después y al cerrar,
cero mutaciones de los anunciadores al actualizar ciclos sin novedades y ausencia de
overflow en ambos temas a 1440/768/390/360 px. No hubo excepciones JavaScript. La revisión
de navegador empleó fixtures sintéticos; se distingue de las integraciones HTTP reales.
No se ejecutó un lector de pantalla, por lo que queda pendiente validar salida audible.

Validación manual: con cero alertas, iniciar Normal y después Nivel bajo/Posible fuga;
revisar que solo las altas alimenten el anunciador. Los ciclos no deben modificar la
región de estado. Probar con un lector real inicio, pausa, escenario y errores. Simular
un fallo de GET del detalle en herramientas del navegador: terminar la carga, conservar
información previa si existe y recuperar sin error residual al restablecer la petición.
Cambiar rápidamente de incidente y comprobar que no aparece el detalle anterior.
La salida audible requiere NVDA/otro lector real; las comprobaciones DOM no la certifican.

### Capa visual experimental 10.1

`frontend/src/glass.css`, importado después de `styles.css` en `main.tsx`, contiene la
presentación experimental: superficies, blur acotado, distribución interna de tanques,
microinteracciones, scrollbars y movimiento decorativo. `theme.css` sigue siendo la única
paleta de colores. No hay carpetas, dependencias ni configuración de ejecución nuevas.
`SimulationPanel.tsx` expone `data-running` derivado de su estado existente y un punto
decorativo con `aria-hidden`; su prueba verifica inicio/pausa. CSS usa ese atributo
para actividad y reflejo del agua, conservando altura y valores accesibles del tanque.
La corrección posterior sustituye ese reflejo por `components/TankWater.tsx`: SVG
decorativo con dos curvas Bézier, degradado y clipPath único por tanque. `TankCard`
conserva el medidor accesible y pasa únicamente la medición. CSS desplaza horizontalmente
las capas en sentidos opuestos, con pausa ligada al atributo existente de simulación;
no hay actualizaciones React por fotograma ni nuevo polling. La transición vertical
representa la media `100 - porcentaje`, con amplitud reducida cerca de 0/100 y sin agua
si no existen muestras. `TankWater.test.tsx` cubre límites, altura e IDs independientes.
`HistoryChart.tsx` solo ajusta opacidad del relleno SVG; geometría y datos no cambian.

Flujo: estado recibido por HTTP → atributo de presentación → CSS; preferencia de tema
y almacenamiento siguen el diseño de fase 10. Pruebas: 33 frontend aprobadas, incluidas
tres integraciones reales aisladas; TypeScript/Vite correctos. No se modificó backend.
Evidencia, rendimiento medido, fallback y validación pendiente se centralizan en
[sistema de temas](16_visual_themes.md#fase-101-experimento-glassiot).


| Ubicación | Responsabilidad |
| --- | --- |
| AGENTS.md | Reglas de seguridad, colaboración, autorizaciones y commits. |
| README.md | Instalación reproducible, configuración, ejecución y pruebas. |
| .env.example | URL pública de FastAPI para Vite; sin secretos. |
| backend/.env.example | Selección explícita de fuente y referencias históricas del conector. No se carga automáticamente. |
| backend/app/main.py | FastAPI, lifespan del único worker de simulación, /health y CORS local GET/POST/PATCH. |
| backend/app/routes.py | Contratos GET y controles POST de simulación con guardas local/loopback/Origin. |
| backend/app/simulation.py | Estado único por proceso, reloj/ciclo, escenarios, pausa/reset, snapshots con RLock y memoria acotada. |
| backend/app/anomaly_rules.py | Umbrales configurables, histéresis, desequilibrio persistente y ausencia de comunicación. |
| backend/tests/test_simulation.py | Reglas, escenarios, límites y flujo completo hacia API/mapa con reloj controlado. |
| backend/app/demo_seed.py | Adaptación limitada de la semilla PostgreSQL a SQLite en memoria; tipado y verificación de 76 filas. |
| backend/app/local_repository.py | Proyección pública de un snapshot del simulador, últimas muestras e historial paginado. |
| backend/app/service.py | Resumen existente y estados/descripciones del mapa derivados de alertas e incidentes. |
| backend/app/schemas.py | Contratos Pydantic, UUID, fechas, unidades y exclusión de datos privados. |
| backend/app/config.py, database.py, repository.py | Conector y consultas PostgreSQL históricos; no se invocan desde las rutas actuales. |
| backend/tools/set_reader_password.py | Herramienta administrativa conservada y bloqueada por permisos de Supabase; no habilitar LOGIN ni retirar protecciones. |
| backend/tests/test_local_monitoring.py | Integración real de semilla → repositorio → servicio → HTTP local; privacidad y bloqueo remoto. |
| backend/tests/test_monitoring.py | Contratos, errores, token histórico y validación con dobles. |
| backend/tests/test_database.py, test_health.py | Conector aislado con dobles y salud/CORS. |
| backend/tests/test_set_reader_password.py | Guardas administrativas y diagnósticos con conexiones simuladas. |
| database/seeds/001_demo_data.sql | Fuente única de los datos sintéticos: no duplicar sus valores en la UI o un JSON manual. |
| database/migrations/, database/tests/ | Modelo PostgreSQL y 69 comprobaciones originales, sin modificaciones en esta fase. |
| database/supabase/, database/tools/ | Scripts/ejecutor e historial de validación remota; conservar confirmaciones locales bloqueadas. |
| frontend/src/main.tsx | Entrada React en StrictMode e importación de estilos. |
| frontend/src/App.tsx | Navegación adaptable y polling del resumen cada dos segundos, con cancelación y sin solapar peticiones. |
| frontend/src/api/monitoring.ts | Tipos del cliente y fetch a FastAPI; verifica JSON básico y fuente local. |
| frontend/src/components/Dashboard.tsx | Indicadores, tanques, sensores, alertas e incidentes; anunciador estable separado de la lista visible para altas de alertas. |
| frontend/src/components/HistoryChart.tsx | Selector de sensor, carga cancelable, gráfico SVG y tabla accesible de muestras. |
| frontend/src/components/Icon.tsx | Iconos SVG locales sin paquetes ni peticiones externas. |
| frontend/src/components/SimulationPanel.tsx | Escenarios, comandos iniciar/pausar/reset y explicación de reglas obtenidas del backend. |
| frontend/src/components/MapPanel.tsx | GET /monitoring/map, filtros, selección y lista funcional aun sin fondo cartográfico. |
| frontend/src/components/LeafletMap.tsx | Instancia Leaflet, marcadores, popups seguros, atribución y tolerancia a tileerror. |
| frontend/src/components/*.test.tsx | Pruebas de controles, filtros, estados, selección y Leaflet real en jsdom. |
| frontend/src/api/health.ts | Cliente de salud histórico, conservado; el dashboard consulta /monitoring. |
| frontend/src/styles.css | Paleta, composición, foco, estados y media queries de escritorio/tablet/teléfono. |
| frontend/src/App.test.tsx | Pruebas de UI con fetch simulado: datos, carga, errores, vacío, recuperación y navegación. |
| frontend/src/App.integration.test.tsx | React con fetch real a FastAPI cuando VITE_LIVE_TEST=true. |
| frontend/package.json, package-lock.json | Leaflet 1.9.4 y tipos fijados; instalar con npm ci. |
| documentation/04_development_roadmap.md | Prioridad vigente: demo interactiva local 06; Data API/Auth/RLS sigue aplazado. |

## Flujo de la aplicación

~~~mermaid
flowchart LR
    UI["React: App y Dashboard"] -->|"GET /monitoring/overview"| API["FastAPI: routes"]
    API --> SERVICE["MonitoringService"]
    SERVICE --> REPO["LocalMonitoringRepository"]
    SEED["Semilla SQL versionada"] --> MEMORY["SQLite en memoria"]
    MEMORY --> SIM["Simulation: copia en memoria"]
    SIM --> REPO
    WORKER["Worker único: ciclo 2 s"] --> SIM
    RULES["Reglas configurables"] --> SIM
    CONTROLS["SimulationPanel"] -->|"POST /monitoring/simulation"| API
    API --> SIM
    MAP["MapPanel y Leaflet"] -->|"GET /monitoring/map"| API
    REPO -->|"Filas públicas"| SERVICE
    SERVICE -->|"Modelos Pydantic"| UI
    CHART["HistoryChart"] -->|"GET /monitoring/sensors/id/readings"| API
    REPORT["IncidentPanel"] -->|"POST / PATCH / GET incidentes"| REPORT_API["incident_routes"]
    REPORT_API --> STORE["IncidentReports: memoria y JPEG saneado"]
    STORE --> SIM
~~~

1. AQUASMART_DATA_SOURCE=local selecciona explícitamente datos públicos sintéticos.
   Sin esa selección, no se habilita la demo. Las fuentes remotas aún responden 503.
2. demo_seed lee el archivo mediante una ruta relativa al módulo, independiente del
   directorio donde se invoque Python. SQLite y las funciones auxiliares ejecutan únicamente
   las expresiones conocidas de esta semilla en memoria; no se crea una base en disco.
3. Los dos triggers locales reproducen el evento inicial determinista y la proyección
   de estado/fecha de las incidencias. No se emulan todas las restricciones PostgreSQL,
   RLS ni Auth. Las 69 pruebas SQL remotas anteriores son evidencia distinta.
4. Se comprueban los conteos: 1 residencial, 3 sectores, 3 tanques, 9 sensores,
   48 lecturas, 3 incidencias, 6 eventos y 3 alertas. Esa base inmutable queda cacheada;
   Simulation la clona y reset la recupera. Las lecturas nuevas se limitan a 120 por sensor.
5. El repositorio proyecta solo campos de los contratos públicos y devuelve copias.
   incident_events no tiene proyección. Se excluyen autoría, metadatos de fotografías
   y alerts.evidence. Antes de simular se reutilizan 76 registros y solo 70 son legibles;
   durante la simulación crecen únicamente las colecciones acotadas de memoria.
6. El servicio reutiliza los cálculos existentes: tres tanques, nueve sensores,
   ocho con muestras, dos incidencias no resueltas y tres alertas activas.
   El motor separado AnomalyRules detecta anomalías sintéticas y Simulation deduplica/cierra
   alertas. telemetry_status distingue histórico, comunicación activa, en espera y ausencia.
7. App carga el resumen con fetch y AbortController; los cambios de intento cancelan
   solicitudes anteriores. El polling se programa dos segundos después de completar cada
   petición para evitar solapamientos. Solo el worker genera valores; si falla HTTP, conserva el
   resumen previo con un aviso; en el primer intento muestra carga o error sin inventar métricas.
8. HistoryChart obtiene el historial seleccionado y ordena cronológicamente la serie para
   dibujarla. Usa % para nivel y L/min para caudal; no mezcla unidades. Un historial vacío
   conserva un mensaje explícito, sin sustituir muestras por cero.
9. La interfaz muestra origen demostrativo y horas de Honduras (UTC−6). La semilla es del
   10 de diciembre; las lecturas generadas usan el reloj del simulador. origin diferencia
   historical/simulation y el gráfico prioriza las muestras nuevas para no mezclar días y segundos.
10. El mapa hereda advertencias/críticos de los sensores a tanques y sectores. Los incidentes
   abiertos/en progreso conservan su advertencia histórica. Sin mosaicos externos siguen
   funcionando marcadores y lista. No se descargan mapas offline.

## Configuración y seguridad

Consultar los comandos exactos del README. El backend escucha en 127.0.0.1 y el frontend
en el puerto 5173. CORS permite los dos orígenes locales existentes y expone
X-AquaSmart-Source para que React verifique local. No se utiliza VITE_ para secretos.

La excepción de autenticación solo aplica al valor exacto local y al repositorio sintético.
data_api, postgres y valores desconocidos se bloquean; AQUASMART_DB_ENABLED no permite
activar lecturas remotas desde las rutas. /health comprueba solo el proceso.
En local, /monitoring/database-health significa disponibilidad de fixtures, no de Supabase.
El token histórico se conserva para pruebas de denegación, no constituye Auth remoto.

Los colaboradores no necesitan credenciales administrativas ni cuentas Supabase para
trabajar localmente. Seguir [AGENTS.md](../AGENTS.md): ramas independientes, Pull Requests,
lectura de guías antes de editar y preservación del trabajo ajeno. Los .env reales,
.venv, node_modules, __pycache__, .pytest_cache y dist permanecen ignorados por Git.

El usuario reportó conexión administrativa con TLS y validación de marcador/rol, pero
la herramienta se detuvo al intentar cambiar log_statement con SQLSTATE 42501.
No se recibió una comprobación remota independiente de Codex. El aprovisionamiento queda
bloqueado y su historial se conserva; no quitar protecciones ni habilitar LOGIN.
La siguiente integración remota utilizará Data API + Auth + RLS y requiere autorización específica.
Los comandos de simulación solo modifican memoria y requieren loopback y Origin local permitido.
Usar un solo worker. No reutilizar estos controles sin autenticación en un despliegue público.

## Cómo modificar y verificar

- Datos: editar la semilla solo en una fase autorizada y reiniciar FastAPI; si se amplía
  su sintaxis, adaptar el cargador y sus pruebas. El adaptador no es un intérprete general de PostgreSQL.
- Contratos: revisar schemas.py, servicio, repositorio, tipos de monitoring.ts y pruebas.
- Presentación: App coordina carga/navegación; Dashboard presenta secciones y HistoryChart el historial.
- Estilos: media queries a 1190, 980, 720 y 440 px. En móvil se oculta la barra lateral,
  se abre con botón/overlay/Escape y se apilan paneles; la tabla conserva scroll interno.
- Gráfico: SVG y tabla de valores sin biblioteca; no se implementa todavía zoom o exportación.

Pruebas realmente ejecutadas en 05: 212 backend aprobadas; frontend 15 unitarias y
dos integraciones reales con FastAPI aprobadas (17 con VITE_LIVE_TEST=true);
compilación TypeScript/Vite correcta. Persiste una advertencia previa de Starlette/HTTPX.
La ejecución frontend normal omite explícitamente la integración si falta su variable.

La revisión visual no pudo ejecutarse: el navegador integrado terminó inesperadamente
en dos intentos y el runtime alternativo node_repl no encontró su kernel al iniciar,
incluso tras reiniciarlo. No hay evidencia visual de navegador ni validación en un teléfono
físico. La integración jsdom con fetch real no verifica CSS ni sustituye la revisión visual.
Seguir los pasos del README a 1440, 768, 390 y 360 px, incluyendo teclado, menú móvil,
unidades, ausencia de muestras, fallo del backend y recuperación.

## Funcionalidades implementadas y pendientes

Implementado: dashboard responsive, mapa Leaflet/OSM con filtros y selección, escenarios
IoT controlables, polling, historial, estado de comunicación, alertas por cuatro reglas,
deduplicación y memoria acotada. El flujo completo usa FastAPI y datos sintéticos.

Pendiente: Data API/Auth/RLS efectivos, conexión remota,
RA funcional a cargo de compañeros y despliegue. Docker permanece aplazado como mejora opcional. No se entrenó ML ni existe
integración oficial con Aguas de San Pedro. Esta fase no modifica datos o permisos remotos.

## Fase 06: reportes locales y seguimiento

Estructura añadida y responsabilidades:

- `backend/app/incident_reports.py`: comandos validados, imágenes verificadas y saneadas
  con Pillow 13.0.0, almacenamiento temporal acotado, asociación de alertas y transiciones.
- `backend/app/incident_routes.py`: POST de creación, GET detalle/foto y PATCH de estado,
  con guardas de fuente local/loopback/Origin y límite del cuerpo; errores no repiten fotos.
- `schemas.py`: extensión compatible de Incident y detalle con historial público limitado
  a estado/fecha. No expone identidad privada de reportantes ni objetos de almacenamiento.
- `simulation.py`: posee el almacén de reportes bajo su mismo RLock. Cada snapshot combina
  copia de telemetría con reportes/cambios de estado; reset no borra ese almacén.
- `frontend/src/components/IncidentPanel.tsx`: formulario y detalle, vista previa/cámara,
  ubicación mediante Leaflet o tanque y avance de estados vía FastAPI.
- `TankCard.tsx`: agua proporcional mediante CSS, estado, caudales de sensores y capacidad;
  transición con alternativa de movimiento reducido. No genera mediciones en frontend.
- `App.tsx`: mantiene contexto alerta→reporte y selección de detalle; polling existente.
  Dashboard y MapPanel ofrecen accesos a reportar/seguir sin duplicar datos.
- `backend/tests/test_incident_reporting.py`: imágenes sintéticas, límites, guardas, ciclo
  completo y conservación tras reset. `IncidentPanel.test.tsx`: borradores, ubicación y fotos;
  `App.integration.test.tsx`: flujo React→API real, foto, estados, mapa y conservación.

Flujo: formulario → JSON acotado (foto base64 opcional) → validación → saneamiento Pillow →
almacén en memoria → snapshot → servicio y modelos existentes → polling de dashboard/mapa.
La imagen se entrega aparte como JPEG con no-store; no viaja dentro de overview. Se eligió
JSON para no añadir multipart; Pillow es necesario para comprobar contenido real y eliminar
metadatos, tareas que no cubre validar la extensión. No se crean carpetas de fotos.

Configuración y comandos no cambian; reinstalar requirements-dev.txt por Pillow. Mantener
fuente explícita local, un worker y loopback. Detalles de contratos, límites y verificación
visual en [12_incident_demo.md](12_incident_demo.md), instalación en [README](../README.md).
Reportes/fotos y estados son funcionales pero efímeros; no constituyen almacenamiento remoto
ni un sistema de permisos listo para exposición pública. Resolver un incidente no cierra alertas.
No hay cambios en migraciones, semillas, permisos remotos o herramienta administrativa.

Verificación realizada en fase 06: 227 pruebas backend aprobadas; 20 frontend aprobadas
(17 unitarias y 3 integraciones con FastAPI local); TypeScript y build Vite correctos.
Tras ajustar la espera del estado Resuelto se repitió esa integración y pasó. La imagen
de integración se generó con Pillow; no se usaron fotos reales. Persiste la advertencia
previa de Starlette/HTTPX. La revisión visual automática sigue sin evidencia: el runtime
no pudo encontrar su kernel. Verificar manualmente con el guion de fase 06.
La suite incluye rechazo de PNG con checksum inválido sin propagar SyntaxError de Pillow.

## Fase 06.1: pulido de la demostración

- `frontend/src/measurementFormat.ts`: formato es-HN con máximo un decimal, aplicado a
  tanques, caudales, tabla de sensores y etiquetas/tabla del historial. Los datos, altura
  del agua, aria-valuenow y coordenadas del gráfico conservan precisión. No cambia reglas.
- `components/IncidentThumbnail.tsx`: miniatura con tamaño reservado, carga lazy y decoding
  async; no crea imágenes cuando no hay evidencia. Conserva el nodo durante polling y
  permite abrir el detalle. Ante fallo muestra un texto discreto; no reintenta en bucle.
  Reutiliza el JPEG saneado existente; no añade endpoints ni almacenamiento.
- `components/mapMarkerLayout.ts`: distribución determinista de iconos cercanos en píxeles,
  recalculada al cambiar zoom/filtros. LeafletMap conserva LatLng originales y dibuja líneas
  guía hasta los iconos desplazados. La lista permanece como alternativa de selección.
- `SimulationPanel.tsx` y estilos: selector/acciones en una fila cuando hay espacio, nota
  breve visible y explicación extendida dentro de reglas desplegables. No cambia simulación.
- `IncidentPanel.tsx`: controles de archivo accesibles con textos propios en español y
  captura opcional. La cámara sigue dependiendo del dispositivo. Formulario y seguimiento
  tienen espaciado interno consistente, sin aumentar la tipografía global.
- `styles.css`: miniaturas y controles; el agua y los caudales envuelven su contenido cuando
  las tarjetas son estrechas, corrigiendo el desbordamiento observado en tablet.

Se añaden pruebas de formato sin mutación, miniaturas, distribución de iconos y selección
Leaflet con líneas guía; App comprueba texto redondeado y meter preciso. No se modifican
backend, migraciones, semillas, credenciales, dependencias ni comandos de arranque.

Verificación 06.1: 27 pruebas frontend aprobadas (24 unitarias y tres integraciones
con FastAPI local); build TypeScript/Vite correcto. Se utilizó Edge headless instalado
como alternativa al navegador integrado que sigue sin kernel. Mediciones de ancho útil
y capturas a 1440, 768, 390 y 360 px: sin desbordamiento tras corregir las tarjetas de
tablet; menú móvil con apertura y Escape correctos, sin excepciones de JavaScript.
La cartografía externa se bloqueó durante esa revisión para comprobar el fallback.
No hay prueba en teléfono físico ni de cámara. Procedimiento y límites en
[12_incident_demo.md](12_incident_demo.md#pulido-visual-061). No se añadieron dependencias.

## Fase 07: instalación y ejecución portable

- `Iniciar-AquaSmart.bat`: entrada de doble clic; busca Python 3.13 mediante `py` o
  `python`, usa la carpeta del archivo y deja mensajes en español sin cambiar políticas.
- `Instalar-AquaSmart.bat`: delega al mismo punto de entrada con la acción install.
- `backend/tools/demo_launcher.py`: solo biblioteca estándar. Separa comprobaciones,
  instalación, bloqueo Windows por carpeta, sesión de procesos y consola de supervisión.
  No forma parte de la API ni se importa desde la aplicación.
- `backend/tests/test_demo_launcher.py`: versiones y dependencias, puertos, bloqueo,
  instalación sin sobrescribir configuración, precisión de argumentos, propiedad de
  procesos, limpieza de arranque fallido, Ctrl+C y errores saneados.
- `.aquasmart/`: bloqueo y salida local de servicios; ignorada por Git. No almacena datos
  de negocio, credenciales ni identificadores de proceso para terminación posterior.

Flujo: .bat → Python 3.13 → bloqueo → comprobar Node/npm y entorno → puertos libres →
Popen de Python/Uvicorn y Node/Vite → disponibilidad HTTP con fuente local → navegador
y consola. Ambos comandos usan rutas calculadas y listas de argumentos, sin shell para
servicios. Se fija loopback, modo local, API pública local y un worker; no hay reload.

Instalación independiente: crear .venv si falta → pip con versiones fijadas → npm ci →
compilar con API local configurada en el entorno del proceso → verificar dependencias.
No modifica .env existentes, semillas, migraciones, interfaz o contratos. No usa Supabase.
Una sesión activa bloquea la reinstalación y otro arranque. No se añadió dependencia.

La parada usa únicamente handles Popen propios; no busca PIDs por puerto, no adopta
servicios previos y no usa taskkill global. El cierre es explícito con DETENER y advertencia
de pérdida de reportes/fotos. Un servicio que falla no reinicia ni termina al otro.
Si se usa recuperación manual de frontend, se gestiona desde su terminal independiente.

Instalación para compañeros, consola, diagnóstico y recuperación en
[13_demo_launcher.md](13_demo_launcher.md). Conservar también la alternativa manual del README.

Verificaciones 07: 247 pruebas backend aprobadas, incluidas 20 nuevas del lanzador;
24 unitarias frontend y tres integraciones reales aprobadas. Instalador ejecutado tanto
reutilizando el entorno actual como desde cero en una copia temporal con espacios, sin
copiar .venv, node_modules o .env; compilación correcta. Los .bat arrancaron los dos
servicios, abrieron el navegador y permitieron DETENER y liberar puertos. Se comprobaron
rechazo de lanzador/instalador duplicados y puerto ocupado por otra copia, conservando
su servicio y un reporte sintético. Tras ajustar la configuración del build se repitieron
las 20 pruebas focalizadas. Los comandos manuales y las dependencias fijadas no cambian.

Una ejecución sin entrada interactiva cerró la sesión y causó rechazo de conexión en las
integraciones; estas se repitieron con consola visible y pasaron. Es comportamiento de
limpieza al recibir EOF, no un modo de arranque en segundo plano soportado. Quedan sin
prueba en otra computadora física, políticas corporativas, antivirus y desconexión real
de internet. Mensajes por versiones/dependencias ausentes se verificaron con dobles.

## Fase 07.1: jerarquía gráfica, sin cambios funcionales

`frontend/src/components/ModuleHeading.tsx` es un componente de presentación sin estado,
efectos o peticiones. Reutiliza Icon y panel-heading: icono, rótulo, h2 identificado,
descripción y espacio para los controles existentes. Lo utilizan Dashboard (tanques,
alertas, sensores e incidentes), HistoryChart, SimulationPanel, MapPanel e IncidentPanel.
Se conservan títulos, anclas, selectores, eventos y funciones de cada módulo.

`styles.css` concentra los estilos compartidos module-section/module-heading y dos
variables heredadas: `--module-accent` y `--module-tint`. Evita repetir estilos por panel.
Tanques/historial usan azul; simulación índigo suave; mapa verde azulado; sensores azul
grisáceo; alertas ocre suave e incidentes azul pizarra. La navegación activa sigue en azul,
con franja lateral y mayor contraste, sin cambiar cómo se determina el elemento activo.
Estos acentos identifican módulos, no estados. Las clases critical/warning/resolved,
marcadores del mapa, fotografías y reglas de simulación no se modificaron.

Los encabezados tienen fondo suave, borde superior y separación del contenido. Los
paneles se distinguen mediante márgenes y separadores; en móvil los controles envuelven
sin reducir el texto para forzar una fila. Se mantiene la identidad y se aumenta únicamente
la legibilidad de títulos/descripciones; no se añaden animaciones o degradados.

Verificación ejecutada: 24 pruebas frontend aprobadas; tres integraciones omitidas según
la configuración normal. TypeScript y compilación Vite correctos. No se ejecutaron pruebas
backend ni integraciones que restablecen la simulación: el alcance es visual y se conserva
la sesión. Los servidores estaban detenidos al iniciar la revisión; se abrió el lanzador
existente, sin modificarlo, para inspeccionar la aplicación.

Revisión con Edge headless instalado, perfil temporal y capturas fuera de Git: ocho
encabezados presentes a 1440, 768, 390 y 360 px, zoom y densidad a 1 (100 %), sin
desbordamiento horizontal de página ni excepciones JavaScript. Menú móvil abre y cierra
con Escape. Se inspeccionaron capturas de escritorio/tablet/móvil, tanques, historial,
alertas, sensores, mapa y reportes. El fondo OSM se bloqueó en esta revisión para comprobar
que la presentación sigue utilizable; no es una prueba de cámara física ni de otros navegadores.
No se añadieron dependencias ni se cambiaron API, negocio, almacenamiento o configuración.

## Fase 08: reportes persistentes, telemetría temporal

La persistencia actual reemplaza las limitaciones de memoria de los apartados históricos
06/07: lo confirmado en SQLite se recupera al reiniciar. No migra memoria de una sesión
anterior ni copia semillas. Mantener esa sesión abierta hasta que su responsable autorice cerrarla.

Estructura y responsabilidades añadidas:

- `backend/app/incident_storage.py`: ruta de datos, versión local 1, comprobación de integridad,
  carga tipada, SQL parametrizado y transacciones. Tablas reports (contrato JSON y JPEG BLOB)
  y events (estado/fecha por secuencia); no almacena lecturas, alertas ni filas semilla.
- `incident_reports.py`: mantiene validación, límite, relación sector/tanque/alerta y
  transiciones. Recibe el almacén, carga su caché al iniciar y la modifica después de COMMIT.
  Preserva el contexto de una alerta generada aunque desaparezca tras reiniciar IoT.
- `simulation.py`: sin cambios de dinámica. Su almacén de reportes ahora carga SQLite;
  snapshot sigue combinando copias de semilla/telemetría con reportes y estados nuevos.
- `main.py`: respuesta 503 saneada ante fallo de almacenamiento. No hay fallback a memoria
  ni reparación/borrado automáticos; fallo de apertura en lifespan impide iniciar el modo local.
- `schemas.py` y `routes.py`: capacidad aditiva incident_storage=sqlite en overview, sin
  cambiar los campos existentes. Detalle, fotografía, miniaturas y guardas de escritura siguen iguales.
- `frontend/src/api/monitoring.ts`, IncidentPanel y SimulationPanel: solo tipos/mensajes.
  El frontend distingue backend nuevo de backend antiguo sin prometer persistencia a este último.
  El diseño CSS y la jerarquía de 07.1 no cambian; los borradores continúan siendo temporales.
- `backend/tools/demo_launcher.py`: advertencias actualizadas para distinguir SQLite de
  telemetría y sesiones anteriores; no cambia cómo instala, arranca o detiene sus procesos.
- `backend/tests/conftest.py`: base temporal por prueba y limpieza del singleton, incluso
  para tests anteriores que instancian Simulation directamente. No toca la base de la demo.
- `test_incident_persistence.py`: recuperación de bytes/ubicación/estados/historial, cambios
  sobre semillas, procesos reales reiniciados, referencias a alertas desaparecidas y errores atómicos.

Flujo: petición loopback → validaciones/foto saneada → transacción SQLite → COMMIT → caché
bajo el RLock → respuesta pública → polling existente. Al iniciar: semilla original en
memoria + reportes/eventos cargados desde SQLite; IoT comienza pausado. No se usa ORM,
repositorio genérico, nuevas dependencias o migraciones PostgreSQL.

Configuración predeterminada `.aquasmart/incidents.sqlite3`, relativa al módulo/proyecto,
sin pedir credenciales. AQUASMART_LOCAL_DATA_DIR permite una instancia de prueba con
directorio exclusivo. Conexiones por operación, un worker/instancia por base; no compartir
el archivo entre procesos con cachés independientes. Datos locales sin cifrado: solo sintéticos.

Procedimientos vigentes, límites, respaldo y comandos para todas las pruebas aisladas:
[14_local_incident_storage.md](14_local_incident_storage.md). Los archivos .bat conservan
su uso y el instalador no borra los datos. Los resultados de las fases anteriores quedan
como evidencia histórica, no como descripción de la persistencia actual.

Resultado de fase 08: 252 backend y 28 frontend (25 unitarias + tres integraciones reales)
aprobadas; TypeScript/Vite correctos. Se reinició dos veces un proceso Uvicorn aislado,
recuperando foto byte a byte, campos, historial y estado; sin duplicación de semillas,
conservando reportes tras reset y descartando alertas/lecturas IoT generadas. Fallos reales
de transacción, bloqueo y bases inválidas se rechazaron explícitamente sin borrar datos.
No se cerró la sesión activa; las integraciones usaron puerto 8018 y SQLite temporal.
No se probaron corte eléctrico, disco físicamente lleno ni otra computadora. Persiste
la advertencia previa Starlette/HTTPX. No se modificó el CSS del diseño aprobado.

## Fase 09: evidencia de validación integral

La fase 10 posterior se describe en [sistema de temas](16_visual_themes.md).
Nuevos archivos en `frontend/src`: `theme.ts` valida/aplica preferencias; `useTheme.ts`
gestiona estado y eventos del sistema; `components/ThemeToggle.tsx` presenta el control;
`theme.css` centraliza la paleta y `theme.test.tsx` comprueba sus guardas y persistencia.
`main.tsx` inicializa el tema antes de montar React. `App.tsx` conserva sus módulos y
añade estado exclusivamente visual para el menú de escritorio. Los iconos, gráfico SVG,
guías/controles Leaflet y estilos existentes usan las variables semánticas. Fotografías
y coordenadas permanecen intactas. No hay variables de entorno nuevas ni dependencias.
Pruebas vigentes: 33 frontend aprobadas (30 unitarias y tres integraciones aisladas),
TypeScript/Vite correctos. Backend sin cambios; su evidencia de 252 pruebas sigue abajo.
Pendientes y validación manual del tema se centralizan en la guía enlazada.


Base: main limpio/actualizado con PR #6 y merge 0b32b9e; rama feat/final-demo-validation.
No se añadieron funciones, dependencias, cambios de diseño o módulos de aplicación.
Se corrigieron documentos que todavía describían persistencia solo en memoria y el
README dejó de recomendar integraciones sobre la sesión de presentación.

252 pruebas backend aprobadas con SQLite temporal por prueba, incluidas transacciones,
guardas, reglas, imágenes, reinicio de procesos y persistencia. 28 frontend aprobadas
(25 unitarias y tres integraciones reales contra un backend aislado). TypeScript y Vite
correctos; el build final del repositorio conserva la URL habitual 8000.

Se instaló desde cero una copia temporal del código versionado, sin .env, .venv,
node_modules o .aquasmart del usuario, en una ruta con espacios. Los BAT permanecieron
idénticos. Solo en esa copia se adaptaron puertos 8000/5173 a 18090/15190 y sus allowlists
CORS/Origin para mantener el aislamiento; no se añadió configuración de puertos al producto.
Instalar creó el entorno y compiló. Iniciar abrió ambos servicios y navegador; ESTADO,
rechazo de duplicados, DETENER y nueva apertura se comprobaron realmente.

Edge headless ejecutó el flujo de nivel bajo y posible fuga, desequilibrio persistente,
reporte desde alerta con PNG sintético, foto visible, avance de estados, mapa y reset.
El mismo reporte se recuperó tras reiniciar mediante BAT, con bytes/historial/ubicación
idénticos y tres incidencias semilla. Se revisaron capturas a 1440/768/390/360 px al 100 %:
sin desbordamiento horizontal de página, ocho encabezados, menú móvil y Escape correctos,
sin excepciones JavaScript. Mosaicos OSM desactivados durante automatización; no hubo
descargas masivas ni validación de disponibilidad del fondo externo.

pip check sin dependencias incompatibles, npm ls coherente y npm audit con cero avisos
en la consulta. Escaneo de patrones de alta confianza sobre archivos versionados y el
bundle/registros sintéticos aislados sin hallazgos; no se imprimieron posibles valores.
Esto no audita exhaustivamente CVE Python, historial Git ni posibles secretos arbitrarios.

Limitaciones y guion de cinco minutos, clasificación real/simulado/pendiente, viabilidad
técnica/económica y recuperación se consolidan en [la guía de entrega](15_academic_delivery.md).
La sesión y reportes del usuario no se utilizaron ni modificaron. No se ejecutaron SQL
remoto, commits, pushes, cambios de paquetes o nuevas funcionalidades.
