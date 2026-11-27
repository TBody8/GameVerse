import { playVictorySound, playTick } from '@/utils/audio'
import { useCallback, useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { t } from '@lingui/macro'
import { useStats } from '@/hooks/useStats'
import { formatTime } from '@/utils/storage'
import { usePageTransition } from '@/components/layout/PageTransitionWrapper'

interface VictoryScreenProps {
  time: number
  onNext: () => void
  onReset: () => void
  onHome?: () => void
  gameId?: string
  difficulty?: string
  message?: string
}

function clearSavedProgress(gameId?: string, difficulty?: string) {
  if (!gameId || !difficulty) return
  try {
    localStorage.removeItem(`gameverse_${gameId}_save_${difficulty}`)
  } catch {
    // localStorage unavailable
  }
}

export default function VictoryScreen({
  time,
  onNext,
  onReset,
  onHome,
  gameId,
  difficulty,
  message,
}: VictoryScreenProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const recordedKeyRef = useRef<string | null>(null)
  const { recordWin } = useStats()
  const { navigateWithTransition } = usePageTransition()

  const handleHome = useCallback(() => {
    playTick()
    clearSavedProgress(gameId, difficulty)
    if (onHome) {
      onHome()
    } else {
      navigateWithTransition('/')
    }
  }, [gameId, difficulty, onHome, navigateWithTransition])

  useEffect(() => {
    const winKey = `${gameId ?? ''}-${difficulty ?? ''}-${time}`
    if (recordedKeyRef.current !== winKey) {
      recordedKeyRef.current = winKey
      if (gameId && difficulty) {
        recordWin(gameId, difficulty, time)
        clearSavedProgress(gameId, difficulty)
      }
      playVictorySound()
    }

    const ctx = gsap.context(() => {
      if (containerRef.current) {
        gsap.fromTo(
          containerRef.current.children,
          { opacity: 0, scale: 0.9, y: 16 },
          { opacity: 1, scale: 1, y: 0, duration: 0.5, stagger: 0.1, ease: 'back.out(1.4)' }
        )
      }
    }, containerRef)

    return () => ctx.revert()
  }, [gameId, difficulty, time, recordWin])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleHome()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleHome])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-dialog-title"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(6, 9, 7, 0.85)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: 'var(--space-6)',
      }}
    >
      <div
        ref={containerRef}
        style={{
          width: '100%',
          maxWidth: '380px',
          backgroundColor: 'var(--color-surface)',
          border: '2px solid var(--color-border)',
          borderRadius: 'var(--radius-lg)',
          padding: 'var(--space-10)',
          boxShadow: 'var(--shadow-neon-glow-hover)',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <div
          aria-hidden="true"
          style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            backgroundColor: 'var(--color-accent-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--color-accent-text)',
            marginBottom: 'var(--space-6)',
            border: '2px solid var(--color-border)',
            boxShadow: 'var(--shadow-neon-glow)',
          }}
        >
          <span style={{ fontSize: '32px', filter: 'drop-shadow(0 0 6px var(--color-accent))' }}>★</span>
        </div>

        <h2
          id="victory-dialog-title"
          style={{
            fontSize: 'var(--text-xl)',
            fontWeight: 700,
            letterSpacing: 'var(--tracking-tight)',
            marginBottom: 'var(--space-2)',
            textShadow: 'var(--shadow-neon-text)',
          }}
        >
          {t`[ PUZZLE COMPLETADO ]`}
        </h2>

        <p
          style={{
            fontSize: 'var(--text-sm)',
            color: 'var(--color-text-secondary)',
            marginBottom: 'var(--space-6)',
          }}
        >
          {message || t`¡Has completado el puzzle con éxito!`}
        </p>

        {/* Cronómetro Nixie final */}
        <div
          style={{
            backgroundColor: '#0A0D0B',
            border: '2px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            padding: 'var(--space-4) var(--space-8)',
            marginBottom: 'var(--space-8)',
            width: '100%',
            boxShadow: 'var(--shadow-neon-glow)',
          }}
        >
          <span
            style={{
              fontSize: '10px',
              color: 'var(--color-text-secondary)',
              textTransform: 'uppercase',
              letterSpacing: 'var(--tracking-wide)',
              fontWeight: 700,
              display: 'block',
              marginBottom: 'var(--space-1)',
            }}
          >
            {t`TIEMPO REGISTRADO`}
          </span>
          <span
            className="font-mono"
            style={{
              fontSize: 'var(--text-2xl)',
              fontWeight: 700,
              color: 'var(--color-accent-text)',
              textShadow: 'var(--shadow-neon-text)',
            }}
          >
            {formatTime(time)}
          </span>
        </div>

        {/* Acciones */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-3)',
            width: '100%',
          }}
        >
          <button
            onClick={() => {
              playTick()
              clearSavedProgress(gameId, difficulty)
              onNext()
            }}
            className="neon-glow"
            style={{
              width: '100%',
              padding: 'var(--space-3)',
              backgroundColor: 'var(--color-accent)',
              color: '#060907',
              borderRadius: 'var(--radius-md)',
              fontWeight: 700,
              fontSize: 'var(--text-sm)',
              letterSpacing: 'var(--tracking-wide)',
              transition: 'background-color var(--transition-fast)',
              boxShadow: 'var(--shadow-neon-glow)',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-accent-hover)')}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-accent)')}
          >
            {t`SIGUIENTE PUZZLE`}
          </button>

          <button
            onClick={() => {
              playTick()
              onReset()
            }}
            style={{
              width: '100%',
              padding: 'var(--space-3)',
              backgroundColor: 'transparent',
              color: 'var(--color-text-secondary)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              fontWeight: 600,
              fontSize: 'var(--text-sm)',
              transition: 'all var(--transition-fast)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'var(--color-surface-2)'
              e.currentTarget.style.color = 'var(--color-text-primary)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent'
              e.currentTarget.style.color = 'var(--color-text-secondary)'
            }}
          >
            {t`REINICIAR`}
          </button>

          <button
            onClick={handleHome}
            style={{
              width: '100%',
              padding: 'var(--space-3)',
              backgroundColor: 'transparent',
              color: 'var(--color-text-secondary)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              fontWeight: 600,
              fontSize: 'var(--text-sm)',
              transition: 'all var(--transition-fast)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'var(--color-surface-2)'
              e.currentTarget.style.color = 'var(--color-text-primary)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent'
              e.currentTarget.style.color = 'var(--color-text-secondary)'
            }}
          >
            {t`VOLVER AL INICIO`}
          </button>
        </div>
      </div>
    </div>
  )
}
