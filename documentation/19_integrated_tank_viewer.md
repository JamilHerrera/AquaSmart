# Visualización 3D y RA desde AquaSmart — fase 12.2 reorientada

> Fase 12.2.2 vigente: visor integrado solo 3D; AR.js aislado en laboratorio,
> js-aruco2 2.0.0 experimental. Los apartados 12.2/12.2.1 siguientes son antecedentes.
> Comandos, estructura, licencias, pruebas y limitaciones: [evaluacion controlada](21_aruco_controlled_evaluation.md).

Actualización 12.2.1: [marcador nítido, perfiles y estabilidad](20_ar_recognition_stability.md)
en el mismo visor. Hiro se conserva; la RA básica de laptop fue validada por el usuario,
pero la optimización requiere nueva prueba física. Los parámetros anteriores de abajo
describen el punto de partida; para valores actuales utilizar la guía enlazada.

## Funcionalidad vigente

En la rama `feat/ar-feasibility` se conserva la prueba independiente y se incorpora
**Visualización 3D** en cada tarjeta de Tanques. El usuario autorizó priorizar computadora;
el Samsung S22 y USB ya no son requisitos. No se cambió de rama ni descartó trabajo.

El visor abre dentro del dashboard: tanque transparente, nivel de agua proporcional a
la lectura de nivel, capacidad nominal, caudales, alertas del tanque, tuberías de entrada
y salida y tres esferas de sensores. Posiciones propuestas: nivel arriba (menta),
entrada junto a tubería azul, salida junto a tubería ámbar. No son ubicaciones calibradas.
Si falta un sensor se indica; su esfera representa una propuesta, no un dispositivo instalado.

Arrastrar con botón izquierdo gira, rueda/pinza acerca/aleja; existen botones Acercar,
Alejar y Restablecer perspectiva. OrbitControls ya forma parte de Three.js: ninguna
dependencia nueva. Distancia acotada para evitar atravesar el modelo. Rotación no es
una modificación del tanque ni se persiste. Ambos temas reutilizan variables existentes.

El Overview de App es la única fuente. El visor no ejecuta fetch ni polling: el nivel
actualiza la malla existente, sin reiniciar renderer o cámara. Tuberías y sensores son
esquemáticos, no tienen animación de flujo. Porcentaje no equivale automáticamente a
volumen; no se calcula volumen físico sin geometría/calibración. Lecturas ausentes
ocultan agua y muestran Sin muestras, no cero inventado. Sensor offline conserva la
última lectura identificándola como tal. Todo el monitoreo actual sigue siendo simulado.

## Cámara integrada o USB

**Activar realidad aumentada** solicita permiso solo al pulsarlo. Preferencia frontal/
cámara predeterminada del navegador, compatible con laptop y webcam USB; no enumera
ni solicita micrófono. Para elegir otra cámara, configurar el dispositivo predeterminado
en los permisos de cámara de Chrome/Edge y volver a abrir el modo RA.

El marcador Hiro existente ancla el modelo del tanque seleccionado manualmente.
No identifica qué tanque físico se está mirando. Encontrado/perdido se informa y la
geometría se oculta al perder referencia. **Volver a 3D sin cámara** detiene la pista y
reconstruye el modo con ratón. Cerrar, Escape, desmontaje o pestaña oculta liberan sesión;
si se ocultó, elegir un modo reanuda con una sesión nueva. Se ignoran resultados tardíos.
El permiso pendiente no puede cancelarse desde JavaScript, pero una pista recibida
después de cancelar se detiene inmediatamente. Sin grabar, transmitir ni guardar imágenes.

## Seguridad de dependencias: riesgo abierto, no oculto

Se inspeccionó el artefacto distribuido: @ar-js-org/ar.js-threejs 0.3.3 contiene Axios
1.13.1 incrustado, además de la dependencia de su ARToolKit transitivo. El override
anterior no reemplazaba ese código. **Se retiró** y se sincronizó el lockfile; npm audit
informa tres entradas de severidad alta: Axios y propagación por ARToolKit/adaptador.
No se ejecutó audit fix --force, no se downgradearon paquetes ni se silenció el aviso.

La reutilización queda limitada a esta demo local sintética: modo cámara bajo acción
explícita, URLs de calibración/patrón constantes del mismo origen, sin URLs/opciones
Axios del usuario, sin credenciales ni datos privados en el motor. La vista 3D no carga
el adaptador hasta activar RA. Estas medidas reducen superficie, **no corrigen** Axios
ni certifican el bundle. Algunos avisos son específicos de Node y otros requieren
contaminación de prototipos; no asumir ausencia de riesgo solo por ejecutarlo en navegador.
El visor muestra una advertencia al activar RA y detalla el riesgo en su ayuda.

