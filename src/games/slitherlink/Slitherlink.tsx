import { useSlitherlink } from './hooks/useSlitherlink'
import Board from './components/Board'
import GameHeaderWidget from '@/components/game-shared/GameHeader'
import DifficultySelector from '@/components/game-shared/DifficultySelector'
import VictoryScreen from '@/components/game-shared/VictoryScreen'
import GameInfoModal from '@/components/game-shared/GameInfoModal'
import { useState, useEffect, useRef } from 'react'
import { type Difficulty } from '@/types/game'
import { usePageTransition } from '@/components/layout/PageTransitionWrapper'
import { ArrowUUpLeft, ArrowUUpRight } from '@phosphor-icons/react'
import { t } from '@lingui/macro'
import { useLingui } from '@lingui/react'

export default function Slitherlink() {
  useLingui() // Suscripción activa al cambio de idioma
  const {
    state,
    toggleEdge,
    undo,
    redo,
    setDifficulty,
    nextPuzzle,
    resetPuzzle,
    applyHint,
    saveProgress,
    clearProgress,
  } = useSlitherlink('easy')

  const [showVictory, setShowVictory] = useState(false)
  const [showInfo, setShowInfo] = useState(false)
  const { navigateWithTransition } = usePageTransition()

  const SLITHERLINK_RULES = [
    {
      title: t`Objetivo`,
      content: [
        t`Conecta los puntos mediante líneas horizontales y verticales para formar un único circuito cerrado continuo (un lazo o cercado gigante) sin cruces ni ramificaciones.`,
      ],
    },
    {
      title: t`Restricciones`,
      content: [
        t`El número en cada celda indica exactamente cuántos de sus cuatro bordes deben ser líneas del circuito.`,
        t`Si una casilla tiene un "0", significa que ninguno de sus cuatro lados puede tener una línea.`,
        t`Las celdas vacías (sin número) pueden tener cualquier cantidad de líneas a su alrededor.`,
        t`Debe haber un único bucle continuo; no se permiten bucles aislados secundarios ni líneas muertas (extremos sueltos).`,
      ],
    },
    {
      title: t`Controles`,
      content: [
        t`Toca un borde vacío para trazar una línea (la valla).`,
        t`Toca de nuevo para colocar una "X", marcando con certeza que por ahí no pasa el circuito.`,
        t`Toca una tercera vez para dejar el borde vacío de nuevo.`,
      ],
    },
  ]

  // Disparar overlay de victoria con delay tras completar el lazo
  useEffect(() => {
    if (!state.isVictory) return
    const timer = setTimeout(() => {
      setShowVictory(true)
    }, 600)
    return () => clearTimeout(timer)
  }, [state.isVictory])

  const handleDifficultyChange = (diff: Difficulty) => {
    setShowVictory(false)
    setDifficulty(diff)
  }

  const handleReset = () => {
    setShowVictory(false)
    resetPuzzle()
  }

  const handleNext = () => {
    setShowVictory(false)
    nextPuzzle()
  }

  const handleBack = () => {
    if (state.moves > 0 && !state.isVictory) {
      saveProgress()
    } else if (state.isVictory || state.moves === 0) {
      clearProgress()
    }
    navigateWithTransition('/')
  }

  const handleBackRef = useRef(handleBack)
  useEffect(() => {
    handleBackRef.current = handleBack
  })

  // Escuchar el evento de salida global de la consola
  useEffect(() => {
    const onGlobalExitRequest = () => {
      handleBackRef.current()
    }
    window.addEventListener('request-game-exit', onGlobalExitRequest)
    return () => window.removeEventListener('request-game-exit', onGlobalExitRequest)
  }, [])

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        width: '100%',
        gap: 'var(--space-6)',
        position: 'relative',
      }}
    >
      {/* Header Widget con HUD Nixie y botones */}
      <GameHeaderWidget
        title="Slitherlink"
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

      {/* Selector de dificultad mapeando el tamaño del grid */}
      <DifficultySelector
        current={state.difficulty}
        onChange={handleDifficultyChange}
        labels={{ easy: '4x4', medium: '6x6', hard: '8x8', expert: '10x10' }}
      />

      {/* Contenedor con variables CSS anuladas para inyectar el Fucsia Láser solo en el tablero */}
      <div
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 'var(--space-4)',
          // Sobrescribimos localmente el diseño de acento a fucsia brillante
          '--color-accent': '#D946EF',
          '--color-accent-hover': '#F0ABFC',
          '--color-accent-subtle': 'rgba(217, 70, 239, 0.12)',
          '--color-accent-text': '#F472B6',
          '--color-border': 'rgba(217, 70, 239, 0.3)',
          '--shadow-neon-glow': '0 0 16px rgba(217, 70, 239, 0.4), 0 0 4px rgba(217, 70, 239, 0.15)',
        } as React.CSSProperties}
      >
        <Board
          puzzle={state.puzzle}
          hEdges={state.hEdges}
          vEdges={state.vEdges}
          validation={state.validation}
          hintedEdge={state.hintedEdge}
          onEdgeClick={toggleEdge}
        />

        {/* Botones de Deshacer / Rehacer Premium */}
        <div
          style={{
            display: 'flex',
            gap: 'var(--space-4)',
            marginTop: 'var(--space-2)',
          }}
        >
          <button
            onClick={undo}
            disabled={state.historyIndex === 0 || state.isVictory}
            className="neon-glow-hover"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: 'var(--space-2) var(--space-4)',
              border: '2px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-surface-2)',
              color: state.historyIndex === 0 || state.isVictory ? 'var(--color-text-disabled)' : 'var(--color-text-primary)',
              cursor: state.historyIndex === 0 || state.isVictory ? 'not-allowed' : 'pointer',
              opacity: state.historyIndex === 0 || state.isVictory ? 0.4 : 1,
              fontFamily: 'var(--font-sans)',
              fontSize: '11px',
              fontWeight: 600,
            }}
          >
            <ArrowUUpLeft size={14} weight="bold" />
            {t`DESHACER`}
          </button>
          <button
            onClick={redo}
            disabled={state.historyIndex === state.history.length - 1 || state.isVictory}
            className="neon-glow-hover"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: 'var(--space-2) var(--space-4)',
              border: '2px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-surface-2)',
              color:
                state.historyIndex === state.history.length - 1 || state.isVictory ? 'var(--color-text-disabled)' : 'var(--color-text-primary)',
              cursor: state.historyIndex === state.history.length - 1 || state.isVictory ? 'not-allowed' : 'pointer',
              opacity: state.historyIndex === state.history.length - 1 || state.isVictory ? 0.4 : 1,
              fontFamily: 'var(--font-sans)',
              fontSize: '11px',
              fontWeight: 600,
            }}
          >
            {t`REHACER`}
            <ArrowUUpRight size={14} weight="bold" />
          </button>
        </div>
      </div>

      {/* Ayuda táctil */}
      <p
        style={{
          fontSize: 'var(--text-xs)',
          color: 'var(--color-text-secondary)',
          textAlign: 'center',
          maxWidth: '44ch',
          lineHeight: 1.5,
          marginTop: 'var(--space-2)',
        }}
      >
        {t`Toca los bordes para trazar el bucle. Cíclico: Línea → Bloqueo (X) → Vacío.`}
      </p>

      {/* Modal explicativo de reglas */}
      {showInfo && (
        <GameInfoModal
          gameName="Slitherlink"
          sections={SLITHERLINK_RULES}
          onClose={() => setShowInfo(false)}
        />
      )}

      {/* Overlay de Victoria */}
      {state.isVictory && showVictory && (
        <VictoryScreen
          time={state.time}
          onNext={handleNext}
          onReset={handleReset}
          gameId="slitherlink"
          difficulty={state.difficulty}
          message={t`¡Felicidades! Has cerrado el cercado con un bucle láser perfecto.`}
        />
      )}
    </div>
  )
}