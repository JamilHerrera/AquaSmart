# Persistencia local de incidentes — fases 08 y 11.3

## Qué se conserva

SQLite estándar de Python guarda en `.aquasmart/incidents.sqlite3`:

- Reportes creados localmente: título, descripción, categoría, sector/tanque, ubicación,
  fechas, identificador y mensaje de la alerta relacionada, aunque la alerta deje de existir.
- Fotografías JPEG procesadas como BLOB: mismo saneamiento, límites y endpoint de miniatura/detalle.
- Eventos nuevos de estado: Abierto → En progreso → Resuelto. Se conserva también el avance
  realizado sobre un incidente original, sin copiar sus datos de semilla a la base.

Las 76 filas originales se cargan de la semilla como antes; no se insertan en SQLite
persistente. Las tres incidencias originales se combinan con los reportes nuevos y sus
eventos guardados. No se duplican al reiniciar. Las 48 lecturas originales y las alertas
históricas vienen de la semilla; lecturas y alertas generadas por IoT son solo memoria.
Restablecer sigue recuperando telemetría original y conservando los reportes/estados.

El diseño de fase 07.1 no cambia. La API añade `incident_storage: "sqlite"` al resumen;
el frontend muestra “Guardado local” únicamente cuando recibe esa confirmación. Si recibe
el contrato anterior sin esa capacidad, avisa que es una sesión anterior en memoria.

La fase 11.3 migra automáticamente SQLite de versión 1 a 2 de forma aditiva al iniciar.
No recupera reportes anteriores que solo existían en memoria. **Antes del primer arranque
con esta versión, respaldar la base con esa instancia cerrada**, según el procedimiento
de abajo. No cerrar la sesión activa automáticamente para probar esta fase. Conservar lo
necesario antes de autorizar su cierre. HMR puede actualizar los textos del frontend sin
haber reiniciado el backend: por eso la interfaz comprueba la capacidad explícita.

## Almacenamiento y errores

`incident_storage.py` concentra SQLite; `incident_migrations.py` aplica el formato versión 2
(`PRAGMA user_version`). `reports` contiene JSON y el BLOB; `events` contiene ID,
secuencia, estado y fecha; `report_requests` relaciona una clave UUID única, el hash SHA-256
del contenido validado y un reporte mediante FK. Solo se añaden filas para clientes que
envían clave. Los seis eventos privados originales no se copian ni exponen.
El historial público sigue limitado a estado y fecha. Sin SQL dinámico a partir de entradas:
los valores usan parámetros. No se modifican migraciones PostgreSQL.

Una transacción `BEGIN IMMEDIATE` guarda reporte, foto, evento inicial y clave opcional;
otra agrega cada
cambio de estado. Solo después de COMMIT se actualiza la caché bajo el RLock existente.
SQLite verifica el límite y el estado esperado dentro de la transacción. No se publica
éxito antes de confirmar ni se reintentan escrituras automáticamente.

La caché se carga al arrancar y solo se actualiza con escrituras confirmadas de esa instancia.
Usar **un worker y un backend por base**; compartir el archivo entre procesos no sincroniza
sus cachés. No editar ni mover el archivo mientras la aplicación esté abierta. La ruta no
se recibe desde HTTP y las escrituras conservan modo local, loopback y Origin permitido.

Se utiliza journal estándar DELETE, sincronización FULL y espera de bloqueo de dos segundos.
Las conexiones/transacciones se cierran por operación. Reporte, foto y evento no se separan
en archivos: no hay fotografías huérfanas. La base, journals y otros auxiliares están
ignorados en Git. SQLite no cifra el contenido: usar únicamente datos sintéticos.

Ante bloqueo, permisos, fallo de disco o escritura fallida se devuelve 503 saneado; no se
actualiza la caché ni se sustituye la base por memoria u otro archivo. Se conserva el último
estado confirmado. Una base corrupta, con versión desconocida o datos ilegibles impide
iniciar el modo local. Si el archivo desaparece después de iniciar, una operación de
almacenamiento falla en vez de crearlo de nuevo. No se intenta reparar automáticamente.
Eliminar la base con la aplicación cerrada pierde sus datos; un siguiente arranque crea
un almacén nuevo, no recupera el anterior.

