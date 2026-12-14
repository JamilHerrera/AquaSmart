# Lanzador local y recuperación de la demostración

Estado vigente desde fase 08: reportes, fotos e historial confirmados se guardan en SQLite;
telemetría y alertas IoT siguen temporales. Ver [almacenamiento local](14_local_incident_storage.md).
Los resultados de pruebas de fase 07 al final se conservan como registro histórico.

## Otra computadora Windows

Requisitos: Windows 11, Python 3.13 con lanzador `py` (o `python` 3.13 en PATH),
Node.js >=24.13 y <25 con npm. No requiere administrador, PostgreSQL, Supabase ni credenciales.

1. Clonar mediante GitHub Desktop y abrir el repositorio en una carpeta local. Se admiten
   espacios en la ruta. No ejecutar dentro de un ZIP ni copiar entornos de otra computadora.
2. Ejecutar **Instalar-AquaSmart.bat** con doble clic. Crea `backend/.venv` si falta,
   instala versiones fijadas en `requirements-dev.txt`, ejecuta `npm ci` y compila el frontend.
   La instalación requiere internet; no descarga Python o Node automáticamente.
3. Esperar el mensaje de instalación verificada. Si falla, leer el mensaje anterior y
   corregir la causa antes de repetir. No se borra ni reemplaza automáticamente un entorno roto.
4. Abrir **Iniciar-AquaSmart.bat**. Esperar hasta 45 segundos aproximadamente; ambos servicios
   deben responder y el backend debe declarar datos sintéticos de fuente local.
5. El navegador abre http://127.0.0.1:5173. Si no abre, usar esa dirección manualmente.
   Mantener la consola abierta; muestra comandos y avisa si termina un servicio.

También puede ejecutarse desde PowerShell en la raíz:

~~~powershell
.\Instalar-AquaSmart.bat
.\Iniciar-AquaSmart.bat
~~~

No se cambia ExecutionPolicy ni se activan entornos. El arranque no necesita `.env`:
inyecta `AQUASMART_DATA_SOURCE=local` y `VITE_API_BASE_URL=http://127.0.0.1:8000` solo en
los procesos hijos. No sobrescribe `.env.local`. La alternativa de dos terminales y su
configuración están en el [README](../README.md).

## Consola y propiedad de procesos

Desde fase 11.4, DETENER envía STOP por stdin privado a hosts propios. Uvicorn recibe
should_exit y completa solicitudes/lifespan; Vite ejecuta server.close(). Se esperan
hasta 20 segundos para ambos árboles. Solo se informa cierre gradual tras salida
correcta y árbol vacío. Si vence el plazo se informa **FORZADO**, se termina el Job
anónimo propio y se espera de forma acotada; los handles retenidos permiten el último
fallback del host. Nunca se buscan procesos por nombre/PID/puerto. Se verifican puertos
libres y se informa cualquier ocupante nuevo sin terminarlo.

Los descendientes entran en Job Objects antes de iniciar servicios. Cerrar la consola
abruptamente cierra los Jobs y contiene huérfanos, pero no garantiza completar solicitudes.
Un fallback puede interrumpir trabajo pendiente: comprobar resultados antes de reintentar.
No hay endpoint HTTP de apagado. Las instancias previas necesitan un reinicio manual
autorizado para adoptar el mecanismo. [Pruebas y límites de CI](17_continuous_integration.md).

- `ESTADO`: indica si los dos procesos propios siguen ejecutándose.
- `ABRIR`: vuelve a abrir el navegador sin reiniciar nada.
- `DETENER`: confirma detener sus procesos y descartar la telemetría temporal. Conserva
  reportes, fotos y estados confirmados en SQLite desde fase 08; no afecta la semilla SQL.
- Ctrl+C durante la sesión pide escribir DETENER; no cierra automáticamente los servicios.
  Cerrar la ventana con X, apagar Windows o perder la consola puede finalizar la sesión:
  no garantiza completar una solicitud pendiente. Una entrada estándar cerrada también
  termina la sesión, mostrando antes una advertencia.

Se guarda un bloqueo exclusivo por carpeta en `.aquasmart/launcher.lock`, mantenido por
Windows hasta salir. No es un PID reutilizable. Los puertos 8000/5173 se comprueban antes
del arranque. Un puerto ocupado provoca rechazo, sin adoptar ni detener al servidor existente.
El instalador también se bloquea mientras hay servicios en esos puertos: no reinstala
`node_modules` sobre una demostración activa.

El supervisor conserva los objetos Popen y sus handles de proceso; detiene únicamente esos
procesos, nunca usa `taskkill /IM`, búsquedas por nombre o terminación por puerto. Se ejecutan
Python/Uvicorn y Node/Vite directamente, sin shell intermedia para servicios, sin reload
y con un worker. Las rutas se resuelven desde el archivo y los comandos usan listas de
argumentos. No hay un administrador de procesos persistente ni servicios de Windows.

Si un servicio falla después del arranque, el otro se conserva y se avisa. **No se reinicia
automáticamente**. Los fallos durante el arranque limpian solo los procesos de ese intento.
Un cierre de FastAPI descarta telemetría, pero recupera los reportes SQLite al iniciar.
Esto no recupera la memoria de un backend anterior a fase 08: revisar “Guardado local”
frente a “Sesión anterior” antes de cerrar una sesión antigua.

