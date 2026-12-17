# AquaSmart

> Fase 12.5: flujo ilustrativo y diagnóstico compartidos por visor 3D y ArUco,
> inspección junto al modelo y suavizado acotado de pose. Corrección interna del
> balance de volumen sintético; contratos, reglas de detección y SQLite conservados.
> Sin dependencias nuevas. 522 pruebas aprobadas; validación física pendiente.
> [Responsabilidades, flujo, pruebas y limitaciones](documentation/25_final_academic_prototype.md).

Visor principal: Tanques -> Visualización 3D, sin cámara; Escanear tanque activa ArUco opcional, sin polling adicional.
Laboratorios independientes desde `frontend`: `npm.cmd run lab:aruco` (puerto 5184)
y `npm.cmd run lab:arjs` (5185). No requieren backend ni SQLite.
Distribuir exclusivamente `frontend/dist/`, nunca `dist-labs/`.

Prototipo académico colaborativo de gestión hídrica de CEUTEC Honduras, con persistencia local, diseño responsive y ejecución Windows. **Fase 12.5: finalización funcional y estabilización del prototipo**. Presupuesto objetivo: cero.

Portal informativo y estrategia académica de marketing: abre
http://127.0.0.1:5173/portal.html después de iniciar el proyecto. El portal conserva el
dashboard en `/` y presenta el segmento B2B y los canales como propuestas, no campañas
ejecutadas. La demo enlazada utiliza datos sintéticos.

Validación completa aislada en Windows, después de instalar dependencias:

~~~powershell
.\backend\.venv\Scripts\python.exe -B backend/tools/run_ci.py
~~~

Ejecuta suites completas, HTTP obligatorio, TypeScript y build sin utilizar la base
personal ni detener sus servicios. Ver [colaboración](CONTRIBUTING.md) y
[CI y protección de main](documentation/17_continuous_integration.md).
DETENER solicita cierre cooperativo antes del fallback forzado; las instancias ya
abiertas conservarán su lanzador anterior hasta un reinicio manual autorizado.

Incluye indicadores, niveles por tanque, historial por sensor, alertas e incidentes, navegación adaptable, actualización manual y estados de carga/error/vacío. El frontend obtiene los valores de FastAPI; no contiene indicadores fijos.

**Todo el contenido es sintético:** semilla histórica y nuevas mediciones del simulador local.
Las reglas detectan anomalías durante la simulación; no hay sensores físicos, IA entrenada
ni integración oficial con Aguas de San Pedro. La RA es experimental; la superposición
física y la autenticación remota siguen pendientes de validación/implementación.

Para la presentación: [guion y reglas de la demo](documentation/11_iot_demo.md).
**Para cualquier integrante:** [instalación, demostración de cinco minutos y recuperación](documentation/15_academic_delivery.md).
Reportes, límites, pruebas y flujo de presentación: [fase 06](documentation/12_incident_demo.md).
Incluye miniaturas con carga diferida, mediciones visibles de hasta un decimal y separación
visual de marcadores cercanos. Se conservan precisión original, coordenadas e identidad visual.
Los módulos tienen encabezados con icono y descripción, acentos suaves y separaciones
visibles. El menú activo utiliza azul; los colores de estados operativos conservan su significado.

