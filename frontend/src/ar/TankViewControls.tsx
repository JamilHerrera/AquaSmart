import type { TankViewMode } from './tankScene'
export function TankViewControls({ value, onChange }: { value: TankViewMode; onChange(mode: TankViewMode): void }) {
  return <fieldset className="tank-view-modes"><legend>Modo del modelo</legend><div className="viewer-actions">
    {([['exterior','Exterior'],['transparent','Transparente'],['sensors','Sensores']] as const).map(([mode,label]) =>
      <button type="button" className="refresh-button" key={mode} aria-pressed={value===mode} onClick={()=>onChange(mode)}>{label}</button>)}
  </div></fieldset>
}
