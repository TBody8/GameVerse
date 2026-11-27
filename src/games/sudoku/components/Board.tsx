import { type Cell } from '../logic/types'
import { type ValidationResult } from '../logic/validator'
import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'

interface BoardProps {
  board: Cell[][]
  selectedCell: { row: number; col: number } | null
  validation: ValidationResult
  onCellClick: (row: number, col: number) => void
  puzzleId: string // Para animar SOLO cuando cargamos un nuevo puzzle completo
}

export default function Board({
  board,
  selectedCell,
  validation,
  onCellClick,
  puzzleId,
}: BoardProps) {
  const boardRef = useRef<HTMLDivElement>(null)

  // Animación de entrada al cambiar de puzzle completo (evita hacerlo por cada movimiento)
  useEffect(() => {
    if (!boardRef.current) return
    const ctx = gsap.context(() => {
      if (!boardRef.current) return
      gsap.fromTo(
        boardRef.current.children,
        { opacity: 0, scale: 0.96, y: 8 },
        { opacity: 1, scale: 1, y: 0, duration: 0.4, stagger: 0.003, ease: 'power2.out' }
      )
    }, boardRef)
    return () => ctx.revert()
  }, [puzzleId])

  const selRow = selectedCell?.row ?? -1
  const selCol = selectedCell?.col ?? -1
  const selectedValue = selRow !== -1 ? board[selRow][selCol].value : null

  return (
    <div
      ref={boardRef}
      role="grid"
      aria-label="Sudoku 9x9 board"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(9, 1fr)',
        gridTemplateRows: 'repeat(9, 1fr)',
        width: '100%',
        maxWidth: '380px',
        aspectRatio: '1 / 1',
        margin: '0 auto',
        backgroundColor: '#050A0E', // Fondo azul cobalto muy oscuro
        border: '3px solid var(--color-border)',
        borderRadius: 'var(--radius-lg)',
        boxShadow: 'var(--shadow-neon-glow)',
        overflow: 'hidden',
        touchAction: 'manipulation',
        userSelect: 'none',
      }}
    >
      {board.map((row, r) =>
        row.map((cell, c) => {
          const isSelected = r === selRow && c === selCol
          const isFixed = cell.isFixed
          const isDuplicate = validation.isDuplicate[r][c]

          // Comprobar si esta celda colinda con la seleccionada (Fila, Columna o Caja 3x3)
          const inSelectedBox =
            Math.floor(r / 3) === Math.floor(selRow / 3) &&
            Math.floor(c / 3) === Math.floor(selCol / 3)
          const isHighlightedInCross =
            selRow !== -1 && (r === selRow || c === selCol || inSelectedBox)

          // Comprobar si contiene el mismo número que la celda seleccionada (Glow idéntico)
          const hasIdenticalValue =
            selectedValue !== null && cell.value === selectedValue && !isSelected

          // Definir bordes gruesos para separar las regiones de 3x3
          const borderBottom =
            r === 2 || r === 5
              ? '2px solid var(--color-border)'
              : '1px solid var(--color-border-subtle)'
          const borderRight =
            c === 2 || c === 5
              ? '2px solid var(--color-border)'
              : '1px solid var(--color-border-subtle)'

          return (
            <BoardCell
              key={`cell-${r}-${c}`}
              cell={cell}
              isSelected={isSelected}
              isFixed={isFixed}
              isDuplicate={isDuplicate}
              isHighlightedInCross={isHighlightedInCross}
              hasIdenticalValue={hasIdenticalValue}
              borderBottom={borderBottom}
              borderRight={borderRight}
              onCellClick={onCellClick}
            />
          )
        })
      )}
    </div>
  )
}

interface BoardCellProps {
  cell: Cell
  isSelected: boolean
  isFixed: boolean
  isDuplicate: boolean
  isHighlightedInCross: boolean
  hasIdenticalValue: boolean
  borderBottom: string
  borderRight: string
  onCellClick: (row: number, col: number) => void
}

