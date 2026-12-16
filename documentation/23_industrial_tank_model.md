# Fase 12.3 — Modelo industrial procedural

## Estado y alcance

Preparación: `main` limpio, igual a la referencia local `origin/main` en `f0aa2d3`,
merge del PR #15. Rama de trabajo: `feat/industrial-tank-model`.

El modelo industrial se genera con Three.js, sin archivos 3D externos, texturas,
Blender, dependencias nuevas ni servicios. Sus proporciones, anclajes, tuberías y
sensores son **ilustrativos**: no constituyen planos hidráulicos certificados.
No se modifican backend, SQLite, UUID, reglas IoT ni consultas/polling.

## Responsabilidades y conexiones

```mermaid
flowchart LR
  Overview --> Dashboard
  Dashboard --> TankViewer
  Dashboard --> TankScanner
  TankViewer --> ModelSession
  TankScanner --> ArUcoOverlay
  ModelSession --> TankFactory
  ArUcoOverlay --> TankFactory
  TankFactory --> IndustrialTank
  ModelSession --> SceneLighting
  ArUcoOverlay --> SceneLighting
  TankViewControls --> ViewMode
  ViewMode --> IndustrialTank
  Overview --> WaterLevel
  WaterLevel --> IndustrialTank
```

- `src/ar/industrialTank.ts`: construcción y materiales del único modelo industrial;
  modos de presentación; cachés limitadas a cada instancia para que cerrar un visor
  no libere recursos de otro. No conoce cámaras, API, tanques UUID ni detección.
- `tankScene.ts`: fachada común `createTank(true)`, `setTankLevel`, `setTankViewMode`
  y `disposeTank`. Mantiene el esquema mínimo de tres meshes exclusivamente para
  compatibilidad con el laboratorio histórico y sus pruebas; no hay una segunda
  versión industrial para ArUco.
- `sceneLighting.ts`: iluminación hemisférica y dos luces direccionales compartidas,
  sin sombras ni mapas de entorno/texturas remotas.
- `TankViewControls.tsx`: controles nativos con selección accesible, reutilizados en
  ambos visores. Solo cambia presentación, nunca telemetría ni estado de sensores.
- `modelSession.ts`: instancia, iluminación, OrbitControls, zoom/reset y recursos
  del visor; aplica cambios de modo sobre el modelo existente, sin recrear sesión.
- `aruco/overlay.ts`: el mismo modelo y luces bajo el anclaje de pose ya existente;
  conserva escala 0,6, conversión de ejes y guardas de identidad/pose. Reutiliza una
  matriz y actualiza proyección/tamaño únicamente cuando cambia la resolución.
- `TankViewer.tsx` y `aruco/TankScanner.tsx`: selección de modo y datos del mismo
  Overview. El modo seleccionado se conserva al iniciar/reiniciar la captura.

Flujo de datos: Overview → sensor de nivel del UUID seleccionado → porcentaje
original → `setTankLevel` → altura visual. Los paneles de capacidad, caudales,
comunicación y alertas siguen recibiendo sus datos actuales. No hay medición física
mediante cámara ni conversión automática de porcentaje de altura a volumen.

## Construcción y modos

Cuerpo cilíndrico de 24 segmentos; tapa, registro y asa; base, cuatro soportes y
placas de anclaje; entrada azul grisácea y salida bronce; codos, conexiones, bridas,
válvulas y volantes; tornillería hexagonal instanciada; sensor de nivel y dos sensores
de caudal con carcasa/display esquemáticos. Materiales metálicos de rugosidad
moderada y agua azul semitransparente, sin animación hidráulica.

- **Exterior:** envolvente opaca para reconocer la estructura completa.
- **Transparente:** envolvente al 20 % para consultar el agua; modo inicial, conserva
  la prioridad del nivel de almacenamiento del visor anterior.
- **Sensores:** envolvente al 7 %, estructura atenuada y emisividad moderada de las
  carcasas; no añade selección/interacción de sensores ni luces animadas.

El volumen de agua mantiene altura máxima interna de 0,9 unidades y escala
`porcentaje / 100`. Se conservan exactamente 0 %, 15 %, 50 %, 65 % y 100 %.
Lectura ausente: agua oculta, metadata `null` y panel “Sin muestras”, sin fabricar un
cero. El clamp es exclusivamente visual; no altera el valor original ni reglas.

## Recursos y rendimiento medido

Geometrías repetidas se comparten dentro de la instancia; los 24 tornillos se dibujan
con un `InstancedMesh`. Los nueve materiales también se reutilizan. Al cerrar se
liberan geometrías/materiales únicos una sola vez y los buffers de instancias; dos
tanques simultáneos poseen recursos independientes. No se activa antialiasing extra,
sombras, partículas, texturas, modelos comerciales ni LOD complejo.

`tools/measure-tank-browser.mjs` se ejecutó antes y después, en Edge headless con
entrada 640×480, pixel ratio 1, misma cámara y dos luces fijas para comparar ambos
modelos bajo las mismas condiciones. Diez calentamientos y 120 muestras; render
seguido de `gl.finish()` para incluir la espera de finalización gráfica.

