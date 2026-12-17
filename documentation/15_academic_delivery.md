# Entrega académica de AquaSmart

## Qué presentar

Prototipo académico local de CEUTEC Honduras para monitorear una residencial sintética,
detectar señales de anomalía mediante reglas y dar seguimiento a incidentes con evidencia.
La interfaz, API, mapa interactivo, fotografías y persistencia funcionan; las mediciones
y ubicaciones son demostrativas. No hay integración oficial con Aguas de San Pedro,
sensores físicos, IA entrenada ni confirmación automática de fugas.

Esta guía es el punto de entrada del equipo. Arquitectura actual en
[03_architecture.md](03_architecture.md), responsabilidades por archivo en
[07_codebase_guide.md](07_codebase_guide.md), umbrales en [11_iot_demo.md](11_iot_demo.md),
consola/recuperación en [13_demo_launcher.md](13_demo_launcher.md) y respaldo SQLite en
[14_local_incident_storage.md](14_local_incident_storage.md). Los documentos remotos y
apartados de fases anteriores son historial/propuestas; no representan integración activa.

## Instalar y ejecutar — cualquier integrante

1. Instalar Python 3.13 con `py`, Node.js >=24.13 y <25 con npm y GitHub Desktop.
2. Clonar el proyecto, actualizar main con los PR integrados y abrir una carpeta local.
   No copiar `.venv`, `node_modules`, `.env`, `.aquasmart` o datos de otro compañero.
3. Con internet, doble clic en **Instalar-AquaSmart.bat**. Esperar “Instalacion verificada”.
   No requiere administrador ni cambia ExecutionPolicy; no instala Python o Node por sí mismo.
4. Doble clic en **Iniciar-AquaSmart.bat**. Abre http://127.0.0.1:5173 cuando FastAPI y Vite
   están disponibles. No cerrar la consola. Si no abre el navegador, usar `ABRIR` o la URL.
5. Confirmar “Modo demostrativo” y “Guardado local”. Usar `ESTADO` para revisar procesos;
   `DETENER` cierra únicamente los procesos propios y conserva lo confirmado en SQLite.

No se necesitan cuentas de Supabase, contraseñas, certificados ni configuración `.env`.
Los ejemplos manuales se conservan en el README. Cada computadora tiene sus propios
reportes locales; no hay sincronización entre compañeros. Mantener un backend y un worker
por base. No exponer el puerto a internet ni cambiar el host a 0.0.0.0.

## Portal y mercadeo digital

Con la demo iniciada, abrir `http://127.0.0.1:5173/portal.html`. El portal es una página
informativa dentro del mismo frontend; `/` permanece como dashboard. El CTA “Explorar la
demo local” lleva a ese dashboard y el enlace “Acerca de AquaSmart” permite volver al portal.
No hay formulario de contacto ni recolección de datos personales; un canal comercial oficial
debe definirse antes de publicar una solicitud real de información.

La estrategia toma como **segmento propuesto**, todavía por validar, a administradores,
juntas de condominios y gestores inmobiliarios de residenciales urbanas, inicialmente en
San Pedro Sula y el Valle de Sula. Posiciona AquaSmart como prototipo local que reúne una
vista demostrativa de tanques, reglas explicables y seguimiento de reportes. Los beneficios
describen la experiencia disponible, no ahorros, prevención ni ROI comprobados.

Canales y acciones presentados como propuesta: contenido/SEO orgánico, publicaciones
profesionales en LinkedIn, piezas educativas en Facebook/Instagram y seguimiento por
WhatsApp/correo con consentimiento. Publicidad pagada, CRM y analítica no están activados;
cualquier gasto o integración requiere autorización. El flujo recomendado para evaluar
interés es contenido → demostración → entrevistas; un piloto real sería posterior a la
validación técnica y comercial. Las métricas del avance académico son hipótesis, no
resultados. No presentar la simulación como telemetría ni como IA entrenada.

## Preparar el ensayo antes de la presentación

- Instalar y ensayar con anticipación; no actualizar paquetes durante la exposición.
- Llevar una imagen sintética pequeña JPEG/PNG (por ejemplo, un dibujo propio creado en
  Paint), sin personas o datos reales. Original ≤2 MiB, máximo 4096 px por lado y 8 MP.
- Respaldar `incidents.sqlite3` con **su instancia cerrada** antes de cambios importantes.
  No borrar la base para reiniciar una demostración. Confirmar capacidad: máximo 20 reportes
  persistentes; resolver o reiniciar no libera ese límite.
- Si hay una sesión anterior sin “Guardado local”, sus datos pueden existir solo en memoria.
  No cerrarla ni prometer recuperarlos sin revisar y obtener autorización de su responsable.
- Probar el proyector y zoom 100 %. El menú se convierte en desplegable en pantallas estrechas.
- Dejar el servidor listo antes del cronómetro. La guía de cinco minutos es un plan de
  exposición; el ensayo humano cronometrado queda a cargo del equipo.

## Demostración práctica — cinco minutos