function BoardCell({
  cell,
  isSelected,
  isFixed,
  isDuplicate,
  isHighlightedInCross,
  hasIdenticalValue,
  borderBottom,
  borderRight,
  onCellClick,
}: BoardCellProps) {
  const numRef = useRef<HTMLSpanElement>(null)
  const prevValueRef = useRef<number | null>(cell.value)

  // Animación del número cuando entra (se coloca un número o pista)
  useEffect(() => {
    let ctx: gsap.Context | null = null
    if (cell.value !== null && prevValueRef.current === null && numRef.current) {
      ctx = gsap.context(() => {
        if (!numRef.current) return
        gsap.fromTo(
          numRef.current,
          { scale: 0.75, opacity: 0 },
          { scale: 1, opacity: 1, duration: 0.5, ease: 'power3.out' }
        )
      }, numRef)
    }
    prevValueRef.current = cell.value
    return () => {
      if (ctx) ctx.revert()
    }
  }, [cell.value])

  // Colores de fondo dinámicos según selección y realce
  let backgroundColor = 'transparent'
  if (isSelected) {
    backgroundColor = 'var(--color-accent-subtle)' // Celda seleccionada
  } else if (hasIdenticalValue) {
    backgroundColor = 'rgba(59, 130, 246, 0.18)' // Números idénticos
  } else if (isHighlightedInCross) {
    backgroundColor = 'rgba(59, 130, 246, 0.05)' // Cruz del foco
  } else if (isFixed) {
    backgroundColor = 'rgba(255, 255, 255, 0.01)' // Pistas fijas
  }

  // Bordes y resplandores en la celda seleccionada
  let boxShadow = 'none'
  let borderOutline = 'none'
  let zIndex = 1

  if (isSelected) {
    boxShadow = 'inset 0 0 10px rgba(59, 130, 246, 0.5), 0 0 12px rgba(59, 130, 246, 0.3)'
    borderOutline = '2px solid var(--color-accent)'
    zIndex = 10
  }

  // Estilo del texto del número
  let color: string
  let textShadow = 'none'
  let fontWeight: number

  if (isDuplicate) {
    color = 'var(--color-error)' // Conflictos duplicados en rojo
    textShadow = '0 0 8px rgba(239, 68, 68, 0.6)'
    fontWeight = 700
  } else if (isFixed) {
    color = 'var(--color-text-secondary)' // Pistas iniciales en color secundario
    fontWeight = 600
  } else {
    color = 'var(--color-accent-text)' // Números ingresados por el usuario en cobalto brillante
    textShadow = 'var(--shadow-neon-text)'
    fontWeight = 700
  }

  return (
    <div
      role="gridcell"
      tabIndex={isSelected ? 0 : -1}
      aria-selected={isSelected}
      aria-label={`Row ${cell.row + 1} Column ${cell.col + 1}, ${cell.value !== null ? `value ${cell.value}` : 'empty'}${isFixed ? ', fixed' : ''}`}
      onClick={() => onCellClick(cell.row, cell.col)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onCellClick(cell.row, cell.col)
        }
      }}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        aspectRatio: '1 / 1', // Garantizar celdas cuadradas perfectas
        minWidth: 0,
        minHeight: 0,
        borderBottom,
        borderRight,
        borderTop: 'none',
        borderLeft: 'none',
        backgroundColor,
        boxShadow,
        outline: borderOutline,
        zIndex,
        cursor: isFixed && isSelected ? 'default' : 'pointer',
        position: 'relative',
        transition: 'background-color var(--transition-fast), outline var(--transition-fast)',
      }}
    >
      {cell.value !== null ? (
        // Renderizado del número
        <span
          ref={numRef}
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 'var(--text-xl)',
            color,
            textShadow,
            fontWeight,
            lineHeight: 1, // Evitar que el line-height estire la celda
            display: 'inline-block',
          }}
        >
          {cell.value}
        </span>
      ) : (
        // Renderizado del sub-grid 3x3 de anotaciones (Notas)
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gridTemplateRows: 'repeat(3, 1fr)',
            width: '100%',
            height: '100%',
            padding: '2px',
            boxSizing: 'border-box',
          }}
        >
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => {
            const hasNote = cell.notes.includes(num)
            return (
              <span
                key={`note-${cell.row}-${cell.col}-${num}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '9px',
                  fontWeight: 600,
                  color: 'var(--color-text-secondary)',
                  opacity: hasNote ? 0.75 : 0,
                  pointerEvents: 'none',
                  lineHeight: 1, // Evitar que estire el sub-grid
                }}
              >
                {num}
              </span>
            )
          })}
        </div>
      )}
    </div>
  )
}
