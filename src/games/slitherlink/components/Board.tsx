import { type Puzzle, type EdgeState } from '../logic/types'
import { type ValidationResult } from '../logic/validator'
import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'

interface BoardProps {
  puzzle: Puzzle
  hEdges: EdgeState[][]
  vEdges: EdgeState[][]
  validation: ValidationResult
  hintedEdge: { type: 'h' | 'v'; row: number; col: number } | null
  onEdgeClick: (type: 'h' | 'v', r: number, c: number) => void
}

export default function Board({
  puzzle,
  hEdges,
  vEdges,
  validation,
  hintedEdge,
  onEdgeClick,
}: BoardProps) {
  const N = puzzle.gridSize
  const CELL_SIZE = 60
  const PADDING = 35
  const BOARD_SIZE = N * CELL_SIZE
  const SVG_WIDTH = BOARD_SIZE + PADDING * 2
  const SVG_HEIGHT = BOARD_SIZE + PADDING * 2

  const boardRef = useRef<SVGSVGElement>(null)

  // Animaciones de entrada en los elementos del tablero al cargar
  useEffect(() => {
    if (!boardRef.current) return
    const ctx = gsap.context(() => {
      gsap.fromTo(
        boardRef.current,
        { opacity: 0, scale: 0.96 },
        { opacity: 1, scale: 1, duration: 0.4, ease: 'power2.out' }
      )
    }, boardRef)
    return () => ctx.revert()
  }, [puzzle.id])

  // Obtener si un punto (intersección) está conectado a alguna línea activa
  const isDotActive = (r: number, c: number): boolean => {
    // Verificar bordes conectados a este punto (r, c)
    const leftActive = c > 0 && hEdges[r][c - 1] === 'line'
    const rightActive = c < N && hEdges[r][c] === 'line'
    const topActive = r > 0 && vEdges[r - 1][c] === 'line'
    const bottomActive = r < N && vEdges[r][c] === 'line'
    return leftActive || rightActive || topActive || bottomActive
  }

  return (
    <div
      className="slitherlink-board-container"
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        width: '100%',
        maxWidth: '500px',
        margin: '0 auto',
        touchAction: 'manipulation', // Permite scroll vertical en móviles evitando zoom por doble tap
      }}
    >
      <svg
        ref={boardRef}
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        width="100%"
        height="100%"
        style={{
          backgroundColor: '#0B0813', // Fondo morado muy oscuro estético
          border: '2px solid var(--color-border)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-neon-glow)',
          overflow: 'visible',
          transition: 'border-color var(--transition-base), box-shadow var(--transition-base)',
        }}
      >
        {/* Filtro de resplandor de neón fucsia */}
        <defs>
          <filter id="neon-glow-fuchsia" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* 1. Dibujar líneas de cuadrícula guía súper tenues */}
        {Array.from({ length: N }).map((_, r) =>
          Array.from({ length: N }).map((_, c) => (
            <rect
              key={`guide-${r}-${c}`}
              x={PADDING + c * CELL_SIZE}
              y={PADDING + r * CELL_SIZE}
              width={CELL_SIZE}
              height={CELL_SIZE}
              fill="transparent"
              stroke="rgba(217, 70, 239, 0.04)"
              strokeWidth={1}
            />
          ))
        )}

        {/* 2. Dibujar pistas de las celdas */}
        {puzzle.cells.map((row, r) =>
          row.map((cell, c) => {
            if (cell.clue === null) return null

            const cx = PADDING + (c + 0.5) * CELL_SIZE
            const cy = PADDING + (r + 0.5) * CELL_SIZE
            const status = validation.cellStatus[r][c]

            // Determinar colores y resplandores en base al estado de la pista
            let color = 'var(--color-text-secondary)'
            let textShadow = 'none'
            let fontWeight = 400

            if (cell.clue === 0) {
              if (status === 'exceeded') {
                color = 'var(--color-error)'
                textShadow = '0 0 8px rgba(239, 68, 68, 0.6)'
                fontWeight = 700
              } else {
                color = 'var(--color-text-secondary)'
                fontWeight = 400
              }
            } else {
              if (status === 'correct') {
                color = '#10B981' // Verde esmeralda para pistas completas y perfectas
                fontWeight = 600
              } else if (status === 'exceeded') {
                color = 'var(--color-error)' // Rojo neón para pistas excedidas
                textShadow = '0 0 8px rgba(239, 68, 68, 0.6)'
                fontWeight = 700
              }
            }

            return (
              <text
                key={`clue-${r}-${c}`}
                x={cx}
                y={cy}
                dominantBaseline="central"
                textAnchor="middle"
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '18px',
                  fontWeight,
                  fill: color,
                  textShadow,
                  userSelect: 'none',
                  transition: 'fill var(--transition-fast), text-shadow var(--transition-fast)',
                }}
              >
                {cell.clue}
              </text>
            )
          })
        )}

        {/* 3. Dibujar bordes del tablero (Líneas activas, Guías, Cruces X) */}

        {/* Bordes Horizontales */}
        {hEdges.map((row, r) =>
          row.map((state, c) => {
            const x1 = PADDING + c * CELL_SIZE
            const y1 = PADDING + r * CELL_SIZE
            const x2 = x1 + CELL_SIZE
            const y2 = y1

            const isHinted = hintedEdge?.type === 'h' && hintedEdge.row === r && hintedEdge.col === c

            return (
              <g key={`h-group-${r}-${c}`}>
                {/* Línea guía base muy tenue si está vacío */}
                {state === 'empty' && (
                  <line
                    data-edge-hover
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="rgba(217, 70, 239, 0.08)"
                    strokeWidth={2}
                    strokeDasharray="2, 4"
                  />
                )}

                {/* Línea activa Fucsia Glow (Doble Capa Láser Premium) */}
                {state === 'line' && (
                  <>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={isHinted ? '#10B981' : 'var(--color-accent)'}
                      strokeWidth={10}
                      strokeLinecap="round"
                      opacity={0.35}
                      className="laser-glow-line"
                      style={{ transition: 'stroke var(--transition-fast)' }}
                    />
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={isHinted ? '#a7f3d0' : '#FFF0F5'}
                      strokeWidth={3}
                      strokeLinecap="round"
                      className="laser-core-line"
                      style={{ transition: 'stroke var(--transition-fast)' }}
                    />
                  </>
                )}

                {/* Marca X (Cerrado) */}
                {state === 'x' && (
                  <g transform={`translate(${(x1 + x2) / 2}, ${y1})`}>
                    <g className="marker-x">
                      <line x1={-4} y1={-4} x2={4} y2={4} stroke="rgba(239, 68, 68, 0.4)" strokeWidth={1.5} />
                      <line x1={4} y1={-4} x2={-4} y2={4} stroke="rgba(239, 68, 68, 0.4)" strokeWidth={1.5} />
                    </g>
                  </g>
                )}

                {/* Resalte del HINT */}
                {isHinted && (
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#10B981"
                    strokeWidth={8}
                    strokeLinecap="round"
                    opacity={0.3}
                    style={{ animation: 'pulse 0.5s infinite alternate' }}
                  />
                )}

                {/* Área de Interacción Táctil Ancha (Hitbox Invisible) */}
                <rect
                  x={x1}
                  y={y1 - 12}
                  width={CELL_SIZE}
                  height={24}
                  fill="transparent"
                  role="button"
                  tabIndex={0}
                  aria-label={`Horizontal edge row ${r + 1} col ${c + 1}, state ${state}`}
                  style={{
                    cursor: 'pointer',
                    pointerEvents: 'visiblePainted',
                  }}
                  onClick={() => onEdgeClick('h', r, c)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onEdgeClick('h', r, c)
                    }
                  }}
                  className="edge-hitbox-h"
                  onMouseEnter={(e) => {
                    const lineNode = e.currentTarget.parentElement?.querySelector<SVGLineElement>('[data-edge-hover]')
                    if (state === 'empty' && lineNode) {
                      gsap.to(lineNode, { stroke: 'rgba(217, 70, 239, 0.45)', duration: 0.15 })
                    }
                  }}
                  onMouseLeave={(e) => {
                    const lineNode = e.currentTarget.parentElement?.querySelector<SVGLineElement>('[data-edge-hover]')
                    if (state === 'empty' && lineNode) {
                      gsap.to(lineNode, { stroke: 'rgba(217, 70, 239, 0.08)', duration: 0.15 })
                    }
                  }}
                />
              </g>
            )
          })
        )}

        {/* Bordes Verticales */}
        {vEdges.map((row, r) =>
          row.map((state, c) => {
            const x1 = PADDING + c * CELL_SIZE
            const y1 = PADDING + r * CELL_SIZE
            const x2 = x1
            const y2 = y1 + CELL_SIZE

            const isHinted = hintedEdge?.type === 'v' && hintedEdge.row === r && hintedEdge.col === c

            return (
              <g key={`v-group-${r}-${c}`}>
                {/* Línea guía base muy tenue si está vacío */}
                {state === 'empty' && (
                  <line
                    data-edge-hover
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="rgba(217, 70, 239, 0.08)"
                    strokeWidth={2}
                    strokeDasharray="2, 4"
                  />
                )}

                {/* Línea activa Fucsia Glow (Doble Capa Láser Premium) */}
                {state === 'line' && (
                  <>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={isHinted ? '#10B981' : 'var(--color-accent)'}
                      strokeWidth={10}
                      strokeLinecap="round"
                      opacity={0.35}
                      className="laser-glow-line"
                      style={{ transition: 'stroke var(--transition-fast)' }}
                    />
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={isHinted ? '#a7f3d0' : '#FFF0F5'}
                      strokeWidth={3}
                      strokeLinecap="round"
                      className="laser-core-line"
                      style={{ transition: 'stroke var(--transition-fast)' }}
                    />
                  </>
                )}

                {/* Marca X (Cerrado) */}
                {state === 'x' && (
                  <g transform={`translate(${x1}, ${(y1 + y2) / 2})`}>
                    <g className="marker-x">
                      <line x1={-4} y1={-4} x2={4} y2={4} stroke="rgba(239, 68, 68, 0.4)" strokeWidth={1.5} />
                      <line x1={4} y1={-4} x2={-4} y2={4} stroke="rgba(239, 68, 68, 0.4)" strokeWidth={1.5} />
                    </g>
                  </g>
                )}

                {/* Resalte del HINT */}
                {isHinted && (
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#10B981"
                    strokeWidth={8}
                    strokeLinecap="round"
                    opacity={0.3}
                    style={{ animation: 'pulse 0.5s infinite alternate' }}
                  />
                )}

                {/* Área de Interacción Táctil Ancha (Hitbox Invisible) */}
                <rect
                  x={x1 - 12}
                  y={y1}
                  width={24}
                  height={CELL_SIZE}
                  fill="transparent"
                  role="button"
                  tabIndex={0}
                  aria-label={`Vertical edge row ${r + 1} col ${c + 1}, state ${state}`}
                  style={{
                    cursor: 'pointer',
                    pointerEvents: 'visiblePainted',
                  }}
                  onClick={() => onEdgeClick('v', r, c)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onEdgeClick('v', r, c)
                    }
                  }}
                  className="edge-hitbox-v"
                  onMouseEnter={(e) => {
                    const lineNode = e.currentTarget.parentElement?.querySelector<SVGLineElement>('[data-edge-hover]')
                    if (state === 'empty' && lineNode) {
                      gsap.to(lineNode, { stroke: 'rgba(217, 70, 239, 0.45)', duration: 0.15 })
                    }
                  }}
                  onMouseLeave={(e) => {
                    const lineNode = e.currentTarget.parentElement?.querySelector<SVGLineElement>('[data-edge-hover]')
                    if (state === 'empty' && lineNode) {
                      gsap.to(lineNode, { stroke: 'rgba(217, 70, 239, 0.08)', duration: 0.15 })
                    }
                  }}
                />
              </g>
            )
          })
        )}

        {/* 4. Dibujar puntos de la cuadrícula (Dots) */}
        {Array.from({ length: N + 1 }).map((_, r) =>
          Array.from({ length: N + 1 }).map((_, c) => {
            const cx = PADDING + c * CELL_SIZE
            const cy = PADDING + r * CELL_SIZE
            const isActive = isDotActive(r, c)

            return (
              <circle
                key={`dot-${r}-${c}`}
                cx={cx}
                cy={cy}
                r={isActive ? 4 : 3}
                fill={isActive ? '#FFF0F5' : '#4C3B5E'}
                stroke={isActive ? 'var(--color-accent)' : 'none'}
                strokeWidth={isActive ? 1.5 : 0}
                style={{
                  transition: 'fill var(--transition-fast), r var(--transition-fast)',
                }}
              />
            )
          })
        )}
      </svg>

      <style>{`
        @keyframes pulse {
          0% { opacity: 0.15; }
          100% { opacity: 0.5; }
        }
        @keyframes draw-line {
          from {
            stroke-dashoffset: 60;
          }
          to {
            stroke-dashoffset: 0;
          }
        }
        @keyframes scale-in-x {
          from {
            transform: scale(0);
            opacity: 0;
          }
          to {
            transform: scale(1);
            opacity: 1;
          }
        }
        .laser-glow-line {
          stroke-dasharray: 60;
          stroke-dashoffset: 60;
          animation: draw-line 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .laser-core-line {
          stroke-dasharray: 60;
          stroke-dashoffset: 60;
          animation: draw-line 0.45s cubic-bezier(0.16, 1, 0.3, 1) 0.06s forwards;
        }
        .marker-x {
          transform-origin: 0px 0px;
          animation: scale-in-x 0.35s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
        }
      `}</style>
    </div>
  )
}
