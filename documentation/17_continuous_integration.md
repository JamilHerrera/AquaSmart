# Integración continua y estabilidad operacional — fase 11.4

## Ejecución y arquitectura

En Windows, después de instalar dependencias existentes:

~~~powershell
.\backend\.venv\Scripts\python.exe -B backend/tools/run_ci.py
~~~

El mismo comando se ejecuta en `.github/workflows/validation.yml`: PR hacia main,
push a main y workflow_dispatch. Un job **Windows validation**, runner windows-2025,
timeout de 25 minutos. El ejecutor limita su hijo a 20 minutos y cada comando a 10.
Concurrency cancela ejecuciones anteriores de la misma referencia; no hay workflow
duplicado para pushes a ramas de trabajo.

Python 3.13 y Node 24.13.0; instalación mediante requirements fijados y npm ci. Caché
solo de descargas pip/npm, no entornos ni datos. Checkout/setup-python/setup-node
oficiales v6 fijados por SHA inmutable; revisar sus actualizaciones mediante PR.

Orden: pytest completo → generador SQL → servicios aislados → Vitest con HTTP real →
cierre verificado → TypeScript y build Vite → git diff --check. Reportes JUnit/JSON
obligatorios: pruebas aprobadas sin omisiones y al menos cuatro casos de
App.integration.test.tsx. Suite ausente, skipped o fallida rechaza la ejecución.

El archivo .yml utiliza JSON, subconjunto de YAML 1.2, para comprobar sintaxis sin
dependencias adicionales. Las pruebas verifican estructura, eventos, permisos,
referencias SHA, runner y pasos; no sustituyen la evaluación real de GitHub Actions.

## Aislamiento y cierre

El ejecutor elimina variables AQUASMART_/VITE_ heredadas y crea bases, logs, reportes
y caché Vite temporales fuera del repositorio. Servicios loopback con puertos efímeros.
Un Job Object exterior contiene incluso descendientes de pytest; cada servicio tiene
su Job propio. El hijo se une antes de crear servicios mediante handshake START.
No se consulta la base personal ni se adoptan procesos existentes.

La limpieza se ejecuta en finally; un cierre forzado, árbol no vacío o puerto retenido
rechaza la validación. Timeout/cancelación puede requerir terminar el árbol propio:
contención no significa completar trabajo pendiente. [Lanzador](13_demo_launcher.md).

CTRL_C no puede dirigirse a un grupo individual en Windows; CTRL_BREAK depende de
consola compartida y handlers. No garantiza drenaje de Uvicorn/Vite. Se elige stdin
privado y APIs de cierre existentes, no terminate() como supuesto cierre gradual.
[Microsoft](https://learn.microsoft.com/en-us/windows/console/generateconsolectrlevent).
Jobs anidados dependen de políticas Windows; fallo de asignación rechaza el arranque
antes de crear servicios. No requiere privilegios administrativos habituales.

## Seguridad y colaboración

Permisos contents: read, checkout sin persistir credenciales, sin secretos,
pull_request_target, runners propios ni privilegios elevados. Código del PR en runner
desechable, nunca con credenciales administrativas. No se suben bases, fotos, logs ni
artefactos. No almacenar datos privados en cachés.
[Seguridad oficial](https://docs.github.com/en/actions/reference/security/secure-use).
[Colaboración](../CONTRIBUTING.md).

Configuración manual después de publicar la rama y abrir el PR:

1. Revisar Actions y la primera ejecución de **Windows validation**. Aprobar contribuciones
   externas solo tras revisar código, especialmente workflows/scripts.
2. Administrador: Settings → Rules → Rulesets (o Branches), destino main. Exigir PR,
   revisión de otro integrante, conversaciones resueltas y comprobaciones exitosas.
3. Elegir **Windows validation** cuando aparezca tras una ejecución real; exigir rama
   actualizada y evitar bypass ordinario. No exigir CODEOWNERS si no existe.
4. Fusionar únicamente tras revisión y CI aprobado. Verificar workflow_dispatch cuando
   el workflow esté integrado en la rama predeterminada. No se cambian estos ajustes automáticamente.

## Costos y comprobaciones pendientes

Estimación de planificación, no medición remota: 5–12 minutos de runner por ejecución;
diez actualizaciones de PR, unos 50–120 minutos. Red/cachés afectan duración; límite
configurado 25 minutos por job. Runners estándar hospedados son gratuitos para repositorios
públicos; runners grandes, repositorios privados y almacenamiento tienen otras condiciones.
[Facturación oficial](https://docs.github.com/en/billing/concepts/product-billing/github-actions).
Sin servicios contratados ni artefactos subidos. Revisar cuotas antes de cambiar runner,
visibilidad o retención; no garantiza precios futuros.

Validación local no acredita ejecución remota. Pendientes: publicar PR, ejecutar Actions,
confirmar instalación limpia/versiones/imagen Windows Server 2025, cachés, cancelación,
forks y check requerido. No se cambió configuración remota ni se reinstalaron paquetes.

## Evidencia local de esta fase

Ejecución completa mediante run_ci: 300 backend, 59 frontend (cuatro HTTP reales) y
15 del generador SQL: **374 aprobadas**, frente a 352 anteriores; 22 nuevas regresiones
backend. Sin fallos ni omisiones. TypeScript, Vite y git diff --check aprobados.
Una advertencia existente de deprecación Starlette/httpx permanece; no se cambia la
dependencia fuera de alcance. Pruebas nativas ejecutadas en esta computadora Windows,
no en runner remoto. Se comprobó el BAT de inicio en copia aislada con espacios,
dependencias reutilizadas, sin reinstalación ni uso de reportes personales.
Las pruebas no certifican la cancelación del runner ni el comportamiento de otras
políticas corporativas/antivirus. La instancia personal no fue detenida.
