// Installed Edge + Node only; synthetic canvas camera, never device camera/backend.
import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname, basename } from 'node:path'
import net from 'node:net'
import assert from 'node:assert/strict'

const endpoint = process.argv[2] || 'http://127.0.0.1:5183/ar.html'
const integrated = process.argv.includes('--integrated')
const address = new URL(endpoint)
assert(['127.0.0.1', 'localhost'].includes(address.hostname), 'Only loopback servers allowed')
const profile = await mkdtemp(join(tmpdir(), 'aquasmart-ar-browser-'))
const probe = net.createServer()
await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve))
const port = probe.address().port
await new Promise(resolve => probe.close(resolve))
const browser = spawn(join(process.env['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe'),
  ['--headless=new', `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1',
    `--user-data-dir=${profile}`, '--no-first-run', endpoint], { stdio: 'ignore', windowsHide: true })
let socket
let serial = 0
const pending = new Map()
const errors = []
const requests = []
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
async function until(callback, message, timeout = 20000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) { try { const result = await callback(); if (result) return result } catch {} await delay(150) }
  throw new Error(message)
}
async function call(method, params = {}) {
  const id = ++serial
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)) }, 10000)
    pending.set(id, { resolve: result => { clearTimeout(timeout); resolve(result) }, reject })
    socket.send(JSON.stringify({ id, method, params }))
  })
}
async function evaluate(expression) {
  const result = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (result.exceptionDetails) throw new Error('Browser evaluation failed')
  return result.result.value
}
try {
  const tabs = await until(async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()), 'Edge did not start')
  socket = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl)
  await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }))
  socket.addEventListener('message', event => {
    const data = JSON.parse(String(event.data))
    if (data.id && pending.has(data.id)) { const result = pending.get(data.id); pending.delete(data.id); data.error ? result.reject(new Error('CDP command failed')) : result.resolve(data.result) }
    if (data.method === 'Runtime.exceptionThrown') errors.push(data.params.exceptionDetails.text)
    if (data.method === 'Network.requestWillBeSent') requests.push(data.params.request.url)
  })
  await call('Runtime.enable'); await call('Network.enable')
  await call('Page.navigate', { url: endpoint })
  if (integrated) {
    await until(() => evaluate("document.querySelector('[aria-label^=\"Visualización 3D de\"]') !== null"), 'Dashboard tank controls missing')
    await evaluate("(() => { const button=document.querySelector('[aria-label^=\"Visualización 3D de\"]'); button.focus(); button.click() })()")
    await until(() => evaluate("document.querySelector('.viewer-stage canvas')?.dataset.rendered==='true'"), 'Integrated model not rendered')
    for (const width of [1440,768,390,360]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height:900, deviceScaleFactor:1, mobile:false })
      await delay(150)
      for (const theme of ['light','dark']) {
        await evaluate(`document.documentElement.dataset.theme='${theme}'`)
        assert(await evaluate("document.querySelector('dialog').scrollWidth <= document.querySelector('dialog').clientWidth + 1"), `Viewer overflow ${width}/${theme}`)
      }
    }
    await call('Emulation.setDeviceMetricsOverride', {width:1440,height:1000,deviceScaleFactor:1,mobile:false})
    const rectangle = await evaluate("(() => { const r=document.querySelector('.viewer-stage').getBoundingClientRect(); return {x:r.x,y:r.y,width:r.width,height:r.height,scale:1} })()")
    const scroll = await evaluate('({x:window.scrollX,y:window.scrollY})')
    const clip = { ...rectangle, x:rectangle.x+scroll.x, y:rectangle.y+scroll.y }
    await delay(200)
    const before = (await call('Page.captureScreenshot', {clip})).data
    await call('Input.dispatchMouseEvent', {type:'mouseMoved',x:rectangle.x+100,y:rectangle.y+100})
    await call('Input.dispatchMouseEvent', {type:'mousePressed',x:rectangle.x+100,y:rectangle.y+100,button:'left',buttons:1,clickCount:1})
    await call('Input.dispatchMouseEvent', {type:'mouseMoved',x:rectangle.x+210,y:rectangle.y+150,button:'left',buttons:1})
    await call('Input.dispatchMouseEvent', {type:'mouseReleased',x:rectangle.x+210,y:rectangle.y+150,button:'left',buttons:0,clickCount:1})
    await delay(200)
    assert((await call('Page.captureScreenshot',{clip})).data !== before, 'Mouse rotation did not change rendered pixels')
    await evaluate("[...document.querySelectorAll('dialog button')].find(b=>b.textContent==='Acercar').click()")
    await delay(200)
    const zoomed = (await call('Page.captureScreenshot',{clip})).data
    await evaluate("[...document.querySelectorAll('dialog button')].find(b=>b.textContent==='Restablecer perspectiva').click()")
    await delay(200)
    assert((await call('Page.captureScreenshot',{clip})).data !== zoomed, 'Reset did not change view')
    const api = new URL(process.argv[4])
    assert(['127.0.0.1','localhost'].includes(api.hostname) && api.port !== '8000', 'Only an isolated backend is allowed')
    const initial = await evaluate("document.querySelector('.viewer-stage canvas').dataset.level")
    const command = action => fetch(new URL('/monitoring/simulation',api), {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,scenario:'normal'})})
    assert((await command('start')).ok)
    await until(() => evaluate(`document.querySelector('.viewer-stage canvas')?.dataset.level !== ${JSON.stringify(initial)}`), 'Polling did not update the existing 3D level',15000)
    assert((await command('pause')).ok)
  } else {
  await until(() => evaluate("document.querySelector('h1')?.textContent.includes('realidad aumentada')"), 'AR page missing')
  assert.equal(await evaluate("document.querySelectorAll('video, canvas').length"), 0, 'Session started automatically')
  for (let cycle = 0; cycle < 2; cycle++) {
    await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Ver en 3D sin cámara').click()")
    await until(() => evaluate("document.querySelector('.ar-metrics')?.textContent.includes('FPS')"), 'Real WebGL model did not render')
    console.log(await evaluate("document.querySelector('.ar-metrics').textContent"))
    for (const width of [1440, 768, 390, 360]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false })
      await delay(150)
      for (const theme of ['light', 'dark']) {
        await evaluate(`document.documentElement.dataset.theme='${theme}'`)
        assert(await evaluate('document.documentElement.scrollWidth <= window.innerWidth'), `Horizontal overflow at ${width} (${theme})`)
      }
    }
    await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Detener prueba').click()")
    await until(() => evaluate("document.querySelectorAll('video,canvas').length===0"), 'Graphics not released')
  }
  }
  const marker = await fetch(new URL('/ar-assets/hiro.svg', endpoint))
  assert.equal(marker.status, 200)
  assert((await marker.text()).includes('<svg'))
  // Exercise the real AR.js/WASM engine with controlled frames. This does NOT
  // establish physical camera/phone compatibility or bypass a permission prompt.
  await evaluate(`(async () => {
    const marker = new Image(); marker.src='${integrated ? '/ar-assets/aquasmart.svg' : '/ar-assets/hiro.svg'}'; await marker.decode();
    window.arFixture = { marker, show:true, streams:[] };
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { configurable:true, value: async constraints => {
      clearInterval(window.arFixture.timer);
      const canvas=document.createElement('canvas'); canvas.width=constraints.video.width.ideal; canvas.height=constraints.video.height.ideal;
      const context=canvas.getContext('2d'); const size=canvas.height*.58;
      const draw=()=>{context.fillStyle='white';context.fillRect(0,0,canvas.width,canvas.height);if(window.arFixture.show){context.save();context.translate(canvas.width/2,canvas.height/2);context.rotate(window.arFixture.angle||0);context.drawImage(window.arFixture.marker,-size/2,-size/2,size,size);context.restore()}};
      draw();window.arFixture.timer=setInterval(draw,66);window.arFixture.stream=canvas.captureStream(15);window.arFixture.streams.push(window.arFixture.stream);
      return window.arFixture.stream;
    } });
    [...document.querySelectorAll('button')].find(b=>['Iniciar cámara','Activar realidad aumentada'].includes(b.textContent)).click();
  })()`)
  const statusSelector = integrated ? 'dialog [role=status]' : '[role=status]'
  await until(() => evaluate(`document.querySelector('${statusSelector}')?.textContent.includes('detectado')`), 'Synthetic Hiro not detected by real AR.js', 35000)
  await evaluate('window.arFixture.show=false')
  await until(() => evaluate(`['Buscando','perdido'].some(word=>document.querySelector('${statusSelector}')?.textContent.includes(word))`), 'Lost marker not reported')
  await evaluate('window.arFixture.show=true')
  await until(() => evaluate(`document.querySelector('${statusSelector}')?.textContent.includes('detectado')`), 'Marker not recovered')
  if (integrated) {
    const measure = async label => {
      await evaluate("(() => { const d=[...document.querySelectorAll('dialog details')].find(d=>d.textContent.includes('Diagnóstico técnico'));d.open=true })()")
      await until(() => evaluate("[...document.querySelectorAll('dialog details')].find(d=>d.textContent.includes('Diagnóstico técnico')).textContent.includes('Render ' )"), 'No optional diagnostics')
      await delay(1200)
      console.log(label + ': ' + await evaluate("[...document.querySelectorAll('dialog details')].find(d=>d.textContent.includes('Diagnóstico técnico')).querySelector('p:last-child').textContent"))
      await evaluate("[...document.querySelectorAll('dialog details')].find(d=>d.textContent.includes('Diagnóstico técnico')).open=false")
    }
    assert.equal(await evaluate("[...document.querySelectorAll('dialog details')].find(d=>d.textContent.includes('Diagnóstico técnico')).open"),false,'Diagnostics should start hidden')
    await measure('balanced synthetic')
    for (const profile of ['hd640','hd960']) {
      await evaluate(`(() => { const select=[...document.querySelectorAll('dialog select')].find(s=>[...s.options].some(o=>o.value==='balanced')); select.value='${profile}';select.dispatchEvent(new Event('change',{bubbles:true})) })()`)
      await until(() => evaluate(`document.querySelector('${statusSelector}')?.textContent.includes('detectado')`), `Synthetic profile ${profile} did not acquire`,35000)
      assert(await evaluate('window.arFixture.streams.slice(0,-1).every(s=>s.getTracks().every(t=>t.readyState==="ended"))'), 'Profile change leaked a previous stream')
      const expected = profile === 'hd640' ? '640 × 360' : '960 × 540'
      assert(await evaluate(`document.querySelector('dialog').textContent.includes(${JSON.stringify(expected)})`), 'Wrong processing size')
      await measure(profile + ' synthetic')
    }
    for (const angle of [Math.PI/2,Math.PI,3*Math.PI/2]) {
      await evaluate(`window.arFixture.angle=${angle}`)
      await delay(600)
      assert(await evaluate(`document.querySelector('${statusSelector}')?.textContent.includes('detectado')`), 'Rotated marker not detected')
    }
    await evaluate('window.arFixture.angle=0')
    await evaluate("(async()=>{const other=new Image();other.src='/ar-assets/hiro.svg';await other.decode();window.arFixture.marker=other})()")
    try {
      await until(() => evaluate(`document.querySelector('${statusSelector}')?.textContent.includes('perdido')`), 'Sporadic matches kept an unreliable pose visible')
    } catch (error) {
      await evaluate("[...document.querySelectorAll('dialog details')].find(d=>d.textContent.includes('Diagnóstico técnico')).open=true")
      await delay(1500)
      console.log('Pattern diagnostics: '+await evaluate("JSON.stringify({image:window.arFixture.marker.src,metrics:[...document.querySelectorAll('dialog details')].find(d=>d.textContent.includes('Diagnóstico técnico')).querySelector('p:last-child').textContent})"))
      console.log('Synthetic transition diagnostics: ' + await evaluate("JSON.stringify({status:document.querySelector('dialog [role=status]')?.textContent,error:document.querySelector('dialog [role=alert]')?.textContent,video:document.querySelector('dialog video')?.currentTime,stream:window.arFixture.stream.getTracks().map(t=>t.readyState)})"))
      throw error
    }
    await delay(1000)
    if (!await evaluate(`!document.querySelector('${statusSelector}')?.textContent.includes('detectado')`)) {
      await evaluate("[...document.querySelectorAll('dialog details')].find(d=>d.textContent.includes('Diagnóstico técnico')).open=true")
      await delay(1500)
      console.log('Wrong-input metadata: '+await evaluate("JSON.stringify({source:window.arFixture.marker.src,metrics:[...document.querySelectorAll('dialog details')].find(d=>d.textContent.includes('Diagnóstico técnico')).querySelector('p:last-child').textContent})"))
      throw new Error('Wrong marker reactivated tracking')
    }
    await evaluate('window.arFixture.show=false')
    await until(() => evaluate(`document.querySelector('${statusSelector}')?.textContent.includes('perdido')`), 'Pose did not expire on blank input')
    await evaluate("(async()=>{const other=new Image();other.src='/ar-assets/hiro.svg';await other.decode();window.arFixture.marker=other;window.arFixture.show=true})()")
    await delay(1500)
    assert(await evaluate(`!document.querySelector('${statusSelector}')?.textContent.includes('detectado')`), 'Wrong marker was accepted after a confirmed blank interval')
    await evaluate("(async()=>{const original=new Image();original.src='/ar-assets/aquasmart.svg';await original.decode();window.arFixture.marker=original})()")
    await until(() => evaluate(`document.querySelector('${statusSelector}')?.textContent.includes('detectado')`), 'Sharp marker not recovered')
    const details = await evaluate("(() => { const details=[...document.querySelectorAll('dialog details')].find(d=>d.textContent.includes('Diagnóstico técnico')); return details.open })()")
    assert.equal(details,false,'Diagnostics should be hidden by default')
  }
  await evaluate("[...document.querySelectorAll('button')].find(b=>['Detener prueba','Volver a 3D sin cámara'].includes(b.textContent)).click(); clearInterval(window.arFixture.timer)")
  assert(await evaluate("window.arFixture.stream.getTracks().every(track=>track.readyState==='ended')"), 'Synthetic stream not released')
  if (integrated) {
    await until(() => evaluate("document.querySelector('.viewer-stage canvas')?.dataset.rendered==='true'"), 'Camera-free model not restored')
    await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
    await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
    await until(() => evaluate("document.querySelector('dialog')===null"), 'Escape did not close viewer')
    assert(await evaluate("document.activeElement?.getAttribute('aria-label')?.startsWith('Visualización 3D de')"), 'Focus not restored to the tank action')
  }
  assert.equal(await evaluate("document.querySelectorAll('video,canvas').length"), 0)
  assert.equal(errors.length, 0, 'Uncaught browser exceptions')
  if (!integrated) assert(!requests.some(url => /^https?:/.test(url) && new URL(url).origin !== address.origin), 'External request detected')
  console.log('Edge real: 3D, restart/stop, both themes/four widths, AR.js synthetic marker found/lost/recovered and track cleanup verified. Physical camera/phone NOT tested.')
} finally {
  if (socket?.readyState === WebSocket.OPEN) { try { await call('Browser.close') } catch {} socket.close() }
  await until(() => browser.exitCode !== null, 'Owned Edge did not exit', 10000).catch(() => { browser.kill() })
  assert(dirname(profile) === tmpdir() && basename(profile).startsWith('aquasmart-ar-browser-'), 'Unsafe temporary cleanup path')
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
}