Límites conservados: 20 reportes en total, JPEG/PNG original ≤2 MiB, 4096 px por lado y 8 MP;
JPEG procesado ≤1 MiB y 1600 px. Resolver, restablecer o reiniciar no libera el límite de 20.
No se añadió borrado, archivado automático o sincronización remota. Al alcanzar el límite,
detenerse y conservar una copia cerrada antes de decidir cómo preparar otra demostración.

## Ejecución y respaldo

Los archivos Instalar-AquaSmart.bat e Iniciar-AquaSmart.bat funcionan sin cambios de uso.
No se requieren paquetes adicionales ni credenciales. El instalador no elimina `.aquasmart`.
DETENER conserva lo confirmado y descarta telemetría temporal; no cerrar en mitad de un envío.

Para respaldar: cerrar **esa instancia** mediante DETENER, comprobar que terminó y copiar
`incidents.sqlite3` a una ubicación privada fuera de Git. No copiar una base abierta con
journals activos mediante el explorador. Para restaurar, conservar primero la base actual
y colocar la copia en la misma ruta con el backend cerrado. No mezclar archivos de dos bases
ni publicar respaldos, fotografías o journals en GitHub.

La migración 1 → 2 crea únicamente `report_requests` y actualiza la versión en una sola
transacción de arranque. No reescribe JSON, fotografías, ubicaciones ni eventos existentes.
Si falla, se revierte también el DDL; una versión desconocida sigue rechazándose. Las
bases nuevas se inicializan directamente con ambas migraciones. No hay downgrade:
la versión anterior del código rechaza una base v2. Para volver atrás, conservar primero
la base v2 y los reportes nuevos; evaluar la restauración de una copia v1 con la instancia
cerrada. No alterar manualmente user_version ni borrar tablas para forzar compatibilidad.

## Idempotencia de creación

POST `/monitoring/incidents` acepta el encabezado opcional `Idempotency-Key: <UUID>`.
La clave no es una credencial ni concede acceso. Mantiene las guardas locales y Origin.
El hash se calcula sobre `ReportCreate.model_dump_json()` (campos normalizados por
Pydantic, valores predeterminados y base64 de la imagen original). No se almacena una
segunda copia de la imagen original: solo el hash y la fotografía ya saneada.

- Misma clave y contenido válido: 201 con el mismo ID y **detalle actual** del reporte;
  no agrega foto ni evento y no revierte cambios posteriores de estado.
- Misma clave con otro contenido válido: 409 saneado, sin revelar la clave o el hash.
- Clave malformada o repetida como encabezado: 400; JSON/imágenes inválidos conservan
  sus errores de validación. Sin clave se conserva el comportamiento anterior: cada
  creación válida es una operación nueva.
- El replay se consulta antes del límite de capacidad y de comprobar una alerta que
  puede haber desaparecido al restablecer. SQLite vuelve a comprobar la clave dentro
  de `BEGIN IMMEDIATE` antes de insertar, cerrando la carrera entre conexiones.
- Reporte, JPEG, evento y clave confirman o revierten juntos. No se reintentan escrituras
  automáticamente. Las claves sobreviven al reinicio y no expiran; hay como máximo una
  por reporte nuevo, dentro del límite de 20. Los reportes antiguos siguen sin clave.

El formulario conserva en memoria su último contenido enviado y UUID tras una respuesta
fallida/ambigua. Reenviar sin cambios reutiliza la clave; cambiar el contenido enviado
crea una operación nueva. Una confirmación correcta libera la clave. No se guarda en
localStorage ni se envía en consultas GET. **Recargar la página, cerrar la pestaña o
remontar el formulario pierde esa referencia**: no se promete deduplicación tras esos
casos ni para clientes antiguos sin clave. Actualizar backend y frontend juntos.
No es un protocolo de entrega exactamente una vez para telemetría ni múltiples servicios.

## Concurrencia y disponibilidad

Las rutas async solo mantienen lectura acotada del cuerpo en el event loop. Parsing,
Pydantic, Pillow, locks y SQLite se ejecutan mediante `run_in_threadpool` de Starlette,
dependencia existente de FastAPI. Los GET síncronos ya usan el thread pool de FastAPI.
El worker IoT y la inicialización/parada también delegan trabajo síncrono: no esperan
el RLock del simulador directamente dentro del event loop.

