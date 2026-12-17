const paths = {
  sun: 'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.5 1.5 M17.5 17.5 19 19 M5 19l1.5-1.5 M17.5 6.5 19 5',
  moon: 'M20.5 14A8.5 8.5 0 0 1 10 3.5A8.5 8.5 0 1 0 20.5 14Z',
  chevronLeft: 'M15 5l-7 7 7 7',
  chevronRight: 'M9 5l7 7-7 7',
  drop: 'M12 2C9 6 5 10 5 14a7 7 0 0 0 14 0c0-4-4-8-7-12Z',
  overview: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  tank: 'M5 6c0-4 14-4 14 0v12c0 4-14 4-14 0Z M5 6c0 4 14 4 14 0 M5 14c0 4 14 4 14 0',
  sensor: 'M12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6 M6 6a9 9 0 0 0 0 12 M18 6a9 9 0 0 1 0 12 M3 3a13 13 0 0 0 0 18 M21 3a13 13 0 0 1 0 18',
  alert: 'M12 3 2 21h20L12 3Z M12 9v5 M12 17v1',
  incident: 'M7 4H4v17h16V4h-3 M8 2h8v5H8z M8 12h8 M8 16h5',
  refresh: 'M20 7v5h-5 M4 17v-5h5 M5 8a8 8 0 0 1 14-3l1 2 M19 16a8 8 0 0 1-14 3l-1-2',
  menu: 'M3 6h18 M3 12h18 M3 18h18',
  map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z M9 3v15 M15 6v15',
  info: 'M12 2a10 10 0 1 0 0 20a10 10 0 0 0 0-20 M12 11v6 M12 7v1',
}
export type IconName = keyof typeof paths
export function Icon({ name }: { name: IconName }) {
  return <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}
