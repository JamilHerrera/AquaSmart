# Hoja de ruta

> Fase 12.5: flujo ilustrativo y diagnóstico compartidos por visor 3D y ArUco,
> inspección junto al modelo y suavizado acotado de pose. Corrección interna del
> balance de volumen sintético; contratos, reglas de detección y SQLite conservados.
> Sin dependencias nuevas. 522 pruebas aprobadas; validación física pendiente.
> [Responsabilidades, flujo, pruebas y limitaciones](25_final_academic_prototype.md).

## Cierre funcional 12.5 y siguiente decisión

Implementación local completada: flujo ilustrativo, diagnóstico por alertas,
inspección lateral, pose suavizada y corrección del balance sintético.
522 pruebas aprobadas, TypeScript/build e integraciones aisladas verificadas.
Pendiente aprobación visual/física del usuario y registro manual en Git.
Después corresponde consolidar documentación académica, pruebas finales y
acordar congelación; ninguna fase siguiente está iniciada.
Autenticación, despliegue público, hardware y Docker continúan pendientes.
Ver [criterios y limitaciones](25_final_academic_prototype.md).

## Fase 12.2.1: reconocimiento y estabilidad RA

Autorizada en `feat/ar-feasibility`, conserva trabajo previo. Marcador original nítido
y patrón reproducibles, Hiro comparativo, perfiles, diagnóstico privado opcional,
confirmación/suavizado/pérdida acotada y escala RA 60 %. Sin nuevo motor/dependencias.
[Aceptación y diez intentos](20_ar_recognition_stability.md). El usuario confirmó la
RA básica de laptop; la mejora física sigue pendiente. Riesgo Axios sin resolver.

## Fase 12.2 reorientada: visor integrado para computadora

Autorización posterior sustituye la dependencia de validación S22: abrir desde cada
tarjeta de tanque, nivel dinámico del Overview, controles 3D y RA opcional con cámara
integrada/USB. Se conserva `feat/ar-feasibility`, código/pruebas del laboratorio.
[Estado, límites y validación](19_integrated_tank_viewer.md). No hay nuevas dependencias.
Pendientes: validación física y aprobación del usuario; resolver Axios realmente
incrustado antes de producción. Sensores seleccionables, circulación, diagnóstico,
explosión, instalación y marcadores individuales requieren autorización futura.
El plan inicial de abajo se conserva como antecedente y no limita esta reorientación.

## Fase 12.2: viabilidad de realidad aumentada