Las rutas usan métodos públicos de Simulation: creación, detalle, estado y foto. El orden
es Pillow sin lock → RLock del motor → transacción SQLite → COMMIT → caché. Cada operación
abre/usa/cierra su conexión en el mismo hilo, sin `check_same_thread=False` ni conexión
global compartida. Los probes de almacenamiento no adquieren después el lock del motor.
Esto reduce bloqueo del event loop; no elimina la serialización local ni la contención
SQLite y no autoriza varios workers/cachés sobre el mismo archivo.

| Comprobación | Significado |
| --- | --- |
| GET `/health` | Proceso respondiendo; conserva `{"status":"ok"}` independiente de la fuente |
| GET `/monitoring/source-health` | Fuente local cargada y estructura demostrativa disponible |
| GET `/monitoring/database-health` | Archivo existente, esquema v2, quick_check y adquisición de lock de escritura; 503 saneado si falla |

Los dos probes de monitoreo conservan la guarda de fuente/autorización existente y no
contactan Supabase. El probe SQLite hace rollback sin modificar datos ni crear archivos
faltantes; puede esperar hasta dos segundos por un lock. No prueba una escritura de
datos ni garantiza espacio futuro, permisos de journaling posteriores, salud física
del disco, recuperación ante corte eléctrico o disponibilidad remota. No debe ejecutarse
en polling de dos segundos por cliente: es una comprobación operacional bajo demanda.

## Capacidad: conservar el límite antes de ampliar

El máximo de 20 fue una guarda del prototipo para acotar disco, respuestas y caché de
fotografías. Solo los JPEG procesados pueden sumar hasta 20 MiB, más JSON, índices,
eventos y journal; no es una medición del tamaño exacto de la base. El procesamiento
simultáneo de imágenes y los cuerpos de solicitudes añaden memoria transitoria.
El thread pool tiene capacidad finita y no sustituye límites de admisión o una prueba
de carga. Resolver o reiniciar no libera cupos y un replay válido no consume otro.

Propuesta posterior: medir volumen/usuarios y objetivos de recuperación; consultar reportes
paginados y cargar fotos bajo demanda; definir retención/archivo con confirmación explícita;
ensayar respaldo/restauración fuera de Git y evaluar disco persistente/cuotas. Entonces
decidir el límite configurable y si se conserva SQLite con una instancia o se migra a
PostgreSQL. No basta aumentar la constante: la caché de un worker no se sincroniza con
otras y mantiene fotos en memoria. No se implementaron borrado, más workers ni servicios.

Predeterminado: ruta relativa al proyecto, independiente del directorio de la terminal.
Para pruebas se permite `AQUASMART_LOCAL_DATA_DIR`, que selecciona el directorio de datos
de una instancia. Usar una carpeta `.aquasmart` temporal exclusiva; no usarlo como fallback
para esconder un fallo de la base real. El archivo siempre se llama `incidents.sqlite3`.

## Pruebas sin cerrar la sesión activa

La fase 11.3 añade pruebas de migración v1 poblada (comparación exacta de JSON, JPEG y
eventos), DDL revertido al fallar y arranques concurrentes. Se prueban claves iguales y
distintas, capacidad completa, alerta desaparecida, fallo de inserción de clave,
solicitudes simultáneas, competencia entre conexiones y reintento tras reiniciar Uvicorn.
Bloqueos controlados de foto/SQLite/estado comprueban que el trabajo corre en otro hilo
y `/health` responde mientras está retenido. Los probes se prueban ante permiso denegado
simulado, error SQLite, archivo faltante, versión desconocida y lock real. No se afirmaron
mediciones de rendimiento a partir de esas pruebas de coordinación.

Resultado vigente: 278 backend, 59 frontend (cuatro integraciones HTTP reales) y 15 del
generador SQL aprobadas; TypeScript/Vite correctos. La integración de React pierde una
respuesta después del COMMIT real y reintenta conservando UUID y foto, sin duplicar.
Las pruebas usan bases temporales; no se abrió ni migró la base personal del usuario.

