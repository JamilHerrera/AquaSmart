# Instrucciones permanentes de AquaSmart

> Fase 12.5: flujo ilustrativo y diagnóstico compartidos por visor 3D y ArUco,
> inspección junto al modelo y suavizado acotado de pose. Corrección interna del
> balance de volumen sintético; contratos, reglas de detección y SQLite conservados.
> Sin dependencias nuevas. 522 pruebas aprobadas; validación física pendiente.
> [Responsabilidades, flujo, pruebas y limitaciones](documentation/25_final_academic_prototype.md).

## Contexto y CRITERIO
Proyecto académico de Tecnologías Emergentes, CEUTEC Honduras. Prototipo de gestión hídrica para residenciales y condominios; presupuesto objetivo de software y alojamiento: cero. Priorizar simplicidad, evidencia, funcionalidad y presentación profesional. Cuestionar propuestas innecesarias, costosas o desproporcionadas y justificar alternativas. No incorporar servicios de pago sin autorización.

## Forma de trabajo
- Desarrollar incrementalmente y no avanzar a otra fase sin autorización expresa.
- Aplicar Clean Code y SOLID proporcionalmente; monolito modular, funciones pequeñas, nombres descriptivos, responsabilidades separadas y sin duplicación ni abstracciones innecesarias.
- Código y nombres técnicos en inglés; documentación y explicaciones en español.
- Documentar decisiones arquitectónicas y pruebas relevantes. No inventar resultados, métricas ni capacidades.
- Mantener actualizada documentation/07_codebase_guide.md al finalizar cada fase, incluida su estructura, responsabilidades, flujo, configuración, pruebas y funcionalidades implementadas o pendientes. Evitar duplicar instrucciones: enlazar la documentación existente.
- Mantener compatibilidad con Windows 11. No crear carpetas vacías ni dependencias sin necesidad.
- Diferenciar funcionalidades reales, simuladas y pendientes. Infraestructura y sensores inicialmente simulados. No hay integración oficial con Aguas de San Pedro; toda referencia debe identificarse como simulación.
- Revisar Git y archivos existentes antes de editar; preservar trabajo ajeno.
- No ejecutar git commit, git push, git reset, git clean ni operaciones destructivas sin autorización.
- Aplicar la política permanente de commits al cerrar cada etapa.
- Informar archivos cambiados, decisiones, riesgos, verificaciones y estado final de Git.

## Política permanente de commits
- Revisar el estado de Git antes y después de cada etapa. Si aparecen cambios pendientes inesperados, informar antes de modificarlos y preservar el trabajo existente.
- Indicar cuándo es conveniente realizar un commit y no acumular varias fases de desarrollo sin registrar sus avances.
- Recomendar commits pequeños, coherentes y funcionalmente verificables.
- Utilizar Conventional Commits, con Summary en inglés y Description en español.
- Proporcionar siempre el texto exacto de ambos campos y explicar qué cambios se incluirán en cada commit.
- Verificar que no existan archivos sensibles entre los cambios propuestos antes de recomendar un commit; no revelar valores secretos.
- No ejecutar commits ni pushes automáticamente. El usuario los realizará manualmente mediante GitHub Desktop.
- Esperar autorización antes de avanzar a la siguiente fase.
- Flujo obligatorio por fase: verificar cambios y pruebas → commit manual en GitHub Desktop → publicar rama → abrir Pull Request → revisar → fusionar → actualizar main antes de iniciar otra fase. No acumular fases sin integrar; no ejecutar estos pasos remotos automáticamente.
- Antes de iniciar una fase, comprobar main limpio y actualizado con la fase anterior integrada y crear su rama desde main; si no se cumple, detenerse e informar sin sobrescribir trabajo.


## Desarrollo colaborativo permanente

