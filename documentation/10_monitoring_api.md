# API de monitoreo — fase 03.1

## Contratos vigentes: estabilización 11.3

Los apartados de fases 03–05 siguientes son historial. Actualmente hay reportes locales
persistentes y simulación funcional. GET `/health` sigue comprobando el proceso;
GET `/monitoring/source-health` añade salud de la fuente demostrativa;
GET `/monitoring/database-health` comprueba SQLite existente en vez de un ping vacío.
Las respuestas de salud exitosas conservan `{"status":"ok"}`; errores SQLite devuelven
503 saneado, sin rutas ni detalles del driver. Ningún probe abre conexiones remotas.

POST `/monitoring/incidents` admite `Idempotency-Key` UUID opcional, permitido en CORS
solo para los orígenes locales existentes. Repetición válida: 201, mismo recurso y estado
actual; contenido diferente: 409; clave inválida: 400. Sin clave se conserva el contrato
anterior. GET de detalle/foto y PATCH de estado no cambian. No se añaden campos a los
modelos públicos ni se exponen hashes/claves en las respuestas.
Semántica, compatibilidad y reintentos del cliente en [almacenamiento](14_local_incident_storage.md#idempotencia-de-creación).

## Estado vigente de fase 05

El monitoreo local ahora incluye mapa Leaflet, simulación IoT y reglas configurables.
Los GET anteriores se conservan; Reading/Alert añaden origin y Sensor añade telemetry_status.
MapPoint añade status y description; flow_imbalance es un código adicional solo local.
GET /monitoring/simulation consulta estado y POST controla start/pause/reset en memoria,
con selección local y guardas loopback/Origin. No se habilita escritura sobre las tablas
originales ni se conecta Supabase. El aprovisionamiento administrativo sigue bloqueado.
Ver [11_iot_demo.md](11_iot_demo.md) para contratos nuevos, umbrales y guion de presentación.
Los siguientes apartados conservan el historial de fases anteriores.

## Estado vigente: fase 04.1 local

El dashboard y el repositorio local están implementados. Seleccionar explícitamente
AQUASMART_DATA_SOURCE=local para usar la semilla original en memoria sin Supabase,
contraseñas, certificados o token de monitoreo. Los contratos públicos siguen vigentes;
X-AquaSmart-Source: local identifica la fuente y se expone por CORS al frontend.
/monitoring/database-health verifica fixtures locales, no la disponibilidad de Supabase.
La aplicación sigue siendo de solo lectura y los seis incident_events no se publican.
Para instalación y ejecución, seguir el [README](../README.md).

El usuario confirmó que la conexión administrativa, TLS, marcador y rol pasaban las guardas.
El cambio de contraseña se detuvo en registros-aplicacion, ajuste log_statement, SQLSTATE
42501. El aprovisionamiento directo queda bloqueado por permisos del proveedor. No continuar
con ese procedimiento ni quitar protecciones. La herramienta y el texto histórico de abajo
se conservan como evidencia, no como el siguiente procedimiento recomendado.

La futura fuente Data API requiere Auth y RLS propios antes de exponer datos. No está
implementada en 04.1: cualquier selección distinta de local bloquea el acceso a datos.
El conector Psycopg anterior permanece en el repositorio, sin invocarse desde las rutas.
No se habilitó LOGIN, modificó SQL validado ni ejecutó operación remota en esta fase.
Docker sigue aplazado. Los apartados siguientes describen el historial anterior.

## Estado y alcance

Implementación local preparada y probada con dobles de prueba. **No se ejecutó SQL remoto ni se validó una conexión real a Supabase en esta fase.** La validación anterior de 69 comprobaciones y 76 registros fue proporcionada por el usuario; se conserva en [09_supabase_setup.md](09_supabase_setup.md). No se reutilizan esos resultados como prueba de esta integración.

La API solo lee datos sintéticos de la residencial 10000000-0000-4000-8000-000000000001. No escribe, no simula sensores en tiempo real y no calcula anomalías nuevas. Las alertas son precalculadas. El frontend sigue consultando únicamente /health. Dashboard, mapa visual, fotos, IoT, RA, Docker y despliegue no se implementan aquí.

## Decisión técnica y flujo

Psycopg 3.3.10, psycopg-binary 3.3.10 y su dependencia tzdata 2026.6 se instalaron solo en backend/.venv y quedaron fijados en requirements-dev.txt. El wheel CPython 3.13/Windows incluye libpq; no hace falta PostgreSQL completo, compilador, Docker, Supabase CLI ni ORM. Se reutilizan FastAPI, Pydantic y Pytest. No se añade pool, cargador dotenv ni framework de repositorios.

[Compatibilidad e instalación de Psycopg](https://www.psycopg.org/install/). [Parámetros separados del SQL](https://www.psycopg.org/psycopg3/docs/basic/params.html). TLS usa verify-full y un archivo CA explícito: verifica cadena y nombre del servidor; nunca se reduce a require para superar errores. [Referencia PostgreSQL](https://www.postgresql.org/docs/17/libpq-connect.html).

```mermaid
flowchart LR
    CLIENT["Cliente local autorizado"] -->|"Bearer privado"| ROUTE["routes.py: validación HTTP"]
    ROUTE --> SERVICE["service.py: contratos y resumen"]
    SERVICE --> REPO["repository.py: SELECT parametrizado"]
    REPO --> DB["database.py: TLS y transacción READ ONLY"]
    ENV["config.py: entorno privado"] --> DB
    DB --> PG["Supabase: rol dedicado y RLS"]
    PG -->|"Filas sintéticas"| REPO
    REPO --> SERVICE
    SERVICE -->|"JSON tipado"| CLIENT
```

Una solicitud abre una conexión, inicia REPEATABLE READ READ ONLY y la cierra al salir, incluso ante errores. El resumen agrupado usa siete SELECT en la misma instantánea: catálogo, última lectura por sensor, incidencias demo y alertas. Evita una consulta por sensor. /overview reduce las solicitudes HTTP del futuro dashboard a una; los endpoints específicos reutilizan ese resumen por simplicidad y también hacen siete SELECT, un coste aceptado para esta demo pequeña. No hay caché ni sondeo automático.

## Endpoints y contratos

Todos son GET. /health conserva exactamente status=ok sin depender de PostgreSQL.

| Ruta | Contenido |
| --- | --- |
| /monitoring/overview | Resumen, sectores, tanques, sensores con última lectura, incidencias, alertas y puntos para mapa |
| /monitoring/summary | Residencial y cantidades, incidencias abiertas, alertas activas y última fecha medida |
| /monitoring/sectors | Sectores de la demo |
| /monitoring/tanks | Tanques, capacidad, coordenadas y código del futuro marcador |
| /monitoring/sensors | Sensores, tipo, rol, estado, unidad y última lectura o null |
| /monitoring/sensors/{sensor_id}/readings | Historial paginado por sensor |
| /monitoring/incidents | Incidencias demo sin autoría ni metadatos de fotografías |
| /monitoring/alerts | Alertas sintéticas; no expone evidence arbitrario |
| /monitoring/map | Puntos tipados residential/sector/tank/sensor/incident; no es un mapa visual |
| /monitoring/database-health | SELECT 1; disponibilidad de conexión, no certificación de permisos del dashboard |

Los modelos están en backend/app/schemas.py y el contrato OpenAPI se consulta localmente en /docs. UUID y fechas se serializan como texto ISO; valores numéricos como números JSON. Nivel en %, caudal en L/min y capacidad en m³, conforme al modelo aprobado. Última lectura significa la de mayor measured_at, no una medición en vivo. Un sensor sin muestras conserva latest_reading=null; no se inventa cero.

Historial: start/end opcionales ISO 8601 con zona horaria, límites inclusivos, start<=end; limit entre 1 y 200 (100 por defecto), offset entre 0 y 10000 (0 por defecto). Orden descendente por fecha/id. Se pide una fila adicional para has_more, sin calcular un total completo. Devuelve sensor_id, unit, items, limit, offset, has_more y data_source=synthetic. La paginación por offset no garantiza estabilidad entre solicitudes si posteriormente hay nuevas lecturas; aquí los fixtures son fijos.

Errores: 401 sin Bearer válido; 503 si falta token/configuración o falla PostgreSQL; 404 para residencial/sensor no visible; 422 para parámetros inválidos. Los errores operativos no incluyen mensajes del driver, host, usuario, contraseña ni trazas en la respuesta.

## Acceso local y secretos

Todas las rutas /monitoring exigen AQUASMART_MONITORING_TOKEN ASCII de al menos 32 caracteres. Es una barrera temporal de demo, no Supabase Auth, identidad por usuario ni autorización de producción. Generarlo aleatoriamente en un gestor de contraseñas; no reutilizar el ejemplo. El token nunca va en URLs, VITE_, Git, capturas ni informes. No habilitar logging de headers o depuración con secretos.

Escuchar solo en 127.0.0.1. No publicar este backend sin una fase de autenticación/autorización apropiada y revisión de despliegue. CORS permite Authorization solo para los dos orígenes locales existentes y GET; CORS por sí mismo no autentica.

La conexión está deshabilitada salvo AQUASMART_DB_ENABLED=true. No se comprueba la base al importar la aplicación ni al llamar /health. Configuración desde variables del proceso; no se carga .env automáticamente. Se acepta solo el rol dedicado y el proyecto autorizado: host directo db.edetpdjblacfooheyvsa.supabase.co o host de pooler *.pooler.supabase.com con usuario aquasmart_dashboard_reader.edetpdjblacfooheyvsa.

## Preparación manual: detenerse antes de ejecutar remotamente

**Este documento prepara los pasos; no autoriza su ejecución remota.** Solicitar primero revisión/autorización específica del SQL nuevo.

1. Revisar database/supabase/004_dashboard_reader.sql completo. Es independiente de las migraciones validadas y permanece bloqueado localmente. Cotejar proyecto aquasmart-validation y /project/edetpdjblacfooheyvsa en la URL del panel; el nombre o database=postgres no prueban identidad. Confirmar aquasmart fuera de esquemas expuestos.
2. Solo después de autorización, copiarlo completo a SQL Editor con rol postgres. En la copia del editor, cambiar únicamente confirmed_project_ref de RETYPE_PROJECT_REF_HERE a edetpdjblacfooheyvsa y confirmed_readonly_setup de false a true, una aparición de cada una. No cambiar el archivo local ni las demás guardas.
3. Ejecutar el archivo completo en una solicitud. Se espera READONLY_ROLE_PREPARED_NOLOGIN. Comprueba marcador/Run ID/69, conteos exactos de 76, RLS y ausencia de rol/políticas antes de crear nada. Bloquea las tablas brevemente para comprobar los conteos sin carreras; cualquier error anterior al COMMIT revierte rol, permisos y políticas. Si falla, conservar el error saneado y detenerse; no borrar rol, datos ni guardas para repetir.
4. El resultado esperado es un rol NOLOGIN, sin contraseña ni membresías, CONNECT, USAGE y SELECT solo en columnas requeridas de siete tablas. incident_events, reporter_id y columnas de fotos quedan excluidos; no hay permisos de escritura ni EXECUTE de funciones de dominio. Siete políticas SELECT específicas encadenan la residencial demo mediante RLS; incidencias limitadas a demo_seed y lecturas/alertas a simulated. No altera datos, permisos de anon/authenticated, Auth, Storage, Data API ni la marca de validación.
5. Verificar con 003_verify.sql, previa autorización de lectura: los mismos 76 registros, ocho RLS, ocho funciones y trece triggers. Ahora aparecerían siete políticas específicas del rol, cambio intencional respecto al cierre histórico sin políticas; anon/authenticated deben permanecer restringidos. No volver a ejecutar las suites originales, que requieren tablas vacías y ausencia de políticas.
6. **Paso separado pendiente:** establecer la contraseña con la herramienta interactiva descrita en «Herramienta local de contraseña» al final de este documento, solo tras autorización remota. No escribir contraseñas ni verificadores en SQL Editor. La herramienta conserva NOLOGIN; habilitar LOGIN es otra operación manual que requiere autorización. No usar postgres como credencial permanente de FastAPI.
7. En Connect copiar host/puerto reales del proyecto, sin adivinarlos por región. Para Windows con IPv4 usar shared pooler en modo sesión, puerto 5432, usuario aquasmart_dashboard_reader.edetpdjblacfooheyvsa; para conexión directa con IPv6 usar el host directo y usuario sin sufijo. No contratar IPv4. Obtener el certificado CA oficial correspondiente al endpoint y guardarlo fuera del repositorio. Si el certificado no valida, detenerse y revisar endpoint/CA; no rebajar TLS. [Conexiones oficiales](https://supabase.com/docs/guides/database/connecting-to-postgres), [roles y contraseñas](https://supabase.com/docs/guides/database/postgres/roles).
8. Desde la raíz, preparar el archivo privado sin sobrescribir uno existente:
```powershell
if (-not (Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
```
   Editar backend/.env localmente: host, puerto, usuario dedicado, contraseña, ruta absoluta de CA y token. No usar comillas de envoltura con el cargador siguiente; cada línea es NOMBRE=valor y se separa solo en el primer =. Mantener ENABLED=false hasta autorizar la comprobación remota.

Tras la autorización posterior de integración, cargar el archivo en **la terminal del backend**, sin imprimirlo:
```powershell
Get-Content backend/.env | ForEach-Object {
    if ($_ -match '^(AQUASMART_[A-Z0-9_]+)=(.*)$') {
        [Environment]::SetEnvironmentVariable($matches[1], $matches[2], 'Process')
    }
}
# Solo después de autorizar la prueba remota y preparar el rol:
$env:AQUASMART_DB_ENABLED = 'true'
Set-Location backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Desde otra terminal privada, leer el token sin eco y consultar manualmente, **solo tras autorización**:
```powershell
$monitoringCredential = Read-Host 'Token privado de monitoreo' -AsSecureString
$monitoringToken = [System.Net.NetworkCredential]::new('', $monitoringCredential).Password
$monitoringHeaders = @{ Authorization = 'Bearer ' + $monitoringToken }
Invoke-RestMethod http://127.0.0.1:8000/monitoring/database-health -Headers $monitoringHeaders
Invoke-RestMethod http://127.0.0.1:8000/monitoring/overview -Headers $monitoringHeaders
Remove-Variable monitoringToken, monitoringCredential, monitoringHeaders
```

Se esperaría status=ok y un resumen 1 residencial/3 sectores/3 tanques/9 sensores, 8 con lecturas; los demás campos dependen de los fixtures. Comprobar también rechazo sin token, historial, ausencia de campos privados y que ningún conteo persistente cambie. **Estos pasos no se ejecutaron.** SELECT 1 por sí solo no demuestra permisos de lectura/RLS; la prueba de /overview es necesaria.

## Pruebas locales y límites

Comandos desde la raíz:
```powershell
.\backend\.venv\Scripts\python.exe -m pytest -q backend/tests
.\backend\.venv\Scripts\python.exe -m pip check
```

Resultado real local: 48 aprobadas, 0 fallidas, 0 omitidas; incluye las tres pruebas originales de salud. Se prueban contratos con repositorio falso, token, UUID/fechas/límites, paginación, null de lecturas faltantes, privacidad de respuesta, errores 503, parámetros separados, TLS/timeouts y cierre de conexión en éxito/fallo. Las pruebas de monitoreo sustituyen el conector para impedir acceso remoto. pip check correcto. Persiste la advertencia previa Starlette/HTTPX del cliente de pruebas; no se instalaron paquetes adicionales para silenciarla.

El SQL nuevo solo recibió revisión estática; no se certifica su ejecución ni el comportamiento real de sus políticas en Supabase. También quedan pendientes CA/TLS real, credenciales/LOGIN, privilegios efectivos del proveedor (incluidos PUBLIC fuera del dominio), RLS bajo ese rol, latencia, errores de red y concurrencia real. default_transaction_read_only es defensa adicional, no reemplaza los permisos; un cliente puede cambiar ese valor, por eso se restringen tablas/columnas y funciones. No se conceden permisos nuevos en otros esquemas ni se modifican sus permisos PUBLIC.

El presupuesto objetivo sigue siendo cero; las herramientas usadas no requieren pago. No se certifican cuotas ilimitadas ni costos de un despliegue aún no realizado.

Para la defensa: explicar ruta HTTP → validación → servicio → SQL parametrizado → conexión TLS → RLS → respuesta tipada. Distinguir conexión real pendiente, pruebas simuladas locales, fixtures persistentes sintéticos y funcionalidades futuras. Esta guía ayuda a estudiar el código; no sustituye un ensayo de defensa ni implementa la futura guía completa de presentación.

## Registro final local y commit

Git inicial limpio en f752b6e. Este cierre deja nueve archivos modificados y once nuevos, todos dentro del alcance local de fase 03.1. Migraciones, semillas, suites SQL anteriores, generador, derivados y frontend permanecen intactos; hashes/manifiesto y bloqueos contrastados. El nuevo 004 también conserva ambas confirmaciones bloqueadas. Se revisaron 47 enlaces locales, sin enlaces rotos, patrones comunes de secretos ni .env reales entre archivos versionados/candidatos; no es una auditoría exhaustiva. git diff --check correcto.

Uvicorn arrancó temporalmente en 127.0.0.1:8001 con la conexión deshabilitada: /health devolvió 200 y status=ok; /monitoring/overview devolvió 503 al faltar configuración del token. Se detuvo el servidor. Es una prueba HTTP local de arranque y bloqueo, no integración PostgreSQL. No se repitieron frontend/build ni las 69 comprobaciones remotas: frontend y SQL validado no cambiaron. No se realizaron commits ni pushes.

Conviene registrar este conjunto funcional después de revisar el diff y antes de aplicar el rol remotamente o avanzar al dashboard. El commit incluye API, dependencias fijadas, pruebas, SQL bloqueado y documentación; no contiene credenciales.

Summary:
```text
feat: add protected read-only monitoring API
```

Description:
```text
Implementa configuración privada y conexión PostgreSQL con TLS verificado y tiempos de espera.
Agrega endpoints tipados de monitoreo e historial con consultas parametrizadas y acceso local protegido.
Prepara un rol de lectura con permisos mínimos y políticas RLS en un script independiente bloqueado.
Valida el backend con 48 pruebas locales sin Supabase y documenta la preparación manual pendiente.
```


## Herramienta local de contraseña — preparación de fase 03.2

Estado remoto reportado por el usuario: rol creado todavía NOLOGIN, siete políticas SELECT,
ocho tablas con RLS, sin escritura en AquaSmart, sin membresías ni acceso a tablas públicas;
incident_events restringida. TEMP permanece disponible por configuración predeterminada.
public.rls_auto_enable fue identificada como función event_trigger. Estos resultados son
evidencia del usuario, no una conexión independiente de Codex. No volver a ejecutar 004.

La herramienta [set_reader_password.py](../backend/tools/set_reader_password.py) usa
Psycopg/libpq existentes; no instala PostgreSQL, psql ni dependencias adicionales.
Es una operación administrativa manual, independiente de FastAPI. Importarla no conecta.
Solo cambia la contraseña del rol dedicado: no habilita LOGIN, no toca datos ni migraciones.

### Destino y guardas

El único host permitido es aws-2-us-east-1.pooler.supabase.com, confirmado por el usuario
desde Connect → Session Pooler. Se compara por igualdad exacta, sin aceptar otros hosts
del mismo dominio. El endpoint es compartido; la selección del proyecto depende también
del usuario postgres.edetpdjblacfooheyvsa y del marcador remoto completo.
Si Supabase cambia el endpoint, detenerse y revisar el nuevo valor antes de modificar la constante.

Exige puerto 5432, base postgres, TLS verify-full y archivo CA existente. El prompt admite
rutas relativas al directorio actual, ~ y comillas de envoltura; resuelve una ruta absoluta
localmente, sin guardar rutas personales en el repositorio.
Verifica current_user/session_user postgres, replicación origin, PostgreSQL 17,
propiedad del esquema y todos los campos del marcador que utiliza 004:
purpose, project_ref, validation_id, source_digest, validated_checks y last_run_id.
El marcador es una guarda administrativa, no una certificación criptográfica.
El certificado y la comparación del hostname proporcionan la verificación TLS.

Exige NOLOGIN, NOSUPERUSER, NOCREATEDB, NOCREATEROLE, NOINHERIT, NOREPLICATION,
NOBYPASSRLS, límite cinco, configuración restrictiva exacta y ninguna membresía concedida
al lector. Rechaza también concesiones del lector a terceros, salvo la administración de
postgres con ADMIN=true, INHERIT=false y SET=false que PostgreSQL 17 puede crear automáticamente.
Repite la guarda antes y después del cambio.
No sustituye la auditoría de grants/RLS ya realizada ni elimina TEMP.

### Contraseña y registros

Usar una terminal local interactiva, sin depurador, transcripción ni captura de variables.
getpass solicita la contraseña administrativa y dos veces la contraseña nueva sin eco;
si intenta degradarse a entrada visible, la herramienta se detiene.
La contraseña nueva debe ser aleatoria, ASCII y de al menos 32 caracteres.

libpq genera SCRAM-SHA-256 localmente con algoritmo explícito. La contraseña nueva
no se incorpora al SQL. ALTER ROLE no admite un parámetro de valor en esa posición:
se utiliza sql.Identifier y sql.Literal para enviar el verificador correctamente escapado.
Nunca imprimir/renderizar esa consulta ni consultar rolpassword.

Antes de generar y enviar el verificador, una transacción aplica y verifica:
registro de sentencias/errores, duraciones y muestreo, parámetros, estadísticas de
sentencias y fases, track_activities y pg_stat_statements. También protege pgAudit
(incluida auditoría de objetos) y auto_explain si sus ajustes están disponibles.
La lectura de los ajustes se repite inmediatamente antes de enviar el verificador.
Cualquier fallo de existencia, permiso o lectura impide enviarlo; no hay modo menos seguro.

Los ajustes requeridos existen en PostgreSQL 17; su autorización en Supabase sigue
pendiente de ejecución real. Las extensiones tienen ajustes propios.
La herramienta exige log_transaction_sample_rate=0 antes de BEGIN porque PostgreSQL
elige el muestreo al iniciar la transacción. No cambia ajustes globales para superar esta guarda.
set_config(..., true) limita las protecciones a la transacción y las restaura al finalizar.
Los errores e interrupciones muestran un mensaje fijo, etapa y categoría saneadas, y salida 1.
También pueden mostrar el nombre de un ajuste/campo y un SQLSTATE válido, nunca valores secretos.
Una desconexión durante COMMIT puede dejar resultado ambiguo: verificar antes de repetir.

Fuentes: [registros PostgreSQL 17](https://www.postgresql.org/docs/17/runtime-config-logging.html),
[pg_stat_statements 17](https://www.postgresql.org/docs/17/pgstatstatements.html),
[SCRAM en libpq](https://www.postgresql.org/docs/17/libpq-misc.html) y
[aprovisionamiento seguro Supabase](https://supabase.com/kb/troubleshooting/provisioning-credentials-without-log-exposure).

### Ejecución manual pendiente de autorización remota

Preparar: host oficial confirmado, certificado CA oficial fuera del repositorio,
contraseña administrativa disponible privadamente y contraseña nueva en un gestor.
No incluir secretos como argumentos, variables de shell, SQL Editor ni archivos de pruebas.
No hace falta cargar backend/.env para esta herramienta.

Desde la raíz del repositorio, solo después de autorizar la operación remota:

~~~powershell
.\backend\.venv\Scripts\python.exe -B backend\tools\set_reader_password.py
~~~

Ingresar host, ruta absoluta de CA, referencia edetpdjblacfooheyvsa y las contraseñas
en los prompts correspondientes. Se espera: Cambio confirmado. El rol permanece en NOLOGIN.
La herramienta termina sin habilitarlo ni guardar credenciales.
Comprobar administrativamente rolcanlogin=false, sin consultar el verificador.
LOGIN, configuración privada de FastAPI y pruebas reales de endpoints requieren autorización posterior.

### Verificación local y límites

Las pruebas de [test_set_reader_password.py](../backend/tests/test_set_reader_password.py)
utilizan contraseñas ficticias y dobles de conexión; una fixture bloquea psycopg.connect
salvo el doble explícito que inspecciona parámetros TLS. Cubren destino exacto, CA,
identidad, marcador completo, atributos/membresías/configuración, NOLOGIN, ajustes de
registro y sus fallos, degradación de getpass, errores saneados y reversión/restauración simuladas.
No certifican permisos reales del proveedor, ejecución SQL ni comportamiento de Supavisor.

Comando de pruebas desde la raíz:

~~~powershell
.\backend\.venv\Scripts\python.exe -B -m pytest -q -p no:cacheprovider backend/tests
~~~

La liberación de referencias no borra de forma segura strings/bytes de Python o memoria
de libpq. El verificador viaja al servidor por TLS; no se garantiza ausencia en volcados,
agentes de inspección ni telemetría no documentada del proveedor.
La contraseña administrativa se usa para autenticación y tampoco debe registrarse.
No ejecutar en un equipo o terminal que capture entradas secretas.
La herramienta no instala ni modifica extensiones, funciones o event triggers.

La conexión real y el dashboard siguen pendientes. Esta preparación no cierra la fase 03.2.

Resultado realmente ejecutado en esta preparación local: 135 pruebas backend aprobadas
(48 existentes y 87 nuevas), sin fallos; pip check sin dependencias rotas.
Persiste una advertencia previa de compatibilidad Starlette/HTTPX; no se añadieron
dependencias para silenciarla. No se ejecutó la herramienta con credenciales reales,
no hubo conexión a Supabase y no se verificó PostgreSQL remoto desde Codex.

### Diagnóstico del bloqueo y entrada en Windows (fase 03.2 en curso)

El usuario reportó un fallo después de introducir la contraseña administrativa, sin diagnóstico
detallado. Ese mensaje histórico no permite concluir que la contraseña fuera incorrecta ni
que se alcanzara la operación de cambio. La causa remota sigue sin determinarse.

Python 3.13.7 no incorpora echo_char en getpass; esa opción se agregó en Python 3.14.
Se conserva getpass sin eco por defecto. --show-asterisks utiliza una función pequeña de
consola Windows con msvcrt (biblioteca estándar), sin instalar dependencias. Muestra solo
asteriscos, admite retroceso y Ctrl+C para cancelar; no es un editor de línea completo.
Los asteriscos revelan la longitud aproximada. Si la consola no es interactiva, se bloquea.
La entrada vacía o con caracteres de control se rechaza; nunca se degrada a entrada visible.

Usar PowerShell dentro de Windows Terminal o la terminal integrada de VS Code, no la
Debug Console, IDLE ni entrada redirigida. Pegar una sola línea mediante Ctrl+Shift+V o el
menú Pegar de la terminal cuando el prompt de contraseña esté activo. Ctrl+V puede llegar
como carácter de control; si eso ocurre, cancelar y usar el menú. No incluir Enter en el
texto copiado ni pegar secretos en el prompt de PowerShell. El programa no lee el portapapeles.
Vaciar el portapapeles con el gestor de contraseñas al terminar. El pegado físico de cada
terminal queda pendiente de prueba manual; las pruebas automatizadas simulan teclas.

Desde la raíz, comprobar primero entrada y repetición con texto FICTICIO, sin conexión:

~~~powershell
.\backend\.venv\Scripts\python.exe -B backend\tools\set_reader_password.py --check-input --show-asterisks
~~~

Después, solo cuando se autorice la conexión remota, ejecutar el diagnóstico de lectura:

~~~powershell
.\backend\.venv\Scripts\python.exe -B backend\tools\set_reader_password.py --diagnose --show-asterisks
~~~

--diagnose solicita únicamente la contraseña administrativa para autenticar. Abre una
transacción READ ONLY y consulta identidad, marcador completo, rol y ajustes de registro.
No solicita contraseña nueva ni genera verificadores, y no ejecuta ALTER ROLE ni set_config.
No altera datos, privilegios, LOGIN o configuración persistente. Las lecturas pueden generar
registros/estadísticas normales del proveedor. No se aplica la supresión de registro en este modo.

Informa si cada ajuste coincide y si existe permiso SET declarado. Esto no demuestra que
los hooks administrativos de Supabase permitan realmente cambiarlo: solo el procedimiento
normal aplica y verifica esas protecciones antes de enviar el verificador. Un resultado de
diagnóstico sin errores tampoco prueba que FastAPI esté conectado.

Las etapas distinguen entrada, destino/CA, conexión, identidad, marcador, rol, muestreo,
aplicación/verificación de registros, generación SCRAM, cambio y confirmación transaccional.
Para errores de conexión, usa SQLSTATE cuando está disponible y coincidencias conservadoras
de mensajes internos para clasificar autenticación, TLS, conectividad o ruta del pooler.
Los textos originales no se imprimen. Si faltan evidencias se informa conexion-no-clasificada;
esa clasificación es orientativa, especialmente ante mensajes traducidos o envolturas del pooler.
Si falla un marcador, solo se muestra el nombre del campo; si falla un ajuste, solo su nombre.

Para continuar el cambio tras revisar el diagnóstico y autorizar la operación correspondiente:

~~~powershell
.\backend\.venv\Scripts\python.exe -B backend\tools\set_reader_password.py --show-asterisks
~~~

Omitir --show-asterisks mantiene getpass sin eco. No habilitar LOGIN en esta herramienta.
Compartir únicamente etapa, categoría, ajuste/campo y SQLSTATE saneados, nunca contraseñas,
verificadores, capturas de variables ni el mensaje bruto de Psycopg. Si falla durante cambio
o confirmación, verificar el estado administrativo antes de reintentar. No relajar TLS ni permisos.

Fuentes: [getpass de Python 3.13](https://docs.python.org/3.13/library/getpass.html),
[echo_char desde Python 3.14](https://docs.python.org/3.14/library/getpass.html) y
[errores Psycopg](https://www.psycopg.org/psycopg3/docs/api/errors.html).

Verificación de este ajuste: 112 pruebas específicas de test_set_reader_password.py aprobadas,
con credenciales ficticias y conexiones simuladas. Incluyen clasificación saneada de errores,
identificación del ajuste/campo fallido, diagnóstico sin mutaciones, lectura con asteriscos,
retroceso, cancelación, rechazo de controles y vaciado simulado de entrada pendiente.
No se repitieron la suite completa del backend, frontend ni comprobaciones remotas porque
no cambiaron sus componentes. No se probó manualmente una contraseña real o el pegado físico.

### Ajuste de la guarda del rol

El usuario confirmó conexión autenticada con TLS y fallo posterior en la etapa rol,
con los ocho atributos escalares previstos. El orden de ROLE_QUERY y los siete false
seguidos del límite 5 eran correctos. Psycopg devuelve bool/int y rolconfig como arreglo
de cadenas. El orden de rolconfig ya se ignoraba mediante set y los cinco valores esperados
coinciden con 004. Se conserva la comparación literal; no se atribuye un fallo de unidades
sin conocer los valores completos.

Discrepancia comprobada: 004 verifica pg_auth_members.member=lector, mientras la herramienta
contaba también roleid=lector sin excepciones. PostgreSQL 17 puede conceder automáticamente
ADMIN del rol creado a su creador no superusuario, con INHERIT=false y SET=false.
La guarda ahora permite exclusivamente esa concesión a postgres, sin aceptar otras
membresías inesperadas. La presencia de esa fila en el proyecto sigue pendiente de confirmación;
no se presenta como causa remota demostrada.
[Referencia PostgreSQL 17](https://www.postgresql.org/docs/17/role-attributes.html).

El diagnóstico informa atributo, esperado y observado saneados. Identifica configuraciones
ausentes/distintas y membresías inesperadas sin imprimir valores arbitrarios de rolconfig
ni nombres de parámetros adicionales. Rechaza tipos inesperados, duplicados y entradas extra.
No modifica permisos, datos, LOGIN ni el SQL original.

Verificación de este ajuste: 133 pruebas específicas aprobadas, sin conexiones remotas.
No se repitieron suites ajenas a la herramienta. Continuar con --diagnose y revisar el
atributo concreto antes de intentar el cambio de contraseña.
