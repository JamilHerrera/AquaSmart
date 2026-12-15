import { markerIds, markerSvg } from './detector'
import { markerTankIds } from './selection'
import type { Tank } from '../../api/monitoring'
export function MarkerSheet({ tanks }: { tanks: Tank[] }) {
  function download(id: number) {
    const url = URL.createObjectURL(new Blob([markerSvg(id)], { type: 'image/svg+xml' }))
    const link = document.createElement('a'); link.href = url; link.download = `aquasmart-tanque-id-${id}.svg`; link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <section className="scanner-markers" aria-label="Marcadores de tanques"><h3>Marcadores ArUco</h3>
    <button className="refresh-button" onClick={() => window.print()}>Imprimir marcadores</button>
    <div>{markerIds.map(id => <article key={id}><h4>ID {id} · {tanks.find(tank => tank.id === markerTankIds[id])?.name ?? 'Tanque no disponible'}</h4>
      <div dangerouslySetInnerHTML={{ __html: markerSvg(id) }} />
      <button className="refresh-button" onClick={() => download(id)}>Descargar ID {id}</button></article>)}</div>
  </section>
}