- Fase 11.4: validar con `backend/tools/run_ci.py` en Windows y bases/puertos temporales. Las integraciones HTTP no pueden omitirse silenciosamente. No detener la instancia personal para probar el lanzador.
- Mantener acciones fijadas a SHA y permisos mínimos; no secretos, pull_request_target ni runners privilegiados. Ver [CI](documentation/17_continuous_integration.md) y [colaboración](CONTRIBUTING.md).
- Conservar cierre por canal privado STOP, espera acotada y Job Objects propios. Nunca adoptar ni terminar procesos por nombre, PID almacenado o puerto. Distinguir cierre cooperativo de fallback forzado.
- AquaSmart debe poder clonarse y ejecutarse en las computadoras de los compañeros con GitHub, GitHub Desktop y VS Code. Cada agente Codex debe leer AGENTS.md y la documentación pertinente antes de modificar código.
- Evitar rutas absolutas dependientes de una computadora. Usar rutas relativas al repositorio y configuración local para recursos privados; no versionar certificados o credenciales personales.
- Mantener .env.example sin secretos y documentar versiones, dependencias, instalación, configuración, ejecución y pruebas reproducibles. No añadir servicios de pago ni dependencias sin necesidad justificada.
- Los colaboradores no deben necesitar credenciales administrativas de Supabase. Las herramientas administrativas son exclusivas del responsable autorizado y no forman parte del arranque ordinario.
- Mantener el modo local de fase 04.1 con datos simulados claramente identificados para trabajar sin credenciales remotas. Debe seleccionarse explícitamente con AQUASMART_DATA_SOURCE=local; sin selección, el acceso queda deshabilitado. La futura fuente Supabase Data API requiere Auth y RLS propios; nunca reutilizar la omisión de autenticación de la demo para datos remotos.
- Evitar modificaciones accidentales de la base compartida: permisos mínimos, configuración separada y guardas de destino; ningún arranque, prueba ordinaria o instalación debe ejecutar migraciones, semillas o cambios administrativos remotos automáticamente.
- Trabajar en ramas independientes e integrar mediante Pull Requests revisados. Preservar cambios ajenos y aplicar la política de commits; los agentes no realizan commits ni pushes automáticamente.
- Mantener Clean Code, SOLID proporcional, monolito modular, pruebas pertinentes y documentación actualizada en cada cambio.
- Docker queda aplazado como mejora futura opcional. No convertir la incorporación de colaboradores en una nueva fase exclusivamente documental; priorizar conexión real y dashboard responsive dentro de sus autorizaciones.

## Seguridad
Repositorio público: nunca guardar o imprimir credenciales, tokens, contraseñas o claves privadas. No versionar .env reales. .env.example solo contiene referencias necesarias. Nunca exponer service_role ni secretos en frontend; cualquier variable VITE_ es pública. Datos sintéticos únicamente en demostraciones. Proteger fotos y ubicaciones reales, validar entradas y aplicar permisos mínimos. Informar inmediatamente cualquier hallazgo sensible sin reproducir su valor. .gitignore no sustituye la revisión de seguridad.

## Estado y fases

Fase 12.2.1 autorizada en la misma rama: optimizar marcador, perfiles/diagnóstico y
estabilidad sin cambiar backend/IoT ni instalar dependencias. Umbral 0.6 conservado;
no ocultar pérdida indefinidamente ni presentar ensayos sintéticos como físicos.
El usuario validó cámara básica de laptop en 12.2; optimización física pendiente.
[Parámetros y aceptación](documentation/20_ar_recognition_stability.md).

Fase 11.4 integrada en main mediante PR #14 (`321c2af`). Fase 12.2 autorizada en
`feat/ar-feasibility`: prueba AR.js/Three.js independiente, cámara explícita y alternativa
3D fija ilustrativa, sin FastAPI ni SQLite personal. Conservar aislamiento loopback,
recursos locales y liberación de cámara/GPU. No declarar seguimiento físico validado
por pruebas sintéticas. El adaptador experimental contiene dependencias incrustadas:
no interpretar npm audit limpio como auditoría del bundle ni distribuirlo comercialmente
sin resolver riesgos/licencias. Ver [viabilidad](documentation/18_ar_feasibility.md).
Reorientación autorizada de 12.2: visor integrado desde tarjetas de tanques, prioridad
computadora; reutilizar sesión/Three.js y datos del dashboard sin polling nuevo.
RA opcional con cámara integrada/USB, no teléfono obligatorio. Conservar laboratorio
independiente y pruebas anteriores. Se retiró el override ineficaz: los avisos Axios
deben permanecer visibles hasta corregir el código realmente distribuido. No declarar
cámara física validada mediante streams sintéticos. Guía vigente: [visor](documentation/19_integrated_tank_viewer.md).
Fase 11.2 integrada mediante PR #12 (`024b80d`). Fase 11.3 autorizada en `fix/backend-stabilization`: thread pool existente para operaciones bloqueantes/worker, métodos públicos del simulador, migración SQLite aditiva v2 e idempotencia opcional con reintentos del formulario. Conservar límite 20, un worker, datos y diseño. Probar siempre con bases temporales, nunca migrar ni abrir la base personal durante la verificación. Los contratos anteriores sin clave siguen válidos; no prometer deduplicación si el formulario pierde su clave. Auth comercial, Supabase y multirresidencial siguen fuera de alcance. No commits, pushes o merges automáticos.