| Tiempo | Acción visible | Explicación breve |
| --- | --- | --- |
| 0:00–0:30 | Dashboard y tres tanques | Problema académico, datos sintéticos y modo local. Diferenciar los datos históricos de los nuevos. |
| 0:30–1:10 | Iniciar Normal, seleccionar Posible fuga y Aplicar escenario | El backend genera lecturas; el escenario fija condiciones demostrativas. Observar caudales y seleccionar el sensor de salida del tanque 2 en el historial. |
| 1:10–1:50 | Alertas y mapa | La salida elevada y el desequilibrio durante tres ciclos provocan advertencias. Localizar el tanque; es una sospecha que requiere inspección humana. |
| 1:50–3:00 | Reportar desde la alerta | Se conserva tanque/sector/ubicación. Completar título y descripción, adjuntar imagen sintética, ver la vista previa y crear. Mostrar miniatura y detalle. |
| 3:00–3:45 | Marcar En progreso y Resuelto | Mostrar historial y actualización del contador y marcador del incidente. Resolver el reporte no repara el tanque ni cierra una alerta de sensor. |
| 3:45–4:35 | Pausar, esperar; Restablecer, esperar; DETENER y abrir de nuevo | Telemetría vuelve a la semilla; reportes permanecen. Tras reiniciar, buscar el reporte y comprobar foto, ubicación e historial. Si el arranque tarda, explicar y usar evidencia del ensayo sin presentarla como ejecución en vivo. |
| 4:35–5:00 | Resumen y pendientes | Funciona localmente y sin cuota de alojamiento. Siguiente trabajo: RA de compañeros, sensores reales e integración remota autenticada bajo nueva autorización. |

No pulsar varios controles de simulación mientras están deshabilitados: esperar su respuesta.
Para una segunda pasada usar Pausar/Restablecer; no borrar SQLite ni reinstalar. Se puede
mostrar Nivel bajo o Sin comunicación en preguntas posteriores, sin alargar el guion principal.

## Plan de recuperación

| Fallo | Respuesta segura |
| --- | --- |
| Sin internet / fondo OSM no carga | Continuar con marcadores/lista local y ubicación por tanque. No reinstalar ni descargar mapas masivamente. |
| Navegador cerrado | `ABRIR` en la consola o visitar la URL; no reiniciar backend por esto. |
| Puerto ocupado | Buscar la consola existente; no usar taskkill por nombre ni por puerto. El lanzador no adopta procesos ajenos. |
| Frontend caído, backend vivo | Consultar ESTADO y seguir la recuperación de solo frontend de la guía del lanzador. Su terminal manual se detiene aparte. |
| Backend caído | Revisar el registro privado. Reabrir solo si no hay otra instancia y la base está sana; lo confirmado se recupera, la telemetría no. |
| 503 de almacenamiento / base corrupta | Detener el ensayo de escritura. Conservar base y auxiliares; no borrar, recrear ni cambiar de archivo silenciosamente. Usar un respaldo cerrado con autorización. |
| Fotografía rechazada | Usar el JPEG/PNG sintético preparado. No se admiten HEIC/SVG/GIF; revisar tamaño y dimensiones. |
| Límite de 20 reportes | Mostrar un reporte ya existente o detenerse para preparar otro ensayo con respaldo. No eliminar reportes del usuario para completar el guion. |

Preparar capturas del ensayo como apoyo, identificadas como evidencia previa. Si se usa
ese apoyo, decirlo expresamente; no afirmar que un flujo fallido está ejecutándose en vivo.

## Funcionalidades y límites

| Categoría | Estado |
| --- | --- |
| Real | Dashboard responsive, API local, polling, gráfico, mapa y filtros, formulario, procesamiento de fotografías, miniaturas, seguimiento, SQLite y archivos BAT |
| Simulado | Residencial/ubicaciones, infraestructura, sensores, lecturas IoT, escenarios, alertas y posibles fugas |
| Reglas explicables | Nivel bajo <20 %, recuperación desde 25 %, salida >18 L/min, desequilibrio >8 L/min durante tres ciclos, sin comunicación desde seis segundos; configurables, sin modelo entrenado |
| Persistente | Reportes nuevos, JPEG procesados y eventos nuevos de estado, incluidas referencias/contexto de alertas |
| Temporal | Lecturas y alertas IoT generadas, estado del simulador y borradores de formularios |
| Pendiente | RA funcional a cargo de compañeros, sensores reales, Data API/Auth/RLS efectivos, sincronización multiusuario, despliegue público y reportes/exportación avanzados |
| Aplazado | Docker opcional; no es requisito para instalar o presentar |

No presentar como implementados los servicios PostgreSQL/Supabase descritos en propuestas
históricas. La validación SQL previa fue informada por el usuario; esta fase no conecta Supabase.
Las fotografías funcionan como carga local de archivos; la captura de cámara depende del
dispositivo. Responsividad en anchos de teléfono no implica que el backend loopback sea
accesible desde otro teléfono de la red.

## Viabilidad técnica y económica