**Bloqueo para producción comercial:** sustituir el empaquetado por un build upstream
verificablemente corregido o evaluar el nuevo motor modular en una fase autorizada.
No añadir ahora otro ecosistema alpha con más dependencias solo para limpiar audit.
Se investigó [artoolkit5-ts](https://github.com/AR-js-org/artoolkit5-ts): reemplazo modular
pero declarado alpha y API distinta; requiere evaluación, no es sustitución transparente.
[Adaptador actual](https://github.com/AR-js-org/AR.js-threejs),
[cadena upstream](https://github.com/AR-js-org/AR.js/blob/master/package-lock.json).

Licencias MIT del adaptador/Three.js y LGPL-3.0 de ARToolKit se mantienen accesibles en
`public/ar-assets`; revisar obligaciones de distribución antes de comercialización.
El bundle AR ronda 1.6 MB antes de gzip y la escena/Three ronda 547 kB: carga diferida,
no rendimiento móvil garantizado. Compilación avisa del tamaño; no se elevó el umbral
para ocultarlo. No se ha medido consumo sostenido de batería/memoria/temperatura.

## Prueba manual desde computadora

1. Con dependencias instaladas, usar la instancia habitual de AquaSmart si ya está
   funcionando. Si no hay otra sesión, abrir Iniciar-AquaSmart.bat. No cerrar sesiones
   ajenas ni repetir instalador sobre procesos activos. No requiere .env ni Supabase.
2. En http://127.0.0.1:5173, ir a Tanques y pulsar Visualización 3D de uno de ellos.
3. Comprobar nombre, capacidad, nivel y caudales contra su tarjeta. Girar, acercar,
   alejar y restablecer. Verificar tuberías y tres propuestas de sensores.
4. Cerrar, iniciar un escenario desde los controles existentes y reabrir el visor:
   comprobar cómo cambia el agua sin recargar. No crear reportes de prueba en la base personal.
5. Probar tema claro/oscuro, Escape y retorno del foco al botón. En tablet/teléfono,
   el visor apila escena/información; escritorio no necesita dispositivo adicional.
6. Cerrar y abrir otro tanque; los datos y alertas deben corresponder al seleccionado.

### Cámara de laptop

1. Usar Chrome o Edge en localhost/127.0.0.1; HTTPS será obligatorio fuera del contexto
   local seguro. No desactivar seguridad ni instalar certificados no confiables.
2. Abrir en otra pantalla o imprimir http://127.0.0.1:5173/ar-assets/hiro.svg completo.
   Evitar mostrarlo en la misma pantalla que toma la webcam si esta no puede encuadrarlo.
3. En visor pulsar Activar realidad aumentada y conceder cámara. Si se necesita webcam
   USB, seleccionarla previamente en Chrome/Edge como cámara predeterminada del sitio.
4. Encuadrar marcador plano, completo, con luz suficiente. Verificar modelo anclado;
   cubrir y descubrir para comprobar pérdida/recuperación. No se mide agua por visión.
5. Volver a 3D sin cámara; confirmar indicador de captura apagado. Repetir tres veces.
6. Probar rechazo de permiso y cámara ocupada por otra app; debe informar y permitir
   retornar a 3D. Ocultar pestaña y regresar: no reactivar captura automáticamente.

La cámara física de laptop/USB **no está validada** por las pruebas sintéticas. Registrar
navegador, cámara elegida, iluminación, estabilidad y resultado de liberación. Si falla,
conservar modo 3D y reportar el mensaje sin compartir imágenes privadas.

## Pruebas y arquitectura de ampliación

Las 390 pruebas previas se conservan. Nuevas regresiones: valores/rerender sin fetch,
zoom/reset, permisos saneados/retorno, cancelación tardía, agua 0/100/null y sensores.
Ejecutar desde raíz:

~~~powershell
.\backend\.venv\Scripts\python.exe -B backend/tools/run_ci.py
~~~

El verificador Edge `check-ar-browser.mjs` conserva el modo laboratorio y añade
`<url-frontend> --integrated <url-api-aislada>`: solo loopback y API distinta de 8000.
Para esta fase se usó copia temporal con espacios, sin .env/SQLite personal, dependencias
reutilizadas y CORS/Origin adaptados exclusivamente en la copia a puertos efímeros.
No se debilitó CORS real ni seguridad del navegador. Comprueba píxeles de rotación/reset,
ambos temas/cuatro anchos, nivel desde simulación HTTP real y RA con canvas sintético.
Esto prueba integración, no lente, enfoque, permisos reales o estabilidad física.

Scene conserva nombres de piezas y Session concentra cámara/controles/render. En fases
futuras pueden añadirse picking de sensores, flujo, diagnóstico visual, vista explosionada,
instalación y correspondencia de marcadores. No se implementan anticipadamente ni se
crea un sistema de plugins. Seguimiento espacial no es IA entrenada ni medición física.

### Evidencia final local

Suite completa: **300 backend, 83 frontend y 15 generador SQL: 398 aprobadas**, incluidas
las cuatro integraciones HTTP obligatorias, sin omisiones. Se conservaron las 390
previas y se añadieron ocho regresiones. TypeScript, Vite y git diff --check correctos.
Permanece la advertencia existente de Starlette/httpx y el tamaño de chunks.

Edge real, copia/puertos/SQLite temporales: visor con ambos temas y cuatro anchos sin
desbordamiento, giro por ratón con cambio de píxeles, zoom/restablecimiento, agua
actualizada por el simulador HTTP, marcador sintético encontrado/perdido/recuperado,
retorno a 3D y Escape. Servicios temporales cerrados gradualmente, árboles vacíos y
puertos liberados. No se utilizó la base personal ni se capturó cámara física.
Durante preparación se corrigió una expectativa de test decimal (Honduras usa punto)
y el verificador CDP para devolver booleanos en lugar de intentar serializar nodos DOM.
Los primeros intentos de navegador no se cuentan como aprobados; el último fue correcto.
La auditoría vuelve a mostrar tres avisos altos; no se interpreta esto como seguridad resuelta.

Comprobación adicional final: Escape devuelve el foco al botón del tanque, incluyendo
el replay de efectos de StrictMode. Se corrigió la limpieza del dialog nativo y se
verificó otra vez en Edge; las capturas de la escena usan coordenadas de documento
para no comparar un área vacía cuando el botón enfocado desplaza la página. La prueba
final de navegador aprobó. Tras ese ajuste también aprobaron las seis regresiones
del visor y TypeScript/build; no fue necesario repetir backend sin cambios.