Fase 10 integrada mediante PR #8 (7296950). Fase 10.1 experimental autorizada en `feat/glass-dashboard-experiment`: cristal moderado, paleta menta/turquesa, presentación de tanques y gráfico, actividad decorativa derivada exclusivamente de `running` del backend. Conservar ambos temas y funcionalidades; sin dependencias ni cambios de API/backend/SQLite/reglas. Usar alternativa opaca, evitar blur en móvil y respetar movimiento reducido. No integrar antes de aprobación visual; mantener fase 10 como referencia si el experimento perjudica lectura, rendimiento o estabilidad.

Fase 09 integrada mediante PR #7 (6888818). Fase 10 autorizada en `feat/dashboard-dark-theme`: temas claro/oscuro mediante variables CSS semánticas, preferencia local del navegador y menú de escritorio contraíble. Conservar navegación móvil, API, reglas, SQLite, fotografías y reportes. No añadir dependencias ni modificar backend; validar interfaces e integraciones con datos, puertos y bases aislados. Documentar límites de contraste y cartografía externa sin afirmar certificación de accesibilidad. Las preferencias visuales no son datos de negocio ni se guardan en SQLite. No avanzar de fase sin autorización.

Fase 08 validada manualmente e integrada mediante PR #6 (0b32b9e). Fase 09 autorizada en `feat/final-demo-validation`: validar lo existente, consolidar arquitectura, entrega y guion académico. Sin funcionalidades nuevas, cambios de diseño sin defecto probado o dependencias nuevas. Todas las pruebas usan bases y puertos aislados; no modificar reportes del usuario ni detener su sesión. La validación BAT puede usar una copia temporal con puertos/allowlist adaptados solo allí, documentando esa limitación. No Supabase, commits, pushes o servicios de pago. Docker, RA y autenticación remota continúan pendientes.

Fase 07.1 integrada mediante PR #5 (8281ff2) y diseño aprobado manualmente. Fase 08 autorizada en `feat/local-incident-persistence`: SQLite estándar en `.aquasmart/incidents.sqlite3` para reportes locales, JPEG procesados e historial nuevo (incluidos cambios de estado sobre incidentes semilla). No insertar semillas, mediciones o alertas IoT en disco. Guardar con transacciones antes de confirmar/poblar caché; fallar explícitamente sin crear almacén alternativo si hay errores. Mantener guardas locales, un worker y diseño aprobado. Pruebas siempre con SQLite temporal/instancias aisladas; no cerrar la sesión activa ni prometer recuperar sus reportes anteriores solo en memoria. No operaciones remotas, dependencias, Supabase o PostgreSQL.

Fase 07 integrada mediante PR #4 (6084d5f). Fase 07.1 autorizada en `feat/visual-section-hierarchy`: jerarquía y separación visual de módulos mediante encabezado compartido, iconos existentes, acentos suaves, bordes y espaciado. Alcance solo presentación/CSS; conservar navegación, negocio, API, backend, simulación, fotografías y comportamiento de reportes. No añadir dependencias; rojo reservado a estados críticos. Verificar a 1440, 768, 390 y 360 px con zoom 100 %. Mantener las restricciones y el historial siguientes.

