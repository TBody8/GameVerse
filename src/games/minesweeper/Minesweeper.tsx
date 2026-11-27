import { useMinesweeper } from './hooks/useMinesweeper'
import Board from './components/Board'
import ControlPanel from './components/ControlPanel'
import GameHeaderWidget from '@/components/game-shared/GameHeader'
import DifficultySelector from '@/components/game-shared/DifficultySelector'
import VictoryScreen from '@/components/game-shared/VictoryScreen'
import GameInfoModal from '@/components/game-shared/GameInfoModal'
import { useState, useEffect, useRef } from 'react'
import { type Difficulty } from '@/types/game'
import { usePageTransition } from '@/components/layout/PageTransitionWrapper'
import { Skull } from '@phosphor-icons/react'
import { t } from '@lingui/macro'
import { useLingui } from '@lingui/react'
import { formatTime } from '@/utils/storage'

export default function Minesweeper() {
  useLingui() // Suscripción activa i18n
  const {
    state,
    revealCell,
    toggleFlag,
    chordClick,
    setDifficulty,
    resetGame,
    nextGame,
    applyHint,
    saveProgress,
    clearProgress,
  } = useMinesweeper('easy')

  const [showVictory, setShowVictory] = useState(false)
  const [showInfo, setShowInfo] = useState(false)
  const { navigateWithTransition } = usePageTransition()

  const MINESWEEPER_RULES = [
    {
      title: t`Objetivo`,
      content: [
        t`Despeja por completo el terreno de juego revelando todas las casillas seguras sin detonar ninguna de las minas ocultas.`,
      ],
    },
    {
      title: t`Mecánicas y Pistas`,
      content: [
        t`Al revelar una celda segura, verás un número del 1 al 8. Dicho número indica cuántas minas colindan a su alrededor en sus 8 vecinos adyacentes y diagonales.`,
        t`Si la celda no tiene minas vecinas, se quedará en blanco y provocará una propagación automática revelando las celdas seguras contiguas.`,
      ],
    },
    {
      title: t`Primer Toque Seguro`,
      content: [
        t`¡Garantía GameVerse! Tu primer movimiento en el tablero nunca tocará una mina y abrirá siempre una zona despejada segura para iniciar tu partida fluidamente.`,
      ],
    },
    {
      title: t`Controles Ergonómicos`,
      content: [
        t`En ordenadores: Clic izquierdo para excavar y Clic derecho para colocar una bandera de peligro.`,
        t`En dispositivos móviles: Toque rápido para excavar y Toque mantenido (Long Press de 260ms) para colocar/quitar una bandera directamente.`,
      ],
    },
    {
      title: t`Chord Clicking (Cuerda)`,
      content: [
        t`¡Para profesionales! Si ya has revelado un número y colocas a su alrededor la cantidad exacta de banderas correspondientes, toca el número para revelar automáticamente todas las celdas tapadas restantes de ese vecindario.`,
      ],
    },
  ]

  // Disparar overlay de victoria
  useEffect(() => {
    if (!state.isVictory) return
    const timer = setTimeout(() => {
      setShowVictory(true)
    }, 700)
    return () => clearTimeout(timer)
  }, [state.isVictory])

  const handleDifficultyChange = (diff: Difficulty) => {
    setShowVictory(false)
    setDifficulty(diff)
  }

  const handleReset = () => {
    setShowVictory(false)
    resetGame()
  }

  const handleNext = () => {
    setShowVictory(false)
    nextGame()
  }

  const handleBack = () => {
    if (state.moves > 0 && !state.isVictory && !state.isGameOver) {
      saveProgress()
    } else if (state.isVictory || state.isGameOver || state.moves === 0) {
      clearProgress()
    }
    navigateWithTransition('/')
  }

  const handleBackRef = useRef(handleBack)
  useEffect(() => {
    handleBackRef.current = handleBack
  })

  // Atajos globales de la consola
  useEffect(() => {
    const onGlobalExitRequest = () => {
      handleBackRef.current()
    }
    window.addEventListener('request-game-exit', onGlobalExitRequest)
    return () => window.removeEventListener('request-game-exit', onGlobalExitRequest)
  }, [])

  // Soporte para teclado físico (PC)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showInfo || e.ctrlKey || e.metaKey || e.altKey) return
      if (state.isVictory || state.isGameOver) return

      const key = e.key.toLowerCase()
      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault()
        applyHint() // Aplicar pista mágica
      } else if (key === 'r') {
        handleReset() // Reiniciar
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [state.isVictory, state.isGameOver, state.isFirstMove, showInfo])

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        width: '100%',
        gap: 'var(--space-6)',
        position: 'relative',
        // SOBRESCRITURA DE VARIABLES CSS LOCALES A AMBAR HAZMAT
        '--color-accent': '#F59E0B', // Ámbar Warning
        '--color-accent-hover': '#FBBF24',
        '--color-accent-subtle': 'rgba(245, 158, 11, 0.12)',
        '--color-accent-text': '#FDE047',
        '--color-border': 'rgba(245, 158, 11, 0.3)',
        '--shadow-neon-glow': '0 0 16px rgba(245, 158, 11, 0.4), 0 0 4px rgba(245, 158, 11, 0.15)',
      } as React.CSSProperties}
    >
      {/* Header Widget */}
      <GameHeaderWidget
        title={t`Buscaminas`}
        difficulty={
          state.difficulty === 'easy' ? t`Fácil` :
          state.difficulty === 'medium' ? t`Medio` :
          state.difficulty === 'hard' ? t`Difícil` : t`Experto`
        }
        time={state.time}
        onReset={handleReset}
        onNext={handleNext}
        onBack={handleBack}
        onHint={applyHint}
        onInfo={() => setShowInfo(true)}
      />

      {/* Selector de Dificultad */}
      <DifficultySelector
        current={state.difficulty}
        onChange={handleDifficultyChange}
        labels={{ easy: t`Fácil`, medium: t`Medio`, hard: t`Difícil`, expert: t`Experto` }}
      />

      {/* Contenedor principal de mandos */}
      <div
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 'var(--space-5)',
        }}
      >
        {/* Tablero de Minas */}
        <Board
          board={state.board}
          onCellClick={revealCell}
          onCellLongPress={toggleFlag}
          onCellChord={chordClick}
          isGameOver={state.isGameOver}
          isVictory={state.isVictory}
        />

        {/* Panel inferior con Nixie count */}
        <ControlPanel
          flagsLeft={state.flagsLeft}
        />
      </div>

      {/* Atajos de teclado en PC */}
      <p
        style={{
          fontSize: 'var(--text-xs)',
          color: 'var(--color-text-secondary)',
          textAlign: 'center',
          maxWidth: '44ch',
          lineHeight: 1.5,
        }}
      >
        {t`Puedes usar el mouse (izq: excavar, der: bandera) o teclado: Barra Espaciadora para pistas y "R" para reiniciar.`}
      </p>

      {/* Modal explicativo de reglas en VERDE ESMERALDA */}
      {showInfo && (
        <div
          style={{
            // Re-establecer variables del chasis al verde esmeralda para el modal
            '--color-accent': '#059669',
            '--color-accent-hover': '#10B981',
            '--color-accent-subtle': 'rgba(5, 150, 105, 0.15)',
            '--color-accent-text': '#34D399',
            '--color-border': 'rgba(5, 150, 105, 0.25)',
            '--shadow-neon-glow': '0 0 16px rgba(5, 150, 105, 0.35), 0 0 4px rgba(5, 150, 105, 0.15)',
            '--shadow-neon-text': '0 0 8px rgba(5, 150, 105, 0.5)',
          } as React.CSSProperties}
        >
          <GameInfoModal
            gameName={t`Buscaminas`}
            sections={MINESWEEPER_RULES}
            onClose={() => setShowInfo(false)}
          />
        </div>
      )}

      {/* Overlay de Victoria */}
      {state.isVictory && showVictory && (
        <VictoryScreen
          time={state.time}
          onNext={handleNext}
          onReset={handleReset}
          gameId="minesweeper"
          difficulty={state.difficulty}
          message={t`¡Felicidades! Has desactivado y despejado la cuadrícula de minas de forma segura.`}
        />
      )}

      {/* Overlay de Derrota (OLED Warning) */}
      {state.isGameOver && (
        <div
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
            style={{
              width: '100%',
              maxWidth: '380px',
              backgroundColor: 'var(--color-surface)',
              border: '2px solid var(--color-error)',
              borderRadius: 'var(--radius-lg)',
              padding: 'var(--space-10)',
              boxShadow: '0 0 24px rgba(239, 68, 68, 0.4)',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                backgroundColor: 'rgba(239, 68, 68, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--color-error)',
                marginBottom: 'var(--space-6)',
                border: '2px solid var(--color-error)',
                boxShadow: '0 0 16px rgba(239, 68, 68, 0.3)',
              }}
            >
              <Skull size={32} weight="fill" style={{ color: 'var(--color-error)', filter: 'drop-shadow(0 0 6px var(--color-error))' }} />
            </div>

            <h2
              style={{
                fontSize: 'var(--text-xl)',
                fontWeight: 700,
                letterSpacing: 'var(--tracking-tight)',
                marginBottom: 'var(--space-2)',
                color: 'var(--color-error)',
                textShadow: '0 0 8px rgba(239, 68, 68, 0.5)',
              }}
            >
              {t`[ DETONACIÓN DETECTADA ]`}
            </h2>

            <p
              style={{
                fontSize: 'var(--text-sm)',
                color: 'var(--color-text-secondary)',
                marginBottom: 'var(--space-6)',
                lineHeight: 1.5,
              }}
            >
              {t`Has pisado una mina activa. El terreno ha colapsado y la cabina se ha cerrado.`}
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
                {t`TIEMPO TRANSCURRIDO`}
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
                {formatTime(state.time)}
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
                onClick={handleReset}
                className="neon-glow"
                style={{
                  width: '100%',
                  padding: 'var(--space-3)',
                  backgroundColor: 'var(--color-error)',
                  color: '#FFFFFF',
                  borderRadius: 'var(--radius-md)',
                  fontWeight: 700,
                  fontSize: 'var(--text-sm)',
                  letterSpacing: 'var(--tracking-wide)',
                  transition: 'background-color var(--transition-fast)',
                  boxShadow: '0 0 12px rgba(239, 68, 68, 0.4)',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#DC2626')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-error)')}
              >
                {t`REINTENTAR TABLERO`}
              </button>

              <button
                onClick={handleNext}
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
                {t`NUEVO TABLERO`}
              </button>

              <button
                onClick={handleBack}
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
      )}
    </div>
  )
}