La estabilización separa los anuncios de nuevas alertas de la lista visible y evita
anunciar cada ciclo IoT. El detalle de incidentes conserva información previa ante fallos
y limpia errores al recuperar. No requiere instalación adicional. Implementación, pruebas
y pasos de validación accesible: [guía del código](documentation/07_codebase_guide.md#estabilización-frontend-112).

La fase 11.3 mantiene el diseño y añade reintentos idempotentes de reportes, trabajo
bloqueante fuera del event loop y probes de salud diferenciados. **Respaldar SQLite con
la instancia cerrada antes del primer arranque:** la migración aditiva v1 → v2 conserva
reportes y fotos, pero el código antiguo no abre v2. No hay paquetes nuevos ni operaciones
en Supabase. Procedimiento y límites: [almacenamiento local](documentation/14_local_incident_storage.md).

## Clonar e instalar

En Windows, el camino recomendado es:

1. Instalar Python 3.13 con lanzador `py`, y Node.js >=24.13 y <25 con npm.
2. Clonar el repositorio con GitHub Desktop. No copiar `.venv`, `node_modules` ni `.env` de otro equipo.
3. Doble clic en **Instalar-AquaSmart.bat** una vez, con internet; esperar “Instalacion verificada”.
4. Doble clic en **Iniciar-AquaSmart.bat**. Abre el navegador cuando ambos servicios están listos.
5. Conservar la consola. Escribir `ESTADO`, `ABRIR` o `DETENER`; este último descarta la
   telemetría temporal. Los reportes, fotos e historial confirmados de fase 08 se conservan en SQLite.

No requiere administrador, activar el entorno, certificados, credenciales ni configurar `.env`.
El lanzador fija temporalmente el modo local y la URL de la API sin sobrescribir archivos privados.
Si los puertos están ocupados, no toca sus procesos. Instalación, recuperación y límites:
[guía del lanzador](documentation/13_demo_launcher.md).

Los siguientes comandos se conservan como alternativa manual:

Clonar con GitHub Desktop, abrir en VS Code y trabajar desde la raíz del repositorio.
Requisitos: Python 3.13, Node.js >=24.13 y <25, npm y Git. Los compañeros no necesitan Supabase, PostgreSQL, certificados ni credenciales administrativas. Docker está aplazado.

En PowerShell:

~~~powershell
py -3.13 -m venv backend/.venv
.\backend\.venv\Scripts\python.exe -m pip install -r backend/requirements-dev.txt
Set-Location frontend
npm.cmd ci
Set-Location ..
if (-not (Test-Path frontend/.env.local)) {
    Copy-Item .env.example frontend/.env.local
}
~~~

Si no está disponible el lanzador py, usar Python 3.13 instalado, por ejemplo python -m venv backend/.venv, después de comprobar su versión. No copiar rutas personales de otra computadora. Las versiones están fijadas en requirements-dev.txt y package-lock.json. Al actualizar ejecutar la instalación Python y npm.cmd ci. Fase 06 añade Pillow 13.0.0 para comprobar bytes, dimensiones y quitar metadatos de fotografías; no necesita servicios externos.

VITE_API_BASE_URL es una URL pública de FastAPI. La plantilla usa http://127.0.0.1:8000.
No poner contraseñas, tokens o claves de Supabase en variables VITE_.
No sobrescribir un .env.local existente; revisar privadamente la URL y reiniciar Vite si cambia.

## Iniciar en modo local

Terminal 1, desde la raíz:

~~~powershell
$env:AQUASMART_DATA_SOURCE = 'local'
.\backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --workers 1
~~~

Terminal 2, desde la raíz:

~~~powershell
Set-Location frontend
npm.cmd run dev
~~~

Abrir **http://127.0.0.1:5173**. Detener cada servidor con Ctrl+C.

No hace falta activar .venv, crear backend/.env ni cambiar la política de PowerShell.
El backend lee variables del proceso; no carga .env automáticamente. backend/.env.example
documenta la selección de fuente y conserva referencias históricas del conector bloqueado.

Solo el valor exacto AQUASMART_DATA_SOURCE=local habilita la demo sin autenticación.
Sin selección, el acceso está deshabilitado. data_api, postgres y valores desconocidos
no activan una fuente ni abren conexiones. AQUASMART_DB_ENABLED no habilita el conector
histórico desde las rutas. Escuchar únicamente en 127.0.0.1 durante el desarrollo local.

## Cómo funcionan los datos

FastAPI lee database/seeds/001_demo_data.sql mediante un adaptador limitado de SQLite
en memoria, incluido en Python. Reutiliza las 76 filas y los dos efectos de triggers
necesarios para proyectar el historial de incidentes. No copia valores a JSON ni crea
archivos de base de datos para las semillas. El almacén SQLite de reportes descrito abajo
es independiente. No ejecuta migraciones PostgreSQL ni certifica sus restricciones.

Las respuestas respetan los modelos públicos: 70 filas legibles, con seis eventos privados
excluidos. /overview devuelve ocho últimas lecturas; los historiales reúnen las 48 muestras.
La semilla se carga una vez por proceso. La simulación trabaja sobre una copia en memoria;
Restablecer recupera las mediciones originales y conserva reportes, fotos e historial.
Reiniciar FastAPI recupera lo confirmado en `.aquasmart/incidents.sqlite3`; mediciones y
alertas IoT generadas se descartan. No usar --reload ni varios workers durante la presentación.

El almacén utiliza sqlite3 de Python, sin dependencias nuevas. Solo guarda reportes nuevos,
JPEG procesados y eventos de estado; no duplica las 76 filas de la semilla. Se mantiene
el límite de 20 reportes, también entre reinicios. La base y sus auxiliares están ignorados
por Git. Guardado, respaldo, errores y pruebas aisladas: [almacenamiento local](documentation/14_local_incident_storage.md).

**Transición desde versiones anteriores:** no se migra automáticamente la memoria de un
backend ya iniciado. Si la interfaz indica “Sesión anterior”, no cierres esperando recuperar
sus reportes. “Guardado local” requiere que el backend actualizado confirme SQLite.
Usar un solo worker y una instancia de backend para compartir el escenario entre pestañas.

El servicio calcula el resumen existente y Pydantic define la respuesta. React consulta
/monitoring/overview y /monitoring/sensors/{sensor_id}/readings. El header
X-AquaSmart-Source: local identifica la fuente; el dashboard rechaza una fuente diferente.
El gráfico SVG no necesita bibliotecas adicionales y permite consultar los valores en tabla.

Comprobaciones manuales:

~~~powershell
Invoke-RestMethod http://127.0.0.1:8000/health
Invoke-RestMethod http://127.0.0.1:8000/monitoring/overview
~~~

Se esperan tres tanques, nueve sensores, ocho con muestras, tres alertas activas y dos
incidentes no resueltos. Los niveles finales son 15%, 65% y 65%, según la semilla.
Actualizar vuelve a consultar; el dashboard también hace polling cada dos segundos.
Solo el simulador de backend genera mediciones al iniciarlo, independientemente del navegador.
/health solo comprueba el proceso.
En modo local, /monitoring/database-health comprueba la fuente de fixtures, no Supabase.

## Pruebas y compilación

Desde la raíz:

~~~powershell
.\backend\.venv\Scripts\python.exe -B -m pytest -q -p no:cacheprovider backend/tests
Set-Location frontend
npm.cmd test
npm.cmd run build
~~~

La integración React/FastAPI **crea reportes persistentes y restablece telemetría**.
Nunca ejecutarla contra la sesión de presentación. Usar backend, puerto y base temporales
siguiendo [las instrucciones aisladas](documentation/14_local_incident_storage.md#pruebas-sin-cerrar-la-sesión-activa).

Sin VITE_LIVE_TEST la integración se omite explícitamente. Los tests unitarios usan
respuestas simuladas; la integración utiliza fetch real contra FastAPI, sin Supabase.

Resultados y limitaciones de revisión visual: [guía del código](documentation/07_codebase_guide.md).
La advertencia previa de Starlette/HTTPX no se resuelve instalando dependencias adicionales.

## Verificación visual manual

1. Abrir el dashboard con ambos servidores activos; comprobar identidad AquaSmart y aviso demostrativo.
2. Revisar escritorio (1440 px), tablet (768 px) y teléfono (390 y 360 px) en las herramientas del navegador.
3. En móvil, abrir/cerrar navegación y entrar a Simulación IoT, Mapa, Tanques, Sensores, Alertas e Incidentes.
4. Cambiar el selector del gráfico a nivel, caudal y al sensor del Tanque Demo 3 sin muestras.
5. Abrir Ver valores de las muestras y comprobar unidades y horas de Honduras.
6. Iniciar Normal, aplicar Nivel bajo, Posible fuga y Sin comunicación; observar los cambios, pausar y restablecer.
7. Detener FastAPI y pulsar Actualizar: debe aparecer un error y conservarse el último resumen.
8. Reiniciar FastAPI y actualizar; comprobar recuperación y navegación con teclado/foco visible.
9. Revisar filtros y selección del mapa; sin internet los marcadores y la lista siguen disponibles aunque falle el fondo.
10. Revisar que solo la tabla pueda desplazarse horizontalmente en pantallas estrechas.
11. Con zoom 100%, comprobar miniaturas → detalle, controles fotográficos en español y
    mediciones de hasta un decimal. En el mapa, las líneas unen iconos separados con su
    ubicación original. La revisión 06.1 con Edge headless no encontró desbordamientos
    en los cuatro tamaños; cámara física y disponibilidad de cartografía requieren prueba manual.

## Estado remoto y siguientes funcionalidades

El usuario confirmó migraciones y 76 registros en Supabase, además de conexión administrativa
autenticada con TLS. El aprovisionamiento del rol dedicado quedó **bloqueado por SQLSTATE
42501 al cambiar log_statement**. Conservar herramienta, protecciones e historial; no ejecutar
nuevos intentos ni habilitar LOGIN como parte de esta fase.

La siguiente integración será FastAPI → Data API con Auth y RLS, después de su autorización
específica. No está implementada. No se expone aquasmart ni se usan credenciales remotas
en la demo. RA funcional, integración remota y despliegue siguen pendientes; fotografías y seguimiento ya funcionan de forma persistente en modo local.
Docker permanece como mejora futura opcional.

## Colaboración y documentación

### Temas y navegación (fase 10)

La fase 10.1 experimenta con superficies de cristal casi opacas, fondo ambiental suave,
acentos menta/turquesa y tarjetas de tanques mejor distribuidas. El indicador y reflejo
decorativo del agua se animan solo durante la simulación activa, salvo movimiento reducido.
El nivel sigue representando la medición original. No requiere instalación adicional.
La corrección de agua utiliza dos olas SVG con movimiento opuesto: conservan su forma
al pausar y continúan al reanudar. Movimiento reducido las mantiene estáticas.
El desenfoque se omite en móvil y dispone de alternativa sólida en navegadores sin soporte.
La fase 10 integrada continúa como referencia hasta aprobar este experimento.

El botón de sol/luna del encabezado alterna los temas claro y oscuro. Antes de elegir,
se respeta la preferencia del sistema operativo, incluidos sus cambios. La selección
se guarda en `localStorage` de ese navegador y origen; no requiere credenciales ni
modifica los reportes. Si el almacenamiento está bloqueado, funciona durante la pestaña.
El botón de flecha contrae/expande el menú en escritorio; en teléfono se conserva
el menú móvil. La contracción se restablece al recargar.

La ejecución sigue siendo `Iniciar-AquaSmart.bat` desde la raíz en Windows.
Validación, implementación y limitaciones: [Sistema de temas](documentation/16_visual_themes.md).


Usar ramas independientes y Pull Requests revisados; cada agente debe leer AGENTS.md y
las guías pertinentes antes de modificar código. No versionar .env reales, certificados
personales, entornos ni resultados de build. El usuario realiza commits en GitHub Desktop;
los agentes no ejecutan commits ni pushes automáticamente.

- [Reglas permanentes](AGENTS.md)
- [Roadmap y autorizaciones](documentation/04_development_roadmap.md)
- [Guía del código y flujo actual](documentation/07_codebase_guide.md)
- [Modelo de datos](documentation/08_database_design.md)
- [Semillas y migraciones](database/README.md)
- [Evidencia de validación remota](documentation/09_supabase_setup.md)
- [Contratos de monitoreo e historial administrativo](documentation/10_monitoring_api.md)
- [Arquitectura e historial de decisiones](documentation/03_architecture.md)
