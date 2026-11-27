import { type Cell } from '../logic/types'
import { useEffect, useRef } from 'react'
import { Flag, Bomb } from '@phosphor-icons/react'
import { gsap } from 'gsap'

interface BoardProps {
  board: Cell[][]
  onCellClick: (row: number, col: number) => void
  onCellLongPress: (row: number, col: number) => void
  onCellChord: (row: number, col: number) => void
  isGameOver: boolean
  isVictory: boolean
}

export default function Board({
  board,
  onCellClick,
  onCellLongPress,
  onCellChord,
  isGameOver,
  isVictory,
}: BoardProps) {
  const boardRef = useRef<HTMLDivElement>(null)
  const rows = board.length
  const cols = board[0].length

  // Animación de entrada de la rejilla de minas al cargar el nivel
  useEffect(() => {
    if (!boardRef.current) return
    const ctx = gsap.context(() => {
      if (!boardRef.current) return
      gsap.fromTo(
        boardRef.current.children,
        { opacity: 0, scale: 0.9, y: 10 },
        { opacity: 1, scale: 1, y: 0, duration: 0.4, stagger: 0.002, ease: 'power2.out' }
      )
    }, boardRef)
    return () => ctx.revert()
  }, [rows, cols])

  // Si el juego termina por derrota (isGameOver), provocamos una explosión en cadena staggered de las minas
  useEffect(() => {
    if (!isGameOver || !boardRef.current) return
    const ctx = gsap.context(() => {
      if (!boardRef.current) return
      const mineCells = boardRef.current.querySelectorAll('.cell-mine')
      if (mineCells.length > 0) {
        gsap.fromTo(
          mineCells,
          { scale: 0.6, filter: 'brightness(2)' },
          { scale: 1, filter: 'brightness(1)', duration: 0.5, stagger: 0.02, ease: 'elastic.out(1.2, 0.4)' }
        )
      }
    }, boardRef)
    return () => ctx.revert()
  }, [isGameOver])

  const minGridWidth = cols >= 15 ? cols * 28 : undefined
  const maxGridWidth = cols >= 15 ? `${cols * 32}px` : '380px'

  return (
    <div
      style={{
        width: '100%',
        maxWidth: '100%',
        overflowX: 'auto',
        WebkitOverflowScrolling: 'touch',
        paddingBottom: '4px',
      }}
    >
      <div
        ref={boardRef}
        role="grid"
        aria-label={`Minesweeper ${rows}x${cols} board`}
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, 1fr)`,
          gridTemplateRows: `repeat(${rows}, 1fr)`,
          width: '100%',
          minWidth: minGridWidth ? `${minGridWidth}px` : undefined,
          maxWidth: maxGridWidth,
          aspectRatio: '1 / 1',
          margin: '0 auto',
          backgroundColor: '#0A0D0B', // OLED Hazmat black
          border: '3px solid var(--color-border)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-neon-glow)',
          overflow: 'hidden',
          touchAction: 'manipulation',
          userSelect: 'none',
        }}
      >
        {board.map((row, r) =>
          row.map((cell, c) => (
            <BoardCell
              key={`cell-${r}-${c}`}
              cell={cell}
              onCellClick={onCellClick}
              onCellLongPress={onCellLongPress}
              onCellChord={onCellChord}
              isGameOver={isGameOver}
              isVictory={isVictory}
              cols={cols}
            />
          ))
        )}
      </div>
    </div>
  )
}

interface BoardCellProps {
  cell: Cell
  onCellClick: (row: number, col: number) => void
  onCellLongPress: (row: number, col: number) => void
  onCellChord: (row: number, col: number) => void
  isGameOver: boolean
  isVictory: boolean
  cols: number
}

function BoardCell({
  cell,
  onCellClick,
  onCellLongPress,
  onCellChord,
  isGameOver,
  isVictory,
  cols,
}: BoardCellProps) {
  const cellRef = useRef<HTMLDivElement>(null)
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const touchStartPos = useRef<{ x: number; y: number } | null>(null)
  const hasTriggeredLongPress = useRef<boolean>(false)
  const hasMovedRef = useRef<boolean>(false)

  // Manejo de clicks en PC
  const handleMouseDown = (e: React.MouseEvent) => {
    if (isGameOver || isVictory) return
    e.preventDefault()

    if (e.button === 0) {
      // Clic Izquierdo
      if (cell.isRevealed) {
        // Clic de cuerda (Chord) si ya está revelada
        onCellChord(cell.row, cell.col)
      } else {
        // Revelar normal (siempre excavar, no dependiente de selectedMode)
        onCellClick(cell.row, cell.col)
      }
    } else if (e.button === 2) {
      // Clic Derecho (siempre bandera)
      onCellLongPress(cell.row, cell.col)
    }
  }

  // Toque Táctil en Móviles (con soporte ergonómico para Long Press calibrado a 260ms)
  const handleTouchStart = (e: React.TouchEvent) => {
    if (isGameOver || isVictory) return
    const touch = e.touches[0]
    touchStartPos.current = { x: touch.clientX, y: touch.clientY }
    hasTriggeredLongPress.current = false
    hasMovedRef.current = false

    // Iniciar temporizador de toque prolongado (260ms con háptica premium)
    longPressTimer.current = setTimeout(() => {
      hasTriggeredLongPress.current = true
      // Activar feedback táctil suave si estuviera disponible en el dispositivo
      if (navigator.vibrate) navigator.vibrate(40)
      onCellLongPress(cell.row, cell.col) // Poner/quitar bandera
    }, 260)
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartPos.current) return
    const touch = e.touches[0]
    const dx = Math.abs(touch.clientX - touchStartPos.current.x)
    const dy = Math.abs(touch.clientY - touchStartPos.current.y)

    // Si el dedo se desplaza significativamente (arrastre/scroll), cancelamos el toque prolongado y el tap
    if (dx > 10 || dy > 10) {
      hasMovedRef.current = true
      if (longPressTimer.current) {
        clearTimeout(longPressTimer.current)
        longPressTimer.current = null
      }
    }
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current)
      longPressTimer.current = null
    }

    if (hasMovedRef.current) return

    e.preventDefault()
    if (isGameOver || isVictory) return

    // Si el toque no alcanzó los 260ms para ser Long Press y no hubo arrastre, es un toque corto
    if (!hasTriggeredLongPress.current && !hasMovedRef.current) {
      if (cell.isRevealed) {
        onCellChord(cell.row, cell.col)
      } else {
        // Revelar normal (siempre excavar, no dependiente de selectedMode)
        onCellClick(cell.row, cell.col)
      }
    }
  }

  useEffect(() => {
    return () => {
      if (longPressTimer.current) clearTimeout(longPressTimer.current)
    }
  }, [])

  // Colores numéricos clásicos de Buscaminas de alta legibilidad
  const getNumberColor = (num: number) => {
    switch (num) {
      case 1: return '#3B82F6' // Azul Cobalto
      case 2: return '#10B981' // Esmeralda
      case 3: return '#EF4444' // Rojo Fuego
      case 4: return '#8B5CF6' // Violeta
      case 5: return '#B45309' // Marrón
      case 6: return '#06B6D4' // Turquesa
      case 7: return '#F3F4F6' // Blanco / Gris muy claro
      case 8: return '#6B7280' // Gris medio
      default: return 'transparent'
    }
  }

  // Clases y estados dinámicos del renderizado
  const numColor = getNumberColor(cell.neighborMines)

  const borderTop = cell.isRevealed ? '1px solid rgba(245, 158, 11, 0.1)' : '2px solid rgba(255, 255, 255, 0.08)'
  const borderLeft = cell.isRevealed ? '1px solid rgba(245, 158, 11, 0.1)' : '2px solid rgba(255, 255, 255, 0.08)'
  const borderBottom = cell.isRevealed ? '1px solid rgba(245, 158, 11, 0.1)' : '2px solid rgba(0, 0, 0, 0.4)'
  const borderRight = cell.isRevealed ? '1px solid rgba(245, 158, 11, 0.1)' : '2px solid rgba(0, 0, 0, 0.4)'

  let backgroundColor = '#121815' // Celda cerrada por defecto
  if (cell.isRevealed) {
    if (cell.isMine) {
      backgroundColor = 'rgba(239, 68, 68, 0.3)' // Fondo rojo neón para la mina detonada
    } else {
      backgroundColor = '#070A08' // Celda segura revelada
    }
  }

  const iconSize = cols >= 18 ? 13 : cols >= 15 ? 14 : 16
  const cellAriaLabel = cell.isRevealed
    ? cell.isMine
      ? `Row ${cell.row + 1} Column ${cell.col + 1}, mine`
      : `Row ${cell.row + 1} Column ${cell.col + 1}, ${cell.neighborMines} adjacent mines`
    : cell.isFlagged
      ? `Row ${cell.row + 1} Column ${cell.col + 1}, flagged`
      : `Row ${cell.row + 1} Column ${cell.col + 1}, hidden`

  return (
    <div
      ref={cellRef}
      role="button"
      tabIndex={0}
      aria-label={cellAriaLabel}
      onMouseDown={handleMouseDown}
      onKeyDown={(e) => {
        if (isGameOver || isVictory) return
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          if (cell.isRevealed) {
            onCellChord(cell.row, cell.col)
          } else {
            onCellClick(cell.row, cell.col)
          }
        } else if (e.key === 'f' || e.key === 'F') {
          e.preventDefault()
          onCellLongPress(cell.row, cell.col)
        }
      }}
      onContextMenu={(e) => e.preventDefault()} // Desactivar menú contextual del botón derecho
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className={cell.isMine && (isGameOver || isVictory) ? 'cell-mine' : ''}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        aspectRatio: '1 / 1',
        minWidth: 0,
        minHeight: 0,
        backgroundColor,
        borderTop,
        borderLeft,
        borderBottom,
        borderRight,
        cursor: isGameOver || isVictory ? 'default' : 'pointer',
        position: 'relative',
        boxSizing: 'border-box',
        transition: 'background-color var(--transition-fast)',
      }}
    >
      {cell.isRevealed ? (
        cell.isMine ? (
          // Mina
          <Bomb
            size={iconSize}
            weight="fill"
            style={{
              color: 'var(--color-error)',
              filter: 'drop-shadow(0 0 4px var(--color-error))',
            }}
          />
        ) : cell.neighborMines > 0 ? (
          // Número
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: cols >= 18 ? '12px' : cols >= 15 ? 'var(--text-sm)' : 'var(--text-base)',
              fontWeight: 700,
              color: numColor,
              textShadow: `0 0 6px ${numColor}80`,
              lineHeight: 1,
            }}
          >
            {cell.neighborMines}
          </span>
        ) : null
      ) : cell.isFlagged ? (
        // Bandera
        <Flag
          size={iconSize}
          weight="fill"
          style={{
            color: 'var(--color-accent)',
            filter: 'drop-shadow(0 0 6px var(--color-accent))',
          }}
        />
      ) : null}
    </div>
  )
}
