import { beforeEach, expect, it, vi } from 'vitest'
import { safePose } from './pose'
const mocks = vi.hoisted(() => ({ pose: vi.fn() }))
vi.mock('js-aruco2/src/posit1.js', () => ({ default: { POS: { Posit: class { pose = mocks.pose } } } }))
const rotation = [[1,0,0],[0,1,0],[0,0,1]], translation = [0,0,3]
const marker = {id:0,hammingDistance:0,corners:[{x:320-640/6,y:240-640/6},{x:320+640/6,y:240-640/6},{x:320+640/6,y:240+640/6},{x:320-640/6,y:240+640/6}]}
beforeEach(() => mocks.pose.mockReturnValue({bestRotation:rotation,bestTranslation:translation,alternativeRotation:rotation,alternativeTranslation:translation}))
it('accepts equivalent front-facing planar solutions', () => {expect(safePose(marker,640,480)).toEqual({rotation,translation})})
it('hides materially different planar solutions with similar reprojection errors', () => {
  // Mirrored normal gives the same projection of planar x/y, but is a different pose.
  mocks.pose.mockReturnValue({bestRotation:rotation,bestTranslation:translation,alternativeRotation:[[1,0,0],[0,1,0],[0,0,-1]],alternativeTranslation:translation})
  expect(safePose(marker,640,480)).toBeNull()
})
it('rejects poor reprojection and non-finite estimates', () => {
  mocks.pose.mockReturnValue({bestRotation:rotation,bestTranslation:[0,0,1],alternativeRotation:rotation,alternativeTranslation:[0,0,1]})
  expect(safePose(marker,640,480)).toBeNull()
  mocks.pose.mockReturnValue({bestRotation:rotation,bestTranslation:[NaN,0,3],alternativeRotation:rotation,alternativeTranslation:[NaN,0,3]})
  expect(safePose(marker,640,480)).toBeNull()
})