**Viable para una demostración académica local** con el alcance actual: utiliza dos
runtimes conocidos, dependencias fijadas y un único proceso backend. Las pruebas de
reinicio, errores y flujo integrado aportan evidencia funcional. La memoria de telemetría,
número de reportes y tamaño de imágenes están acotados; no se realizó un benchmark de carga.

No requiere contratar alojamiento, API privada o servicio pagado para esta ejecución.
El gasto incremental en servicios contratados es cero si el equipo ya dispone de computadora,
Windows e internet. Esto no convierte en gratuitos el hardware, electricidad, conexión,
mantenimiento o trabajo del equipo, ni acredita ahorro de agua o retorno económico real.

OpenStreetMap exige atribución y uso respetuoso; sus mosaicos no tienen garantía de
disponibilidad. No se permiten precargas masivas para uso offline: conservar la alternativa
de lista sin cartografía. Política oficial consultada en esta fase:
[Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/).

**No está validado como sistema de producción compartido:** carece de autenticación remota,
SQLite no está cifrado y la caché supone una instancia por archivo. Publicarlo requiere
revisar identidad, permisos, respaldo, disponibilidad y almacenamiento duradero, además de
cuotas/precios vigentes; no asumir que una función gratuita con disco efímero conservará datos.
No se contrataron ni compararon planes pagados o promesas de alojamiento gratuito.

## Registro de validación de fase 09

| Verificación ejecutada | Resultado |
| --- | --- |
| Git inicial | main limpio y actualizado con 0b32b9e (PR #6); rama feat/final-demo-validation |
| Backend completo | 252 aprobadas, bases temporales y procesos/puertos aislados |
| Frontend completo | 28 aprobadas: 25 unitarias y tres integraciones reales |
| TypeScript y Vite | Correctos; build raíz con API habitual 8000 y build temporal con API de prueba |
| Instalación BAT | Desde cero en copia con espacios, creando .venv y node_modules sin copiar datos privados |
| Arranque y consola | Ambos servicios disponibles, navegador abierto, ESTADO, rechazo de duplicados, DETENER y reapertura |
| Flujo en navegador | Simulación, alertas/desequilibrio, mapa, reporte desde alerta, PNG sintético cargado, estados e historial |
| Persistencia del reporte de navegador | Tras reapertura por BAT: mismos bytes JPEG, ubicación, historial, estado resuelto y cantidad de incidentes; tres semillas originales |
| Responsive | 1440, 768, 390 y 360 px, zoom 100 %, sin desbordamiento horizontal; menú móvil/Escape correctos y sin excepciones JavaScript |
| Dependencias | pip check correcto; npm ls coherente; npm audit devolvió cero avisos en esta consulta |
| Privacidad/exclusiones | 95 archivos de texto revisados sin imprimir posibles valores; base/journals, .env, dependencias y build excluidos de Git; tres archivos de bundle/registros sintéticos aislados revisados sin hallazgos |

**Método de aislamiento:** los BAT usados son idénticos a los versionados. Una copia
temporal de los archivos versionados usa 18090/15190 y allowlists adaptadas **solo en
esa copia**; las bases y fotografías de la sesión del usuario no se copiaron ni se usaron.
Esto verifica el flujo BAT con puertos aislados, no añade soporte de puertos arbitrarios
al producto. Las pruebas backend originales mantienen aislamiento propio. La aplicación
normal sigue usando 8000/5173. No se cerró ni modificó la sesión del usuario.

**Errores encontrados y correcciones:** arquitectura con un encabezado “vigente” anterior
a SQLite, guion IoT que afirmaba pérdida de todo el estado al reiniciar y comandos README
de integración sobre un backend no aislado. Se corrigió documentación; no hizo falta
modificar código funcional ni diseño. La primera automatización del navegador no esperó
la respuesta de Pausar antes de Restablecer; el guion temporal se corrigió y el recorrido
se repitió satisfactoriamente, sin cambiar los controles de la aplicación.

**Advertencias existentes:** Starlette/HTTPX en tests y whatwg-encoding transitivo durante
npm ci. No se modificaron versiones para silenciarlas antes de presentar. Cero avisos de
npm audit no equivale a ausencia de vulnerabilidades; pip check verifica compatibilidad,
no realiza una auditoría CVE de Python. El escaneo no certifica que el repositorio nunca
haya contenido secretos y no cubre todo su historial Git.

**Pendiente de comprobación:** otra computadora física, cámara móvil, otros navegadores,
proyector y ensayo humano cronometrado; carga concurrente, corte eléctrico y disco lleno.
El fondo OSM se desactivó en automatización, por lo que no se certifica su disponibilidad
actual. Su fallback y la navegación sin cartografía sí se comprobaron. No hay certificado
de producción, rendimiento, ahorro hídrico o efectividad predictiva.

Para reproducir pruebas sin tocar reportes del usuario: usar el comando backend del
README y los comandos frontend con base/puerto temporal de la guía de almacenamiento.
No ejecutar integraciones sobre la base de presentación. Revisar diff y archivos privados
antes del commit manual; después publicar rama, abrir PR, revisar, fusionar y actualizar main.
