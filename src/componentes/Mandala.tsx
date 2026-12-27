const petalo = (r1: number, r2: number, ancho: number) => {
  const medio = r1 + (r2 - r1) * 0.45
  return `M0 ${-r1}C${ancho} ${-medio} ${ancho * 0.7} ${-(r2 - (r2 - r1) * 0.2)} 0 ${-r2}C${-ancho * 0.7} ${-(r2 - (r2 - r1) * 0.2)} ${-ancho} ${-medio} 0 ${-r1}Z`
}

/** Cada anillo: forma, repeticiones y si se rellena de tinta. */
const ANILLOS = [
  { d: petalo(12, 46, 13), n: 8, relleno: true },
  { d: petalo(30, 84, 22), n: 8, giro: 22.5 },
  { d: petalo(44, 74, 9), n: 8, giro: 22.5, relleno: true },
  { d: petalo(62, 118, 20), n: 16, giro: 11.25 },
  { d: petalo(86, 110, 7), n: 16, giro: 11.25, relleno: true },
  { d: petalo(104, 150, 17), n: 16 },
  { d: petalo(122, 144, 6), n: 16, relleno: true },
  { d: petalo(134, 172, 10), n: 32, giro: 5.625 },
  { d: 'M0 -183a3 3 0 1 1 .01 0z', n: 32, relleno: true },
]

/** Mandala en línea punteada, como esténcil. Con `fija`, la tinta entra del centro hacia afuera. */
export function Mandala({ fija = false, className = '' }: { fija?: boolean; className?: string }) {
  return (
    <svg viewBox="-190 -190 380 380" aria-hidden="true" className={`text-oro ${className}`}
      stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" strokeDasharray={fija ? undefined : '3 3'}>
      <circle r="8" fill="none" />
      {ANILLOS.map(({ d, n, giro = 0, relleno }, i) => (
        <g key={i} fill={relleno ? 'currentColor' : 'none'} className="transition-[fill-opacity] duration-500"
          style={{ fillOpacity: fija ? 1 : 0, transitionDelay: fija ? `${i * 90}ms` : undefined }}>
          {Array.from({ length: n }, (_, k) => <path key={k} d={d} transform={`rotate(${giro + (k * 360) / n})`} />)}
        </g>
      ))}
    </svg>
  )
}
