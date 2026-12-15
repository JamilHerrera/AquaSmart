# Realidad aumentada: viabilidad técnica — fases 12.1 y 12.2

> Fase 12.2.2 vigente: visor integrado solo 3D; AR.js aislado en laboratorio,
> js-aruco2 2.0.0 experimental. Los apartados 12.2/12.2.1 siguientes son antecedentes.
> Comandos, estructura, licencias, pruebas y limitaciones: [evaluacion controlada](21_aruco_controlled_evaluation.md).

**Registro de la prueba inicial independiente.** El usuario reorientó 12.2 a computadora
y visor integrado: [guía vigente](19_integrated_tank_viewer.md). Se conserva este
laboratorio y sus pruebas. Ya no se requiere teléfono ni USB para el flujo principal.
El override mencionado históricamente se retiró: no corregía Axios incrustado y la
auditoría actual vuelve a mostrar tres avisos altos de esa cadena. No usar este
registro inicial como declaración de seguridad actual ni como condición de avance.

## Alcance y decisión

Base main limpia `321c2af` (PR #14, fase 11.4 integrada), contrastada con main remoto.
Rama `feat/ar-feasibility`. La investigación 12.1 aprobó AR.js + Three.js y alternativa
3D; WebXR queda como ampliación, MindAR como alternativa ante bloqueo demostrado.
No se implementa el módulo definitivo, identificación de tanques del catálogo,
telemetría aumentada, asistencia de mantenimiento ni sensores físicos.

La prueba es una página independiente `/ar.html`; no modifica App ni su navegación.
Muestra un tanque esquemático con relleno fijo ilustrativo, sin unidades ni porcentajes
presentados como mediciones. No consulta FastAPI, no crea backend, no abre SQLite y no
transmite ni almacena imágenes. La instancia personal puede permanecer funcionando.
El marcador Hiro de prueba no identifica una instalación real. Su pose no mide agua,
dimensiones, volumen ni posición de sensores.

## Dependencias y límites de seguridad

| Paquete | Versión exacta | Motivo/licencia |
| --- | --- | --- |
| @ar-js-org/ar.js-threejs | 0.3.3 | Adaptador oficial específico para Three.js; MIT, declarado experimental |
| three | 0.185.1 | Coincide con el rango del adaptador; MIT; WebGL 2 requerido |
| @types/three | 0.185.0 | Tipado de desarrollo para esa revisión; MIT |
| @ar-js-org/artoolkit5-js | 0.3.2 transitivo, fijado en lock | Motor de seguimiento del adaptador; LGPL-3.0 |
| axios | 1.20.0, override transitivo acotado | Corrige avisos del árbol npm sin downgrade forzado ni API nueva |

Se eligió el paquete específico para evitar A-Frame y el paquete completo de AR.js.
Se verificaron metadatos npm, artefactos y documentación oficiales. Versiones fijadas
en package.json/package-lock.json; no se usan scripts CDN, servicios ni modelos externos.

**Advertencia importante:** ar.mjs del adaptador preempaqueta Axios **1.13.1**. El
override resuelve los tres avisos altos que npm audit propagaba desde Axios, pero no
reescribe ese código incrustado. Un audit sin hallazgos no certifica el bundle.
En esta prueba el motor solo carga dos URLs constantes locales; no se aceptan URLs
del usuario. La CSP de ar.html limita conexiones al mismo origen y HMR loopback.
El módulo no procesa formularios remotos, autenticación ni configuraciones Axios
aportadas por usuarios. Esto reduce superficie; no elimina los defectos upstream.
**No distribuir comercialmente este empaquetado** sin resolver el componente incrustado,
revisar avisos y licencias. No se ejecutó npm audit fix --force.

Los avisos y licencias se incluyen en `public/ar-assets/`, accesibles desde la página.
camera_para.dat y patt.hiro se copiaron sin cambios del paquete; hiro.svg se generó
desde los primeros 256 valores del patrón, con borde negro de ratio 0.5 y margen blanco.
No se modificaron las bibliotecas. Conservar LGPL y evaluar sus obligaciones de fuente,
reemplazo y distribución antes de producto comercial; presupuesto cero no elimina esto.

Fuentes: [repositorio oficial experimental](https://github.com/AR-js-org/AR.js-threejs),
[marcadores AR.js](https://ar-js-org.github.io/AR.js-Docs/marker-based/),
[licencia ARToolKit](https://github.com/AR-js-org/artoolkit5-js/blob/master/LICENSE),
[WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer).

## Responsabilidades y ciclo de vida

- `ar.html` y `src/ar/main.tsx`: entrada independiente y tema existente; build multipágina.
- `ArFeasibility.tsx`: acciones explícitas, mensajes seguros, generación de sesión para
  descartar resultados obsoletos, cleanup al desmontar/pagehide/ocultarse.
- `session.ts`: propietario síncrono de recursos, aunque haya permisos pendientes;
  getUserMedia sin audio, cámara trasera preferida y resolución moderada. Importa AR.js
  solo en modo cámara. El permiso tardío de una sesión cancelada detiene sus pistas.
- `tankScene.ts`: tres mallas sencillas compartidas por RA y 3D; dispose de geometrías
  y materiales. Sin actualizaciones React por fotograma, sombras o animaciones decorativas.
- Controlador AR.js: calibración local, patrón Hiro, listener getMarker propio y matrices
  del marcador. Se evita ArMarkerControls porque su implementación instala un listener
  anónimo y un timer diferido difíciles de liberar desde dispose. Listener explícito,
  detección acotada a 30 Hz, render separado y estado React solo ante cambio de seguimiento.
- Ambos planos video/canvas comparten proporción, sin recortes distintos. El modelo se
  oculta al perder el marcador. La calibración incluida es genérica: no es calibración
  metrológica del S22 ni garantiza ausencia de desalineación/temblor.

Detener cancela RAF, listeners, timeout, pistas y video; libera controlador, materiales,
geometrías, renderer y contexto WebGL. Inicialización del motor: timeout de 20 segundos.
El navegador no permite cancelar programáticamente el cuadro de permiso pendiente;
si se autoriza después de detener, las pistas se liberan al recibirse. Cambiar a otra
pestaña detiene la prueba intencionalmente; regresar requiere iniciar de nuevo.
WebAssembly/módulos compilados pueden quedar en caché del navegador hasta cerrar la
página: liberar sesión no promete devolver inmediatamente toda la memoria del proceso.

## Ejecución aislada

Desde la raíz, tras instalar las dependencias del repositorio:

~~~powershell
Set-Location frontend
npm.cmd ci
npm.cmd run ar
~~~

Visitar **http://127.0.0.1:5183/ar.html**, no el dashboard en `/`. No hace falta iniciar
FastAPI, copiar .env ni utilizar certificados o credenciales. El servidor escucha solo
127.0.0.1; strictPort rechaza ocupantes, sin detenerlos. No utilizar Iniciar-AquaSmart.bat
para esta prueba. El dashboard normal sigue en sus puertos habituales; no usarlo para
crear reportes de prueba. Ejecutar npm ci únicamente cuando los procesos que usan esas
dependencias estén detenidos por su propietario, o en otra copia del repositorio.
Si las dependencias ya están instaladas, ejecutar solo npm.cmd run ar.
Detener el servidor de la prueba con Ctrl+C en su propia consola.

## Samsung S22 por USB (sin publicar servicios)

1. Chrome actualizado en teléfono y computadora; cable USB de datos. S22 5G figura en
   [compatibilidad ARCore](https://developers.google.com/ar/devices/), pero AR.js usa
   getUserMedia/WebGL, no requiere sesión WebXR ni certifica cualquier navegador.
2. Habilitar Opciones de desarrollador y Depuración USB en Android. Autorizar únicamente
   esta computadora de confianza; puede requerir controlador USB de Samsung en Windows.
3. Mantener `npm.cmd run ar` abierto. No cambiar host a 0.0.0.0 ni reglas de firewall.
4. Chrome escritorio: `chrome://inspect/#devices` → Discover USB devices. Desbloquear
   teléfono, aceptar autorización y confirmar que aparece.
5. Port forwarding → Add rule: puerto del dispositivo **5183**, destino **127.0.0.1:5183**.
   Activar reenvío. No reenviar 8000: esta prueba no utiliza API ni base de datos.
6. En Chrome del teléfono abrir **http://localhost:5183/ar.html**. localhost en el teléfono
   apunta al reenvío USB. Es la excepción segura de desarrollo: no ignorar certificados
   ni activar flags que permitan orígenes inseguros. Para producción hará falta HTTPS.
7. Antes de conceder cámara, probar **Ver en 3D sin cámara** y **Detener prueba**.
8. En computadora/segunda pantalla abrir http://127.0.0.1:5183/ar-assets/hiro.svg, o imprimir
   el SVG completo en papel blanco. Borde y margen visibles, sin recorte ni reflejos.
   No cambiar de pestaña en el teléfono para mostrar el marcador: eso detiene su cámara.
9. En teléfono pulsar **Iniciar cámara**, permitirla y encuadrar el marcador plano con
   buena iluminación. Buscar “Marcador Hiro detectado” y tanque anclado. Cubrirlo,
   comprobar búsqueda/ocultación, descubrirlo y comprobar recuperación.
10. Detener y confirmar que el indicador de cámara desaparece; reiniciar tres veces.
    Probar negar permiso, orientación vertical/horizontal y cámara ocupada.
11. Usar cinco minutos y registrar FPS observados, pausas, temperatura percibida,
    errores y estabilidad. FPS se refiere al render, no frecuencia de detección.
12. Salir, desactivar Port forwarding, revocar autorizaciones de depuración USB y
    detener solo el servidor de esta prueba. No compartir capturas con imágenes privadas.

[Guía oficial USB](https://developer.chrome.com/docs/devtools/remote-debugging/local-server/),
[contexto seguro](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia).
No utilizar túneles públicos ni instalar certificados no confiables.

## Pruebas y aceptación física pendiente

Validación completa aislada desde la raíz:

~~~powershell
.\backend\.venv\Scripts\python.exe -B backend/tools/run_ci.py
~~~

Incluye suites anteriores y HTTP real obligatorio con bases temporales. Pruebas nuevas:
inicio explícito, error saneado, cancelación/permisos tardíos, cambios de modo, callbacks
obsoletos, listener propio encontrado/perdido, liberación de mallas y contexto.

Con el servidor RA abierto, comprobación opcional con Edge instalado en Windows:

~~~powershell
node frontend/tools/check-ar-browser.mjs
~~~

Sin dependencias adicionales ni flags de seguridad debilitada. Perfil temporal y CDP
solo loopback; cierra su Edge propio y elimina solo ese perfil. Comprueba render WebGL
real, reinicios, ambos temas y anchos 1440/768/390/360, ausencia de desbordamiento,
excepciones y conexiones HTTP externas. Sustituye getUserMedia únicamente dentro del
perfil de pruebas por un stream de canvas sintético; el motor real AR.js reconoce,
pierde y recupera ese patrón. Verifica pistas terminadas. No activa cámara física.

La prueba en Edge pasó; se observaron aproximadamente 44–60 FPS en muestras breves
de la vista 3D de escritorio, tres geometrías y cuatro llamadas de dibujo. Esto **no**
es un benchmark del S22. El build informa chunks grandes (~529 kB de escena/Three y
~1.616 MB del motor antes de gzip); se conserva el aviso y la carga diferida. No hay
medición de consumo eléctrico, memoria sostenida ni temperatura en teléfono.

Aprobación física: sin activación automática; tanque anclado al Hiro; ocultación al
perderlo y recuperación; parar/reiniciar sin pistas activas; modo 3D ante rechazo;
ninguna imagen enviada/guardada; dashboard y reportes personales intactos. Registrar
modelo, Android, Chrome, luz y orientación. No avanzar al módulo definitivo si solo
funciona con flags inseguros, falla la liberación o la identificación es inestable.
La prueba física del S22 y la aprobación visual pertenecen al usuario y siguen pendientes.

### Resultado de ejecución local

Validación completa final: **300 backend + 75 frontend + 15 generador SQL = 390
aprobadas**, sin omisiones; incluye las cuatro integraciones HTTP reales y 16 pruebas
nuevas RA. TypeScript, build multipágina y git diff --check correctos. Cierre de los
servicios temporales confirmado como gradual. No se abrió la base personal.

La primera corrida completa tuvo una integración fallida al esperar la vista previa
de fotografía con el timeout predeterminado de un segundo. Se conservó la aserción y
se amplió únicamente esa espera a diez segundos, consistente con las operaciones
asíncronas cercanas; la repetición completa aprobó. No se cambió lógica del formulario.
Permanece el aviso existente de deprecación Starlette/httpx y el aviso Vite de chunks
grandes. npm audit del árbol instalado final: cero avisos; el riesgo del Axios
incrustado descrito arriba permanece. La revisión de patrones de secretos no encontró
coincidencias; no equivale a auditoría exhaustiva.
