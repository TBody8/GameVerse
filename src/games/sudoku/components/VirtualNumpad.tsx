import { PencilSimple, Eraser } from '@phosphor-icons/react'
import { t } from '@lingui/macro'

interface VirtualNumpadProps {
  isPencilMode: boolean
  numberCounts: Record<number, number>
  onNumberPress: (val: number) => void
  onErasePress: () => void
  onTogglePencil: () => void
  canErase: boolean
}

export default function VirtualNumpad({
  isPencilMode,
  numberCounts,
  onNumberPress,
  onErasePress,
  onTogglePencil,
  canErase,
}: VirtualNumpadProps) {
  const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9]

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        width: '100%',
        maxWidth: '380px',
        gap: 'var(--space-4)',
        marginTop: 'var(--space-2)',
      }}
    >
      {/* Fila de Herramientas: Goma y Modo Lápiz */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          gap: 'var(--space-4)',
          width: '100%',
        }}
      >
        <button
          onClick={onTogglePencil}
          className="neon-glow-hover"
          aria-label={t`Alternar Modo Lápiz`}
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            padding: 'var(--space-3)',
            border: `2px solid ${isPencilMode ? 'var(--color-accent)' : 'var(--color-border)'}`,
            borderRadius: 'var(--radius-md)',
            backgroundColor: isPencilMode ? 'var(--color-accent-subtle)' : 'var(--color-surface-2)',
            color: isPencilMode ? 'var(--color-accent-text)' : 'var(--color-text-primary)',
            boxShadow: isPencilMode ? 'var(--shadow-neon-glow)' : 'none',
            fontSize: 'var(--text-sm)',
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all var(--transition-fast)',
          }}
        >
          <PencilSimple size={18} weight={isPencilMode ? 'fill' : 'bold'} />
          {t`NOTAS`}
        </button>

        <button
          onClick={onErasePress}
          className="neon-glow-hover"
          aria-label={t`Borrar Celda`}
          disabled={!canErase}
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            padding: 'var(--space-3)',
            border: '2px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-surface-2)',
            color: 'var(--color-error)',
            fontSize: 'var(--text-sm)',
            fontWeight: 600,
            cursor: canErase ? 'pointer' : 'not-allowed',
            // Transición suave y profesional para aparecer/desaparecer
            opacity: canErase ? 1 : 0.2,
            transform: canErase ? 'scale(1)' : 'scale(0.95)',
            pointerEvents: canErase ? 'auto' : 'none',
            transition: 'opacity var(--transition-base), transform var(--transition-base), color var(--transition-fast), border-color var(--transition-fast)',
          }}
        >
          <Eraser size={18} weight="bold" />
          {t`BORRAR`}
        </button>
      </div>

      {/* Grid del Teclado del 1 al 9 */}
      <div className="sudoku-numpad-grid">
        {numbers.map(num => {
          const count = numberCounts[num] || 0
          const isCompleted = count >= 9

          return (
            <button
              key={`numpad-${num}`}
              onClick={() => onNumberPress(num)}
              className="neon-glow-hover"
              disabled={isCompleted}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 'var(--space-2) 0',
                minHeight: '46px',
                border: `2px solid ${isCompleted ? 'var(--color-border-subtle)' : 'var(--color-border)'}`,
                borderRadius: 'var(--radius-md)',
                backgroundColor: isCompleted ? 'rgba(59, 130, 246, 0.02)' : 'var(--color-surface-2)',
                color: isCompleted ? 'var(--color-text-disabled)' : 'var(--color-text-primary)',
                opacity: isCompleted ? 0.45 : 1,
                cursor: isCompleted ? 'not-allowed' : 'pointer',
                transition: 'all var(--transition-fast)',
                position: 'relative',
              }}
            >
              <span
                style={{
                  fontSize: 'var(--text-lg)',
                  fontWeight: 700,
                  fontFamily: 'var(--font-mono)',
                  color: isCompleted ? 'var(--color-text-disabled)' : 'var(--color-accent-text)',
                  textShadow: isCompleted ? 'none' : 'var(--shadow-neon-text)',
                }}
              >
                {num}
              </span>
              
              {/* Indicador de frecuencia colocado debajo del número */}
              <span
                style={{
                  fontSize: '8px',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 600,
                  color: isCompleted ? 'var(--color-text-disabled)' : 'var(--color-text-secondary)',
                  marginTop: '1px',
                }}
              >
                {isCompleted ? '✔' : `${count}/9`}
              </span>
            </button>
          )
        })}
      </div>

      <style>{`
        .sudoku-numpad-grid {
          display: grid;
          grid-template-columns: repeat(9, 1fr);
          gap: var(--space-2);
          width: 100%;
        }
        @media (max-width: 480px) {
          .sudoku-numpad-grid {
            grid-template-columns: repeat(5, 1fr);
            gap: var(--space-2);
          }
        }
      `}</style>
    </div>
  )
}
