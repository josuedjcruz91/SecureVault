const paths = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  note: 'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6',
  user: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M4 21v-2a8 8 0 0 1 16 0v2',
  shield: 'M12 22s7-3 7-9V5l-7-3-7 3v8c0 6 7 9 7 9z M9 12l2 2 4-4',
  activity: 'M3 12h4l3-7 4 14 3-7h4',
  out: 'M11 5H5v14h6 M12 12h9 M17 8l4 4-4 4',
  plus: 'M12 5v14 M5 12h14',
  arrow: 'M4 12h15 M14 7l5 5-5 5',
  back: 'M20 12H5 M10 7l-5 5 5 5',
  search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0z M15 15l5 5',
  lock: 'M7 10V7a5 5 0 0 1 10 0v3 M5 10h14v11H5z M12 14v3',
  clock: 'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0z M12 6v6l4 2',
  menu: 'M4 6h16 M4 12h16 M4 18h16',
  trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v5 M14 11v5',
}
export default function Icon({ name, size = 20 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}
