import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { TankViewControls } from './TankViewControls'
afterEach(cleanup)
it('exposes labelled modes, selection and keyboard-accessible native buttons', () => {
  const change=vi.fn(),view=render(<TankViewControls value="transparent" onChange={change} />)
  expect(screen.getByRole('group',{name:'Modo del modelo'})).toBeTruthy()
  expect(screen.getByRole('button',{name:'Transparente'}).getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(screen.getByRole('button',{name:'Sensores'}));expect(change).toHaveBeenLastCalledWith('sensors')
  view.rerender(<TankViewControls value="sensors" onChange={change} />)
  expect(screen.getByRole('button',{name:'Sensores'}).getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(screen.getByRole('button',{name:'Exterior'}));expect(change).toHaveBeenLastCalledWith('exterior')
})