Diseño 12.1 aprobado: AR.js + Three.js, con 3D sin cámara y WebXR posterior. Prueba
independiente en `feat/ar-feasibility`, base main `321c2af` (fase 11.4, PR #14).
Hiro y tanque fijo ilustrativo; no catálogo/telemetría/mantenimiento definitivo ni DB.
[Procedimiento y riesgos](18_ar_feasibility.md). Compilación y pruebas locales no
sustituyen validación física del S22. Tras aprobación expresa: 12.3 vista 3D con datos,
12.4 identificación e integración RA, 12.5 inspección y estabilización. Resolver el
empaquetado vulnerable/licencias antes de comercialización. No implementar esas subfases ahora.

## Fase 11.4: integración continua y estabilidad operacional

Base: fase 11.3 integrada mediante PR #13, commit `30417b0`. Trabajo local en
`ci/operational-stability`: workflow Windows, HTTP obligatorio, cierre cooperativo
Uvicorn/Vite y contención de descendientes propios. Sin cambios visuales o de negocio.
Publicación, ejecución real en GitHub y protección manual de main pendientes:
[guía CI](17_continuous_integration.md). No se modificaron ajustes remotos.
La siguiente fase requiere autorización; antes de publicar comercialmente, priorizar
autenticación, autorización y aislamiento por residencial. Supabase, RA y Docker
conservan su estado pendiente y no forman parte de esta fase.

## Fase 11.3: estabilización del backend

Base main limpia `024b80d`, fase 11.2 integrada mediante PR #12; rama
`fix/backend-stabilization`. Trabajo bloqueante en hilos, métodos públicos de reportes,
SQLite v2 aditiva, idempotencia persistente con reintento del formulario y salud diferenciada.
Se conserva límite 20/un worker. No Auth comercial, Supabase, multirresidencial o cambios
visuales. Capacidad y operación futura: [propuesta](14_local_incident_storage.md#capacidad-conservar-el-límite-antes-de-ampliar).
Validación/commit manuales pendientes; ninguna fase posterior queda implementada o autorizada.

## Fase 11.2: estabilización del frontend

Auditoría 11.1 sobre `8eeec6d`; rama `fix/frontend-stabilization` creada desde main limpio.
Alcance: anunciador estable de alertas, estado IoT sin ruido periódico y recuperación
del detalle con protección frente a respuestas obsoletas. No backend, SQLite, nuevas
funciones o dependencias. Evidencia y validación en [guía del código](07_codebase_guide.md#estabilización-frontend-112).
La aprobación y el commit son manuales; no avanzar de fase automáticamente.

## Fase 10.1: experimento Glass/IoT

Fase 10 integrada mediante PR #8 (7296950). Main limpio y sincronizado al inicio;
rama `feat/glass-dashboard-experiment`. Presentación experimental con paleta semántica,
cristal moderado, superficies compatibles, tarjetas de tanques y actividad ligada al
estado del simulador. No cambia arquitectura, datos ni dependencias. Evidencia y límites
en [sistema de temas](16_visual_themes.md#fase-101-experimento-glassiot).
Pendiente aprobación visual antes de commit e integración; no avanzar automáticamente.

## Fase 10: modernización visual implementada

Base main limpia y actualizada: PR #7, merge 6888818; rama `feat/dashboard-dark-theme`.
Temas claro/oscuro, preferencia persistida/sistema y menú de escritorio contraíble,
sin cambios de backend, contratos o dependencias. 33 pruebas frontend (tres integraciones
reales aisladas), TypeScript y Vite aprobados. Ambos temas comprobados a cuatro anchos.
Validación visual final del usuario y commit manual pendientes; no avanzar de fase.
Ver [implementación, evidencia y límites](16_visual_themes.md).

Cada fase requiere autorización antes de comenzar. No se fijan fechas sin conocer equipo, disponibilidad y entrega académica. Los cierres anteriores conservan su estado histórico; el resultado vigente de validación se registra en 09_supabase_setup.md.

| Fase | Entregable | Criterio de cierre |
| --- | --- | --- |
| 00: planificación | Alcance, requisitos, arquitectura, seguridad e higiene del repositorio | Documentos revisados, enlaces y Git comprobados; sin aplicaciones |
| 01: entorno y estructura | Versiones compatibles, estructura mínima y herramientas de desarrollo | Frontend y backend mínimos ejecutables en Windows con instrucciones verificadas; lockfiles versionados |
| 01.1: organización y documentación | Formato legible del código y política de commits | Pruebas y build verificados; commit independiente recomendado |
| 02.1: diseño de datos | Modelo, diccionario, relaciones y seguridad conceptual | Documentación coherente y revisada; sin SQL ni configuración externa |
| 02.2: implementación SQL | Migraciones, fixtures y 69 comprobaciones preparadas | Scripts listos; validación posterior registrada en 02.3.2 |
| 02.3.1: preparación de Supabase | Compatibilidad revisada y plan de aislamiento/validación | Guía documental lista; sin proyectos, instalaciones ni SQL ejecutado |
| 02.3.2: validación PostgreSQL | Validación y carga manuales completadas según evidencia del usuario | Cierre registrado; siguiente conexión de lectura solo propuesta, sin implementar |
| 02: datos y backend (continuación) | Migraciones, datos sintéticos, API y estrategia de acceso | Implementación y permisos en etapas posteriores autorizadas |
| 03.1: API de monitoreo | Conector y endpoints de lectura preparados localmente | Pruebas simuladas aprobadas; rol SQL bloqueado e integración remota pendiente |
| 03.2: PostgreSQL directo (bloqueado) | Herramienta conservada; conexión administrativa con TLS confirmada por el usuario | Bloqueo 42501 sobre log_statement; no eliminar protecciones ni habilitar LOGIN |
| 04.1: modo local y dashboard | Reutilización de semillas y dashboard React responsive consumiendo FastAPI | Colaboración sin credenciales, pruebas backend/frontend/integración y build; revisión visual manual pendiente si falla el navegador |
| 04.2: Data API, Auth y RLS (siguiente) | Lectura remota con FastAPI y usuarios de aplicación | Nueva autorización, políticas y permisos mínimos comprobados antes de exponer datos; sin credenciales administrativas en la aplicación |
| 04: mapa e incidencias | Mapa, fotos y seguimiento | Reportar y resolver incidencia; permisos y alternativa manual comprobados |
| 05: mapa y simulación IoT local (vigente) | Leaflet/OSM, escenarios controlados, polling y reglas explicables | Iniciar, pausar, restablecer; detectar nivel bajo, caudal, desequilibrio y ausencia de comunicación; memoria acotada y flujo API/UI/mapa probado |
| 06: reportes y experiencia visual (vigente) | Reportes con fotografía sintética local, ubicación, seguimiento y tanques visuales | Crear desde alerta, ver en mapa, avanzar estados y conservar reportes al restablecer; pruebas API/UI y build |
| 06.1: pulido para demostración | Miniaturas, formato numérico, controles compactos, mapa y espaciado | Preservar datos y contratos; probar frontend/integración, build y distribución a 1440, 768, 390 y 360 px |
| RA: fase futura a cargo de compañeros | RA funcional; alternativa gratuita si AR.js falla | Un marcador en teléfono acordado, con ficha alternativa y limitaciones documentadas |
| 07: ejecución y portabilidad (vigente) | Instalador y lanzador Windows, puertos, disponibilidad y parada propia | Instalar y arrancar realmente, comprobar duplicados/rutas con espacios y documentar recuperación; sin alterar funciones |
| 07.1: jerarquía visual de módulos | Encabezados compartidos, acentos suaves, separación y menú activo | Solo presentación; pruebas frontend y build, revisión a 1440/768/390/360 px y zoom 100 %, sin alterar funciones |
| Anomalías: ampliación futura | Evaluación de reglas y necesidad de ampliación | Reglas actuales explicadas; ML solo mediante ampliación autorizada y evidencia de datos adecuados |
| 08: persistencia local de incidentes (vigente) | Reportes, JPEG e historial en SQLite estándar | Reinicio aislado con recuperación, sin duplicar semillas; fallos explícitos y transacciones atómicas; todas las pruebas e integraciones locales |
| Integración y seguridad: consolidación futura | Flujo completo y revisión | Pruebas relevantes, ausencia de secretos, permisos y vista móvil verificados |
| 09: validación y entrega académica (vigente) | Pruebas completas, BAT, revisión responsive, arquitectura y guion de cinco minutos | Evidencia aislada, recuperación, clasificación real/simulado/pendiente y viabilidad; sin publicar servicios |
| Despliegue futuro | Evaluar HTTPS, Auth/RLS y almacenamiento duradero; Docker opcional aplazado | Nueva autorización, precios/límites vigentes y permisos comprobados antes de publicar |

## Dependencias y controles tempranos
Orden actualizado: fase 05 integrada en main mediante PR #1 (6ec7172); fase 06 implementa
reportes y fotografías temporales locales, integrados mediante PR #2 (0fafa39) y validados
manualmente por el usuario. La fase 06.1 quedó integrada mediante PR #3 (daeaf77) y validada
visualmente. La fase 07 quedó integrada mediante PR #4 (6084d5f). La fase 07.1 diferencia
visualmente los módulos sin cambiar navegación ni funciones y quedó integrada en PR #5
(8281ff2), con diseño aprobado. La fase 08 se validó manualmente e integró mediante PR #6
(0b32b9e). La fase 09 valida la entrega local antes de retomar Data API/Auth/RLS. RA corresponde
a los compañeros. No ejecutar operaciones Supabase ni prolongar el aprovisionamiento bloqueado.
La guía operativa para presentar el 12 de diciembre de 2026 está en
[11_iot_demo.md](11_iot_demo.md). Docker sigue aplazado.

En fase 01 acordar plazo, responsables, rúbrica y navegadores objetivo. Validar temprano la viabilidad del alojamiento sin publicar ni configurar servicios fuera de la fase autorizada. El backend precede la integración real del dashboard; pueden usarse datos de prueba claramente identificados. Seguridad y pruebas se aplican desde cada fase; la fase 08 consolida el trabajo.

El simulador completo pertenece a la fase 05; las fases 02–04 pueden usar fixtures sintéticos mínimos. No construir anticipadamente módulos de ML o RA. La RA fue aprobada como prioritaria; realizar su prueba técnica en la fase autorizada y evaluar alternativas gratuitas si AR.js falla.

## Colaboración y portabilidad como requisitos transversales

Aplicar las [reglas permanentes de desarrollo colaborativo](../AGENTS.md): clonación y
ejecución en otras computadoras, configuración sin rutas personales, plantillas sin secretos,
dependencias e instrucciones reproducibles, ramas independientes y Pull Requests revisados.
Cada agente debe leer AGENTS.md y la documentación antes de editar, y mantener modularidad,
Clean Code, SOLID proporcional, pruebas pertinentes y guías actualizadas.

El trabajo ordinario de los colaboradores no requerirá credenciales administrativas.
Prever datos simulados locales sin credenciales y acceso a Supabase opcional/configurable,
deshabilitado por defecto, con guardas y permisos para proteger la base compartida.
No ejecutar operaciones administrativas remotas automáticamente durante instalación,
arranque o pruebas. El modo local colaborativo está implementado en 04.1 con las semillas
existentes y selección explícita de fuente; seguir los comandos reproducibles del README.
Docker permanece aplazado como mejora futura opcional.

Por cada fase: verificar → commit manual → publicar rama → Pull Request → revisión → merge
→ actualizar main antes de la siguiente fase. Aplicar [AGENTS.md](../AGENTS.md).
Fase 06 se trabaja en feat/incident-reporting-demo; no se ejecutan commits, pushes o merges automáticamente.

Orden autorizado: primero modo local y dashboard funcional de 04.1; después integración
Data API con Auth y RLS, cuando se autorice su implementación. No prolongar el
aprovisionamiento directo bloqueado ni abrir otra etapa exclusivamente documental.
El dashboard local no demuestra integración con Supabase ni conexión a sensores reales.

## Cierre de fase 00
Preparados los documentos; no hay dependencias instaladas, servicios configurados ni funcionalidades implementadas. Siguiente recomendación: autorizar únicamente fase 01. Antes de avanzar, revisar el MVP propuesto y registrar cualquier ajuste de alcance.

Commit sugerido:
- Summary histórico sugerido: docs: define el alcance y la arquitectura inicial de AquaSmart
- Description: Documenta el MVP académico, requisitos, decisiones técnicas, fases y seguridad. Agrega instrucciones permanentes, reglas de exclusión y una plantilla de entorno sin credenciales. No implementa funcionalidades ni configura servicios.

## Cierre de fase 01
Base local, /health, conexión React, pruebas y build verificados. Fase 01 completada; fase 02 pendiente de autorización. Ver documentation/06_local_development.md y README.md para evidencia, versiones y comandos. El cierre de fase 00 anterior se conserva como registro histórico. No se han ejecutado commits ni pushes.


## Registro de Git y fase 01.1
Las fases 00 y 01 se consolidaron manualmente en 6b1b33d, con Summary feat: initialize AquaSmart project foundation. Los cierres anteriores describen el estado que existía en ese momento.

La fase 01.1 se registró en d4dce8f (chore: improve code readability and maintainability). Se cerró con cambios de organización y documentación sin funcionalidades nuevas.

## Cierre de fase 02.1
Diseño documental en [08_database_design.md](08_database_design.md): ocho entidades de dominio, relaciones, diccionario, ejemplos y permisos conceptuales. Guía del código y arquitectura actualizadas. No se crearon migraciones, tablas, servicios ni dependencias. El flujo GET /health no cambió. El cierre de fase 02.1 quedó registrado en 54aae06. La fase 02.2 se autorizó posteriormente y se detalla abajo.

Recomendación: registrar ahora un commit documental independiente para esta etapa, antes de continuar.

## Cierre de fase 02.2
Scripts PostgreSQL organizados, fixtures sintéticos y 69 comprobaciones SQL preparados. No se detectó PostgreSQL local; 0 pruebas SQL ejecutadas. Sin Supabase configurado ni cambios frontend/backend. Guía de ejecución y controles implementados/preparados/pendientes en database/README.md. Registrar un commit independiente antes de avanzar; fase 02.3 pendiente de autorización.

## Cierre de fase 02.3.1
Git inicial limpio; fase 02.2 registrada en ccd3b0c. Se revisó compatibilidad de los seis archivos SQL y documentación oficial actualizada. Se creó [09_supabase_setup.md](09_supabase_setup.md), con pasos futuros, clasificación de secretos, riesgos de roles y estrategia de proyecto gratuito dedicado. SQL Editor no admite los metacomandos psql actuales y la guarda aquasmart_test no coincide con la base habitual postgres; se mantienen las guardas y el SQL sin cambios.

No se crearon cuentas/proyectos, no se instalaron herramientas ni se ejecutaron migraciones/pruebas en PostgreSQL. Las 69 comprobaciones, Auth, Storage, RLS con roles y concurrencia siguen pendientes. Fase 02.3.2 requiere autorización expresa; recomendar commit documental independiente antes de continuar.

## Preparación de fase 02.3.2
Fase 02.3.1 registrada en 7f4815f. El usuario reporta proyecto Free aquasmart-validation creado manualmente; configuración y destino no comprobados remotamente. Generador local sin dependencias preparado, 15 pruebas locales aprobadas y consultas de preinspección/verificación listas. Las 69 comprobaciones originales se conservan intactas, aún sin ejecución en PostgreSQL.

Preparación autorizada completada. No se ejecutaron operaciones remotas ni se conectó la API. Registrar ahora el ejecutor revisado antes de solicitar autorización específica para preflight; revisar ese resultado antes de migraciones, pruebas o semillas. Procedimiento vigente en [09_supabase_setup.md](09_supabase_setup.md).


## Cierre vigente de validación PostgreSQL

La fase 02.3.2 queda documentada como completada manualmente según la evidencia del usuario: 69/69 comprobaciones, reversión de fixtures y 76 registros sintéticos persistidos. Codex no obtuvo evidencia mediante conexión independiente. El [registro canónico](09_supabase_setup.md) conserva Run ID, inventarios y límites.

Ese era el estado al cerrar 02.3.2. La fase 03.1 posterior implementa localmente el [conector y API](10_monitoring_api.md), con SQL nuevo de lectura bloqueado y validación remota pendiente. Auth, Storage, concurrencia y dashboard siguen pendientes. No se avanza sin autorización.
