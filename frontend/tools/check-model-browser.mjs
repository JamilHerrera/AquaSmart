import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { withBrowser } from './browser-session.mjs'
const root = resolve('.').replaceAll('\\', '/')
await withBrowser('http://127.0.0.1:5184/', async ({ evaluate, call, until, delay, errors }) => {
  await until(() => evaluate("document.querySelector('h1')?.textContent.includes('ArUco')"), 'Test server not available')
  await evaluate(`(async()=>{
    const {createSession}=await import(${JSON.stringify(`/@fs/${root}/src/ar/modelSession.ts`)});
    const container=document.createElement('div');container.style.cssText='width:100%;max-width:640px;aspect-ratio:4/3';document.body.prepend(container);
    const session=createSession(container,{level:35,onFailure:()=>{window.modelFailure=true}});await session.ready;
    window.modelFixture={container,session};
  })()`)
  await until(() => evaluate("window.modelFixture.container.querySelector('canvas')?.dataset.rendered==='true'"), 'Production model failed to render')
  const before = (await call('Page.captureScreenshot')).data
  await evaluate('window.modelFixture.session.zoom(.8)'); await delay(150)
  assert.notEqual((await call('Page.captureScreenshot')).data, before, 'Zoom did not change rendered pixels')
  await evaluate('window.modelFixture.session.reset();window.modelFixture.session.setLevel(72.5)')
  assert.equal(await evaluate("window.modelFixture.container.querySelector('canvas').dataset.level"), '72.5')
  for (const width of [1440, 768, 390, 360]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false })
    for (const theme of ['light', 'dark']) {
      await evaluate(`document.documentElement.dataset.theme='${theme}'`)
      await delay(80)
      assert(await evaluate('document.documentElement.scrollWidth<=innerWidth'), `Overflow ${width}/${theme}`)
    }
  }
  await evaluate('window.modelFixture.session.stop();window.modelFixture.session.stop()')
  assert.equal(await evaluate("window.modelFixture.container.querySelectorAll('canvas').length"), 0)
  assert(!(await evaluate('window.modelFailure===true')))
  assert.equal(errors.length, 0)
  console.log('Production Three.js model: real Edge rendering, zoom, reset, level, both themes/four widths, owned cleanup; no backend or physical camera.')
})