## Recuperación rápida durante la presentación

| Situación | Acción |
| --- | --- |
| El navegador no abrió o se cerró | Escribir ABRIR o visitar 127.0.0.1:5173; no reiniciar backend. |
| Otro lanzador ya está activo | Usar su consola; no abrir más copias. |
| Puerto ocupado por servidor manual | Usar su consola. Si es anterior a fase 08, puede tener reportes solo en memoria: no cerrarlo sin conservar lo necesario y aceptar su pérdida. Nunca matar por nombre/puerto. |
| Falla frontend pero backend sigue vivo | No escribir DETENER si hay evidencia que conservar. Iniciar solo frontend mediante el comando manual del README, con VITE_API_BASE_URL apuntando a 127.0.0.1:8000. Su parada será desde esa terminal manual. |
| Falla backend | Conservar SQLite y revisar registros. Lo confirmado se recupera al iniciar si la base está sana. Si falla el almacenamiento, no borrar/recrear la base ni usar otra silenciosamente. La memoria anterior a fase 08 no se recupera. |
| No hay internet durante la demo | No reinstalar. Backend, interfaz, simulación y reportes siguen locales. OSM puede fallar: usar lista de elementos y ubicación por tanque. No se incluyen mapas offline. |
| Faltan Python/Node | Instalar las versiones del README y abrir una consola nueva. No intentar resolverlo cinco minutos antes de presentar. |
| Entorno incompleto o copiado | Cerrar sesiones con advertencia y ejecutar instalador. Si `.venv` está roto o fue movido, clonar en otra carpeta y reinstalar; no copiar el entorno anterior. |

Diagnóstico sin arrancar ni instalar (sin otro lanzador/instalador activo):

~~~powershell
py -3.13 backend/tools/demo_launcher.py check
~~~

Si se usa la recuperación manual de frontend, no iniciar después el lanzador sobre ese
puerto. Para volver al flujo normal, cerrar esa terminal y usar DETENER en la consola
original, aceptando descartar telemetría temporal. Revisar antes si es un backend antiguo.

Para recuperar solo frontend desde la raíz, en otra terminal:

~~~powershell
$env:VITE_API_BASE_URL = 'http://127.0.0.1:8000'
Set-Location frontend
npm.cmd run dev
~~~

Antes de presentar: instalar con internet, ensayar el [flujo académico](12_incident_demo.md),
llevar una fotografía sintética JPEG/PNG pequeña y comprobar la alternativa sin cartografía.
No actualizar paquetes, cambiar versiones ni usar --reload durante la presentación.

## Registros y límites

`.aquasmart/backend.log` y `frontend.log` capturan salida local y se reemplazan en el
siguiente intento de arranque; la carpeta completa está ignorada por Git. No se registran
cuerpos HTTP desde el lanzador y Uvicorn no genera access log. Revisar privadamente los
registros antes de compartirlos; una excepción puede contener rutas locales. No son un
almacén de reportes ni fotografías. No modificar Supabase para resolver un fallo local.

Los servicios escuchan solo en 127.0.0.1. Este mecanismo no publica la demo, no configura
firewall, no implementa autenticación remota y no permite acceso directo desde otro teléfono.
Docker, RA e integración remota quedan pendientes. SQLite ya proporciona persistencia local.

## Evidencia de fase 07 y comprobaciones pendientes

- Main se comprobó limpio y actualizado con fase 06.1 integrada en daeaf77 (PR #3).
  Trabajo local en `feat/demo-launcher`, sin commits ni pushes automáticos.
- 247 pruebas backend aprobadas, incluidas 20 del lanzador. Frontend: 24 unitarias y tres
  integraciones React/FastAPI aprobadas. Build correcto en instalación existente y nueva.
- Se ejecutaron realmente ambos .bat en esta computadora Windows. La segunda instalación
  usó una copia temporal con espacios en la ruta, sin entornos, node_modules o .env privados:
  creó el entorno, instaló paquetes y arrancó ambos servicios. No es una prueba en otro equipo físico.
- Se rechazó un segundo lanzador, un instalador sobre sesión activa y el arranque desde
  otra copia con puertos ocupados. Un reporte sintético permaneció disponible tras el rechazo.
- DETENER cerró la sesión propia y liberó 8000/5173. No se detuvieron procesos por nombre
  o puerto. /health respondió ok y la fuente del resumen fue local; Vite respondió HTTP 200.
- La ejecución automatizada sin stdin interactivo recibió EOF, limpió su sesión y provocó
  una corrida de integración con conexión rechazada. Las tres integraciones se repitieron
  con consola visible y pasaron. No usar pipes/entrada cerrada para mantener la demo.
- Faltantes de Python/Node, versiones incorrectas, dependencias y arranque fallido se
  cubrieron con dobles; no se desinstalaron herramientas para simular una computadora nueva.
- No se desconectó físicamente la red en esta fase ni se probaron otros antivirus/políticas
  de Windows. El fallback de mapas se comprobó en 06.1 bloqueando mosaicos; no hay mapa offline.

Antes del commit: revisar Git y ausencia de archivos privados; después, commit manual,
publicar rama, abrir PR, revisar, fusionar y actualizar main antes de otra fase.