Toda la suite backend usa un `tmp_path/.aquasmart` diferente por prueba mediante conftest.
No reutiliza ni toca la base real. Incluye procesos Uvicorn en un puerto efímero: crear
reporte y foto desde una alerta generada, avanzar estados, cerrar y arrancar dos veces,
comparar bytes/ubicación/historial/referencia, verificar semillas sin duplicados y reset.
Además prueba transacciones abortadas, bloqueo, corrupción, versión incompatible y ruta
inválida, sin convertir errores en éxito o sobrescribir datos silenciosamente.

Desde la raíz:

~~~powershell
.\backend\.venv\Scripts\python.exe -B -m pytest -q -p no:cacheprovider backend/tests
~~~

Para integraciones frontend, terminal independiente desde la raíz (puerto 8018 libre):

~~~powershell
$taskDataRoot = Join-Path ([System.IO.Path]::GetTempPath()) ('AquaSmart-prueba-' + [guid]::NewGuid())
$env:AQUASMART_LOCAL_DATA_DIR = Join-Path $taskDataRoot '.aquasmart'
$env:AQUASMART_DATA_SOURCE = 'local'
.\backend\.venv\Scripts\python.exe -B -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8018 --workers 1 --no-access-log
~~~

En otra terminal, desde la raíz:

~~~powershell
Set-Location frontend
$env:VITE_API_BASE_URL = 'http://127.0.0.1:8018'
$env:VITE_LIVE_TEST = 'true'
npm.cmd test
npm.cmd run build
Remove-Item Env:VITE_LIVE_TEST
Remove-Item Env:VITE_API_BASE_URL
~~~

Detener con Ctrl+C **solo la instancia de prueba 8018**, conservando la misma variable de
directorio para volver a iniciarla si se desea revisar la recuperación. Los tests crean
reportes persistentes: no apuntarlos al backend de la presentación. Un build destinado
al uso habitual debe realizarse con la URL local habitual; el instalador ya la fija.
Las integraciones usan fetch real desde Node/jsdom sin Origin; no es una configuración
para servir un frontend alternativo en otro puerto. El navegador habitual conserva 5173/8000.

Validación manual después de autorizar la transición al backend actualizado: confirmar
“Guardado local”, crear un reporte sintético con foto, anotar ubicación y alerta, avanzar
a En progreso, usar DETENER y abrir de nuevo Iniciar-AquaSmart.bat. Comprobar foto, miniatura,
estado y eventos; resolver y repetir. Confirmar tres incidentes semilla más los creados,
sin duplicados, simulación pausada y reportes conservados al restablecer.

No se garantizan recuperación de un disco dañado, cifrado, concurrencia multiproceso ni
continuidad entre computadoras; son mejoras futuras, no requisitos de esta demostración.

## Resultado verificado de fase 08

252 pruebas backend aprobadas, incluidas cinco de persistencia/reinicio/fallos y las
validaciones anteriores de imágenes, permisos y límites. 28 pruebas frontend aprobadas:
25 unitarias y tres integraciones reales contra el puerto 8018 y una base temporal propia.
TypeScript y compilación Vite correctos. Persiste la advertencia previa de Starlette/HTTPX;
no se añadieron dependencias para silenciarla.

La prueba de procesos reinició dos veces una instancia aislada: conservó foto byte a byte,
ubicación, categoría, referencia/mensaje de alerta generada, estado resuelto e historial.
Las alertas IoT no reaparecieron tras reiniciar; las lecturas/alertas semilla conservaron
sus conteos y solo apareció un reporte adicional. Restablecer conservó el reporte.
También se verificaron cambios persistentes sobre un incidente semilla sin copiar su fila.

Los fallos de escritura se provocaron con transacciones abortadas y un bloqueo real de SQLite;
se comprobó 503, rollback y caché sin cambios incompletos. Se probaron archivo corrupto,
versión desconocida, archivo desaparecido y ruta inválida sin sobrescritura o fallback.
No se llenó el disco físico ni se probó recuperación tras corte eléctrico. La sesión
principal no se cerró, ni se generó su base real durante las pruebas. No hay evidencia
de migración de su memoria antigua; esa funcionalidad no se implementó.
