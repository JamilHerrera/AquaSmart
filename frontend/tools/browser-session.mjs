// Installed Edge + Node only; synthetic canvas camera, never device camera/backend.
import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname, basename } from 'node:path'
import net from 'node:net'
import assert from 'node:assert/strict'


export async function withBrowser(endpoint, inspect) {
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
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || 'Browser evaluation failed')
  return result.result.value
}
try {
  const tabs = await until(async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()), 'Edge did not start')
  socket = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl)
  await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }))
  socket.addEventListener('message', event => {
    const data = JSON.parse(String(event.data))
    if (data.id && pending.has(data.id)) { const result = pending.get(data.id); pending.delete(data.id); data.error ? result.reject(new Error(`CDP command failed: ${data.error.message}`)) : result.resolve(data.result) }
    if (data.method === 'Runtime.exceptionThrown') errors.push(data.params.exceptionDetails.text)
    if (data.method === 'Network.requestWillBeSent') requests.push(data.params.request.url)
  })
  await call('Runtime.enable'); await call('Network.enable')
  await call('Page.navigate', { url: endpoint })
  return await inspect({ evaluate, call, until, delay, errors, requests });
} finally {
  if (socket?.readyState === WebSocket.OPEN) { try { await call('Browser.close') } catch {} socket.close() }
  await until(() => browser.exitCode !== null, 'Owned Edge did not exit', 10000).catch(() => { browser.kill() })
  assert(dirname(profile) === tmpdir() && basename(profile).startsWith('aquasmart-ar-browser-'), 'Unsafe temporary cleanup path')
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
}
}
