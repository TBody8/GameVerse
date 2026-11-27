import { ArrowLeft, ArrowCounterClockwise, MagicWand, DiceFive, Info } from '@phosphor-icons/react'
import { t } from '@lingui/macro'
import { playTick, playHintSound } from '@/utils/audio'
import { formatTime } from '@/utils/storage'

interface GameHeaderProps {
  title: string
  difficulty: string
  time: number
  onReset: () => void
  onNext?: () => void
  onBack: () => void
  onHint?: () => void
  onInfo?: () => void
}

const iconButtonStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: '44px',
  minHeight: '44px',
  width: '44px',
  height: '44px',
  border: '2px solid var(--color-border)',
  borderRadius: 'var(--radius-md)',
  backgroundColor: 'var(--color-surface-2)',
  transition: 'all var(--transition-fast)',
  cursor: 'pointer',
}

export default function GameHeader({
  title,
  difficulty,
  time,
  onReset,
  onNext,
  onBack,
  onHint,
  onInfo,
}: GameHeaderProps) {
  const difficultyLabel = difficulty.toUpperCase()

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 'var(--space-4)',
        width: '100%',
        marginBottom: 'var(--space-6)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
        <button
          onClick={(e) => {
            e.preventDefault()
            playTick()
            onBack()
          }}
          aria-label={t`Volver al inicio`}
          className="icon-arrow-left neon-glow-hover"
          style={{
            ...iconButtonStyle,
            color: 'var(--color-text-primary)',
          }}
        >
          <ArrowLeft size={18} weight="bold" />
        </button>

        <div>
          <h1
            style={{
              fontSize: 'var(--text-xl)',
              fontWeight: 700,
              letterSpacing: 'var(--tracking-tight)',
              textShadow: 'var(--shadow-neon-text)',
            }}
          >
            {title.toUpperCase()}
          </h1>
          <span
            style={{
              fontSize: '10px',
              color: 'var(--color-accent-text)',
              textTransform: 'uppercase',
              letterSpacing: 'var(--tracking-wide)',
              fontWeight: 700,
            }}
          >
            {t`[ DIFICULTAD: ${difficultyLabel} ]`}
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
        {/* HUD Cronómetro Nixie Neón */}
        <div
          className="font-mono"
          style={{
            fontSize: 'var(--text-lg)',
            fontWeight: 700,
            color: 'var(--color-accent-text)',
            backgroundColor: '#0A0D0B',
            border: '2px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            padding: 'var(--space-2) var(--space-4)',
            minWidth: '86px',
            textAlign: 'center',
            boxShadow: 'var(--shadow-neon-glow)',
            textShadow: 'var(--shadow-neon-text)',
          }}
        >
          {formatTime(time)}
        </div>

        {/* Info (Instrucciones) */}
        {onInfo && (
          <button
            onClick={() => {
              playTick()
              onInfo()
            }}
            aria-label={t`Información del juego`}
            className="neon-glow-hover"
            style={{
              ...iconButtonStyle,
              color: 'var(--color-text-primary)',
            }}
          >
            <Info size={20} weight="bold" />
          </button>
        )}

        {/* Varita (Pista) */}
        {onHint && (
          <button
            onClick={() => {
              playHintSound()
              onHint()
            }}
            aria-label={t`Pista`}
            className="neon-glow-hover"
            style={{
              ...iconButtonStyle,
              color: 'var(--color-warning)',
            }}
          >
            <MagicWand size={18} weight="bold" />
          </button>
        )}

        {/* Generar Nuevo Tablero */}
        {onNext && (
          <button
            onClick={() => {
              playTick()
              onNext()
            }}
            aria-label={t`Generar nuevo nivel`}
            className="neon-glow-hover"
            style={{
              ...iconButtonStyle,
              color: 'var(--color-accent-text)',
            }}
          >
            <DiceFive size={20} weight="bold" />
          </button>
        )}

        {/* Reiniciar Táctil */}
        <button
          onClick={() => {
            playTick()
            onReset()
          }}
          aria-label={t`Reiniciar tablero`}
          className="neon-glow-hover"
          style={{
            ...iconButtonStyle,
            color: 'var(--color-error)',
          }}
        >
          <ArrowCounterClockwise size={18} weight="bold" />
        </button>
      </div>
    </div>
  )
}
