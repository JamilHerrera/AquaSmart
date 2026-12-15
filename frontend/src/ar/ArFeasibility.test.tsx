import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup } from '@testing-library/react'
import { ArFeasibility } from './ArFeasibility'
import { createSession, type SessionOptions } from '../../labs/arjs/session'

vi.mock('../../labs/arjs/session', () => ({ createSession: vi.fn() }))
const start = vi.mocked(createSession)
beforeEach(() => vi.clearAllMocks())
afterEach(cleanup)

describe('AR feasibility lifecycle', () => {
  it('does not start camera or rendering on mount', () => {
    render(<ArFeasibility />)
    expect(start).not.toHaveBeenCalled()
    expect(screen.getByRole('status').textContent).toContain('apagada')
    expect(screen.getByText(/no representa una medición física/)).toBeTruthy()
  })
  it('starts explicitly, announces marker found/lost and stops its owned session', async () => {
    const stop = vi.fn()
    let callbacks: SessionOptions
    start.mockImplementation((_container, options) => { callbacks = options; return { stop, ready: Promise.resolve() } })
    render(<ArFeasibility />)
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar cámara' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Ver en 3D sin cámara' }).hasAttribute('disabled')).toBe(false))
    act(() => callbacks.onTracking(true))
    expect(screen.getByRole('status').textContent).toContain('detectado')
    act(() => callbacks.onTracking(false))
    expect(screen.getByRole('status').textContent).toContain('Buscando')
    fireEvent.click(screen.getByRole('button', { name: 'Detener prueba' }))
    expect(stop).toHaveBeenCalledOnce()
  })
  it.each(['NotAllowedError', 'NotFoundError', 'NotReadableError', 'SecurityError', 'Error'])(
    'shows a safe error for %s and permits the 3D alternative', async name => {
      start.mockReturnValue({ stop: vi.fn(), ready: Promise.reject(new DOMException('private internal detail', name)) })
      render(<ArFeasibility />)
      fireEvent.click(screen.getByRole('button', { name: 'Iniciar cámara' }))
      expect((await screen.findByRole('alert')).textContent).not.toContain('private internal detail')
      expect(screen.getByRole('button', { name: 'Ver en 3D sin cámara' }).hasAttribute('disabled')).toBe(false)
    })
  it('ignores a late start result after cancellation and cleans up on unmount', async () => {
    let resolve!: () => void
    const stop = vi.fn()
    start.mockReturnValue({ stop, ready: new Promise<void>(done => { resolve = done }) })
    const { unmount } = render(<ArFeasibility />)
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar cámara' }))
    fireEvent.click(screen.getByRole('button', { name: 'Detener prueba' }))
    await act(async () => resolve())
    expect(screen.getByRole('status').textContent).toContain('detenida')
    expect(stop).toHaveBeenCalledOnce()
    unmount()
  })
  it('releases the previous mode, stops on pagehide and ignores stale callbacks', async () => {
    const stopCamera = vi.fn(), stopModel = vi.fn()
    let old!: SessionOptions
    start.mockImplementationOnce((_container, options) => { old = options; return { stop: stopCamera, ready: Promise.resolve() } })
      .mockReturnValueOnce({ stop: stopModel, ready: Promise.resolve() })
    const { unmount } = render(<ArFeasibility />)
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar cámara' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Ver en 3D sin cámara' }).hasAttribute('disabled')).toBe(false))
    fireEvent.click(screen.getByRole('button', { name: 'Ver en 3D sin cámara' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Vista 3D'))
    expect(stopCamera).toHaveBeenCalledOnce()
    act(() => old.onTracking(true))
    expect(screen.getByRole('status').textContent).toContain('Vista 3D')
    act(() => window.dispatchEvent(new Event('pagehide')))
    expect(stopModel).toHaveBeenCalledOnce()
    unmount()
  })
  it('stops an active session when the component unmounts', async () => {
    const stop = vi.fn()
    start.mockReturnValue({ stop, ready: Promise.resolve() })
    const { unmount } = render(<ArFeasibility />)
    fireEvent.click(screen.getByRole('button', { name: 'Ver en 3D sin cámara' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Vista 3D'))
    unmount()
    expect(stop).toHaveBeenCalledOnce()
  })
  it('stops the camera on backgrounding instead of keeping hidden capture active', async () => {
    const stop = vi.fn()
    start.mockReturnValue({ stop, ready: Promise.resolve() })
    render(<ArFeasibility />)
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar cámara' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Ver en 3D sin cámara' }).hasAttribute('disabled')).toBe(false))
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    expect(stop).toHaveBeenCalledOnce()
    expect(screen.getByRole('status').textContent).toContain('detenida')
    hidden.mockRestore()
  })
})