Fase 06.1 integrada mediante PR #3 (daeaf77) y validada visualmente por el usuario. Fase 07 autorizada en `feat/demo-launcher`: instalación y arranque Windows mediante .bat y supervisor Python estándar, sin cambios de interfaz o contratos. Servicios solo en loopback, puertos fijos y un worker; no detener procesos ajenos ni reiniciar automáticamente. Avisar de pérdida de reportes/fotos antes de cerrar una sesión. Mantener instalación separada del arranque; no copiar .venv/node_modules/.env entre equipos. Sin Supabase, credenciales, RA, Docker o dependencias nuevas. Se conserva el historial siguiente.

Fase 06 integrada en main mediante PR #2 (0fafa39) y validada manualmente por el usuario. Fase 06.1 autorizada en `feat/demo-visual-polish`: pulido visual sin reconstrucción, miniaturas, formato de mediciones solo de presentación, controles compactos, separación visual de marcadores y revisión responsive. Conservar identidad y tamaños tipográficos globales, modo local y estado de sesión. No modificar backend, Supabase, migraciones o credenciales; no añadir dependencias. RA reservada para compañeros y Docker aplazado.

Fase 06 autorizada: reportes fotográficos y seguimiento local en `feat/incident-reporting-demo`, creada desde main limpio con fase 05 integrada (6ec7172). Escrituras solo en memoria, fuente local explícita y loopback. Fotos sintéticas temporales, validadas y sin metadatos; no versionarlas ni subirlas a servicios. Restablecer escenario conserva reportes y estados; reiniciar backend los descarta. Mantener Supabase bloqueado, sin Auth remota ni RA. Docker sigue aplazado. Conservar los estados históricos siguientes como registro.

Estado vigente de fase 05: mapa Leaflet/OpenStreetMap, simulador IoT local y reglas de anomalías autorizados. Conservar dashboard, contratos y semillas. Solo se muta memoria del proceso; ejecutar un único worker. Los controles requieren modo local y acceso loopback; no conectar Supabase ni implementar Auth remota. Mantener visibles origen sintético y diferencia entre alertas históricas y generadas, sin afirmar IA entrenada o fugas confirmadas. RA queda para los compañeros y fotografías para la siguiente fase. Docker sigue aplazado. Los estados siguientes conservan el historial anterior.

Estado vigente de fase 04.1: modo local y dashboard responsive autorizados, sin operaciones remotas. El aprovisionamiento PostgreSQL directo quedó bloqueado por permiso 42501 sobre log_statement, según evidencia del usuario. Conservar herramienta e historial sin quitar protecciones ni habilitar LOGIN. La estrategia siguiente autorizada conceptualmente es Data API + Auth + RLS conservando FastAPI; su implementación remota queda para la siguiente fase autorizada. Mapas, RA y fotografías siguen pendientes. Docker permanece aplazado como mejora opcional. El párrafo siguiente conserva el historial anterior.

Fases 00 y 01 consolidadas en el commit 6b1b33d (feat: initialize AquaSmart project foundation). Fase 01.1 consolidada en d4dce8f (chore: improve code readability and maintainability). Fase 02.1 consolidada en 54aae06 (docs: design the AquaSmart relational data model). Fase 02.2 consolidada en ccd3b0c (feat: add PostgreSQL schema and synthetic demo fixtures). Fase 02.3.1 consolidada en 7f4815f (docs: plan Supabase setup and isolated PostgreSQL validation). Fase 02.3.2: validación PostgreSQL y carga demostrativa completadas manualmente por el usuario, según su evidencia; Codex no obtuvo evidencia mediante conexión independiente. El cierre 02.3.2 se registró en f752b6e. Fase 03.1 autorizada: implementar localmente conector y API de monitoreo de solo lectura, con pruebas simuladas. SQL nuevo del rol bloqueado y conexión remota pendiente de autorización específica; configuración deshabilitada por defecto. Conservar migraciones validadas y scripts generados bloqueados. Auth, Storage, políticas de negocio, concurrencia y conexión FastAPI siguen pendientes. Toda fase posterior u operación remota requiere nueva autorización; no usar postgres como usuario permanente de la aplicación. Las fases se describen en documentation/04_development_roadmap.md. La realidad aumentada es prioritaria y deberá funcionar realmente; evaluar alternativas gratuitas si AR.js falla. Mapas, reportes y fotografías también deberán funcionar realmente en sus fases. Docker queda pospuesto, no descartado.