| Métrica | Básico anterior | Industrial |
| --- | ---: | ---: |
| Meshes, incluida la tanda instanciada | 8 | 40 |
| Geometrías únicas | 8 | 21 |
| Materiales únicos | 8 | 9 |
| Llamadas de dibujo | 9 | 42 |
| Triángulos reportados por renderer | 888 | 2.724 |
| Mediana render + espera GPU | 0,7 ms | 1,3 ms |
| P95 | 1,8 ms | 3,4 ms |
| Geometrías del renderer tras liberar | 0 | 0 |

El coste aumenta: no se afirma que sea una optimización frente al esquema básico.
Es una muestra local, no un benchmark estadístico ni FPS de cámara física. No incluye
reconocimiento/pose/captura y el benchmark usa dos luces controladas; el visor final
usa el helper compartido de tres luces. La estabilidad física depende del dispositivo.
Las pruebas limitan el modelo a ≤50 meshes, <25 geometrías y <4.000 triángulos.
Una repetición posterior del industrial observó mediana 1,3 ms y P95 2,9 ms,
con los mismos conteos y cero geometrías tras liberar; muestra variabilidad normal.

## Verificación y artefactos

Resultado de la corrida completa aislada: **300 backend + 148 frontend + 15 SQL =
463 aprobadas**, incluidas cuatro integraciones HTTP reales y sin omisiones.
TypeScript, Vite y el escaneo de artefactos aprobaron. Los servicios temporales
se cerraron mediante su mecanismo propio, sin detener la instancia personal.
Se conservan las 450 pruebas previas y se añaden 13 regresiones para componentes,
modos, niveles solicitados/ausentes, compartición y liberación, independencia entre
instancias y cambios de modo sin reiniciar cámara o sesión. Los valores finales
de ejecución corresponden a esta fase, no a una validación física.

Verificadores Edge sobre datos sintéticos, sin backend ni cámara física:

- `check-industrial-browser.mjs`: visor real, modos y capturas, niveles, ambos temas
  a 1440/768/390/360 px y cierre.
- `check-scanner-browser.mjs`: el mismo modelo industrial sobre stream sintético,
  IDs 0/1/2, actualización visible del agua, píxeles de los tres modos,
  pérdida/recuperación y limpieza.
- `check-model-browser.mjs`: render, zoom/reset y recursos del visor sin cámara.

Las capturas generadas son temporales, fuera del repositorio y exclusivamente
sintéticas. Se inspeccionaron los tres modos; no son fotografías de un tanque real.
Una captura inicial falló en CDP y pasó al repetirla; no se alteraron criterios de
reconocimiento ni se ocultó esa limitación del ensayo gráfico.

`npm run build` conserva la revisión del grafo y firmas de artefactos para excluir
AR.js, ARToolKit y Axios. No cambia ninguna dependencia ni el laboratorio AR.js.
El chunk Three.js grande y la deprecación Starlette/httpx siguen siendo avisos
conocidos, no se añaden paquetes para silenciarlos.
El chunk gráfico compartido pasó de 518,77 a 530,19 kB minificados; es coste de
geometría/materiales/código, sin nuevas dependencias. No equivale a memoria GPU.

## Comandos reproducibles

Desde la raíz, para la validación completa aislada:

```powershell
.\backend\.venv\Scripts\python.exe -B backend/tools/run_ci.py
```

Desde `frontend`, con dependencias existentes:

```powershell
npm.cmd run lab:aruco
# Otra consola, sin detener la instancia personal:
node tools/measure-tank-browser.mjs
node tools/check-industrial-browser.mjs
node tools/check-scanner-browser.mjs
node tools/check-model-browser.mjs
npm.cmd run build
```

Los verificadores usan el laboratorio loopback 5184; si ya funciona no iniciarlo
de nuevo. No detener propietarios ajenos si el puerto está ocupado.

## Validación visual y física pendiente

1. En AquaSmart abierto, recargar el frontend y entrar a Tanques → Visualización 3D.
2. Rotar y acercar: revisar tapa/registro, cuatro soportes, bridas/tornillos, codos,
   válvulas y los tres sensores. Restablecer la perspectiva.
3. Comparar Exterior, Transparente y Sensores. El valor numérico debe permanecer
   igual al cambiar de modo. Revisar colores y legibilidad en claro/oscuro.
4. Iniciar los escenarios existentes y comprobar que el agua sigue las lecturas.
   Las pruebas aisladas cubren los cinco niveles exactos y lectura ausente; no
   cambiar semillas ni datos personales para reproducirlos manualmente.
5. Escanear los IDs 0, 1 y 2. Comprobar el mismo modelo, datos/alertas correctos,
   cambios de modo, pérdida/recuperación y cámara apagada tras cerrar.
6. Valorar alineación, tamaño y fluidez física. No rebajar guardas de pose para forzar
   una representación cuando la escena es ambigua. La pose continúa aproximada.

**Experiencia física y aprobación visual final: pendientes del usuario.** No se
implementan sensores interactivos, animación de circulación, IA o autenticación.
