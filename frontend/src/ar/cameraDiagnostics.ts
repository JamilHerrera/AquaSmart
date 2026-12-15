export type CaptureProfile = 'balanced' | 'hd640' | 'hd960'
export type MarkerChoice = 'sharp' | 'hiro'
export const captureProfiles = {
  balanced: { label: '640 × 480 → proceso 640', width: 640, height: 480, processingWidth: 640 },
  hd640: { label: '1280 × 720 → proceso 640', width: 1280, height: 720, processingWidth: 640 },
  hd960: { label: '1280 × 720 → proceso 960', width: 1280, height: 720, processingWidth: 960 },
} as const
export const markerPaths = { sharp: { label: 'AquaSmart nítido', image: '/ar-assets/aquasmart.svg', pattern: '/ar-assets/aquasmart.patt' },
  hiro: { label: 'Hiro anterior', image: '/ar-assets/hiro.svg', pattern: '/ar-assets/patt.hiro' } } as const

export interface CameraDiagnostics {
  requested: string; effective: string; processing: string; fps: number | null
  focus: string; focusModes: string; supportedWidth: string; supportedHeight: string
}
function range(value?: { min?: number; max?: number }) {
  return value && Number.isFinite(value.min) && Number.isFinite(value.max) ? `${value.min}–${value.max}` : 'No informado'
}
/** Explicit allowlist: never expose deviceId, groupId, labels, streams or images. */
export function cameraDiagnostics(track: MediaStreamTrack, requested: string, width: number, height: number, processingWidth: number, processingHeight: number): CameraDiagnostics {
  let settings: MediaTrackSettings & { focusMode?: string } = {}
  let capabilities: { width?: { min?: number; max?: number }; height?: { min?: number; max?: number }; focusMode?: string[] } = {}
  try { settings = track.getSettings?.() ?? {} } catch { /* Optional driver metadata. */ }
  try { capabilities = track.getCapabilities?.() ?? {} } catch { /* Optional driver metadata. */ }
  return { requested, effective: `${width} × ${height}`, processing: `${processingWidth} × ${processingHeight}`,
    fps: Number.isFinite(settings.frameRate) ? settings.frameRate! : null,
    focus: typeof settings.focusMode === 'string' ? settings.focusMode : 'No informado',
    focusModes: Array.isArray(capabilities.focusMode) ? capabilities.focusMode.join(', ') : 'No informado',
    supportedWidth: range(capabilities.width), supportedHeight: range(capabilities.height) }
}
