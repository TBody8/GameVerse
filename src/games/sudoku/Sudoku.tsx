import { useSudoku } from './hooks/useSudoku'
import Board from './components/Board'
import VirtualNumpad from './components/VirtualNumpad'
import GameHeaderWidget from '@/components/game-shared/GameHeader'
import DifficultySelector from '@/components/game-shared/DifficultySelector'
import VictoryScreen from '@/components/game-shared/VictoryScreen'
import GameInfoModal from '@/components/game-shared/GameInfoModal'
import { useState, useEffect, useRef } from 'react'
import { type Difficulty } from '@/types/game'
import { usePageTransition } from '@/components/layout/PageTransitionWrapper'
import { ArrowUUpLeft, ArrowUUpRight, Heart } from '@phosphor-icons/react'
import { t } from '@lingui/macro'
import { useLingui } from '@lingui/react'
import { formatTime } from '@/utils/storage'

export default function Sudoku() {
  useLingui() // Suscripción activa al cambio de idioma
  const {
    state,
    selectCell,
    setCellValue,
    togglePencilMode,
    undo,
    redo,
    setDifficulty,
    nextPuzzle,
    resetPuzzle,
    applyHint,
    saveProgress,
    clearProgress,
  } = useSudoku('easy')

  const [showVictory, setShowVictory] = useState(false)
  const [showInfo, setShowInfo] = useState(false)
  const { navigateWithTransition } = usePageTransition()

  // Determinar si el borrador está habilitado (para cualquier celda no fija con número o notas)
  const selectedCellData = state.selectedCell ? state.board[state.selectedCell.row][state.selectedCell.col] : null
  const canErase =
    selectedCellData !== null &&
    !selectedCellData.isFixed &&
    (selectedCellData.value !== null || selectedCellData.notes.length > 0)

  const SUDOKU_RULES = [
    {
      title: t`Objetivo`,
      content: [
        t`Completa la cuadrícula de 9x9 celdas de modo que cada fila, cada columna y cada una de las nueve subcuadrículas de 3x3 (regiones) contengan los números del 1 al 9 sin repetir ninguno.`,
      ],
    },
    {
      title: t`Vidas y Errores`,
      content: [
        t`¡Cuidado! Si introduces un número incorrecto (que no coincide con la solución lógica única), perderás 1 vida.`,
        t`Dispones de un máximo de 3 vidas. Si cometes 3 errores, el tablero se bloqueará y habrás perdido la partida.`,
      ],
    },
    {
      title: t`Restricciones`,
      content: [
        t`Las pistas iniciales fijadas por el sistema (números grises) están bloqueadas y no se pueden modificar o borrar.`,
        t`Cualquier conflicto posicional momentáneo se encenderá en rojo neón. Sin embargo, solo los números consolidados incorrectos descuentan vidas.`,
      ],
    },
    {
      title: t`Notas (Lápiz)`,
      content: [
        t`Usa el botón de "Notas" para alternar el modo borrador. Cuando esté activo, podrás colocar posibles candidatos en miniatura en las esquinas de cada casilla vacía.`,
        t`Al consolidar un número sólido en una celda, el sistema limpiará automáticamente las anotaciones obsoletas de su vecindario para ahorrarte microgestión.`,
      ],
    },
  ]

  // Disparar overlay de victoria con delay tras rellenar correctamente
  useEffect(() => {
    if (!state.isVictory) return
    const timer = setTimeout(() => {
      setShowVictory(true)
    }, 600)
    return () => clearTimeout(timer)
  }, [state.isVictory])

  // Calcular las frecuencias de colocación correcta de cada dígito
  const numberCounts: Record<number, number> = {
    1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0,
  }

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const val = state.board[r][c].value
      if (val !== null && val === state.puzzle.solution[r][c]) {
        numberCounts[val]++
      }
    }
  }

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

  // Escuchar el evento de salida global de la consola GameVerse
  useEffect(() => {
    const onGlobalExitRequest = () => {
      handleBackRef.current()
    }
    window.addEventListener('request-game-exit', onGlobalExitRequest)
    return () => window.removeEventListener('request-game-exit', onGlobalExitRequest)
  }, [])

  // Escuchar entrada por teclado físico para comodidad en escritorio
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showInfo || e.ctrlKey || e.metaKey || e.altKey) return
      if (state.isVictory || state.isGameOver) return

      const key = e.key

      // Navegación con flechas entre celdas
      if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight') {
        e.preventDefault()
        if (!state.selectedCell) {
          selectCell(0, 0)
          return
        }
        const { row, col } = state.selectedCell
        if (key === 'ArrowUp') selectCell(Math.max(0, row - 1), col)
        else if (key === 'ArrowDown') selectCell(Math.min(8, row + 1), col)
        else if (key === 'ArrowLeft') selectCell(row, Math.max(0, col - 1))
        else if (key === 'ArrowRight') selectCell(row, Math.min(8, col + 1))
        return
      }

      if (!state.selectedCell) return

      // Comprobar si es un número del 1 al 9
      if (/^[1-9]$/.test(key)) {
        setCellValue(parseInt(key, 10))
      } else if (key === 'Backspace' || key === 'Delete' || key === '0') {
        setCellValue(null) // Borrar valor
      } else if (key.toLowerCase() === 'n') {
        togglePencilMode() // Atajo de notas
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [state.selectedCell, state.isVictory, state.isGameOver, state.isPencilMode, showInfo])

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        width: '100%',
        gap: 'var(--space-6)',
        position: 'relative',
        // ANULACIÓN GLOBAL DEL SISTEMA DE DISEÑO A AZUL COBALTO NEÓN
        '--color-accent': '#3B82F6', // Azul Cobalto
        '--color-accent-hover': '#60A5FA',
        '--color-accent-subtle': 'rgba(59, 130, 246, 0.12)',
        '--color-accent-text': '#93C5FD',
        '--color-border': 'rgba(59, 130, 246, 0.3)',
        '--shadow-neon-glow': '0 0 16px rgba(59, 130, 246, 0.4), 0 0 4px rgba(59, 130, 246, 0.15)',
      } as React.CSSProperties}
    >
      {/* Header Widget */}
      <GameHeaderWidget
        title="Sudoku"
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

      {/* HUD de Vidas / Errores */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 'var(--space-3)',
          fontSize: 'var(--text-xs)',
          fontFamily: 'var(--font-mono)',
          color: 'var(--color-text-secondary)',
          backgroundColor: '#0A0D0B',
          border: '2px solid var(--color-border)',
          borderRadius: 'var(--radius-md)',
          padding: 'var(--space-2) var(--space-4)',
          letterSpacing: 'var(--tracking-wide)',
          boxShadow: 'var(--shadow-neon-glow)',
          textShadow: 'var(--shadow-neon-text)',
        }}
      >
        <span style={{ fontWeight: 600 }}>{t`ERRORES:`}</span>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          {[1, 2, 3].map(heartIdx => {
            const isLost = heartIdx > state.lives
            return (
              <Heart
                key={`heart-${heartIdx}`}
                size={15}
                weight={isLost ? 'regular' : 'fill'}
                style={{
                  color: isLost ? 'var(--color-text-disabled)' : 'var(--color-error)',
                  filter: isLost ? 'none' : 'drop-shadow(0 0 4px var(--color-error))',
                  transition: 'all var(--transition-fast)',
                }}
              />
            )
          })}
        </div>
        <span style={{ color: 'var(--color-error)', fontWeight: 700 }}>
          {`(${3 - state.lives}/3)`}
        </span>
      </div>

      {/* Contenedor principal del tablero y controles */}
      <div
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 'var(--space-5)',
        }}
      >
        {/* Tablero 9x9 */}
        <Board
          board={state.board}
          selectedCell={state.selectedCell}
          validation={state.validation}
          onCellClick={selectCell}
          puzzleId={state.puzzle.id}
        />

        {/* Teclado Numérico Virtual para Móviles */}
        <VirtualNumpad
          isPencilMode={state.isPencilMode}
          numberCounts={numberCounts}
          onNumberPress={setCellValue}
          onErasePress={() => setCellValue(null)}
          onTogglePencil={togglePencilMode}
          canErase={canErase}
        />

        {/* Botones de Deshacer / Rehacer Premium */}
        <div
          style={{
            display: 'flex',
            gap: 'var(--space-4)',
            marginTop: 'var(--space-1)',
          }}
        >
          <button
            onClick={undo}
            disabled={state.historyIndex === 0 || state.isGameOver || state.isVictory}
            className="neon-glow-hover"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: 'var(--space-2) var(--space-4)',
              border: '2px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-surface-2)',
              color: state.historyIndex === 0 || state.isGameOver || state.isVictory ? 'var(--color-text-disabled)' : 'var(--color-text-primary)',
              cursor: state.historyIndex === 0 || state.isGameOver || state.isVictory ? 'not-allowed' : 'pointer',
              opacity: state.historyIndex === 0 || state.isGameOver || state.isVictory ? 0.4 : 1,
              fontFamily: 'var(--font-sans)',
              fontSize: '11px',
              fontWeight: 600,
              transition: 'all var(--transition-fast)',
            }}
          >
            <ArrowUUpLeft size={14} weight="bold" />
            {t`DESHACER`}
          </button>
          <button
            onClick={redo}
            disabled={state.historyIndex === state.history.length - 1 || state.isGameOver || state.isVictory}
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
                state.historyIndex === state.history.length - 1 || state.isGameOver || state.isVictory ? 'var(--color-text-disabled)' : 'var(--color-text-primary)',
              cursor: state.historyIndex === state.history.length - 1 || state.isGameOver || state.isVictory ? 'not-allowed' : 'pointer',
              opacity: state.historyIndex === state.history.length - 1 || state.isGameOver || state.isVictory ? 0.4 : 1,
              fontFamily: 'var(--font-sans)',
              fontSize: '11px',
              fontWeight: 600,
              transition: 'all var(--transition-fast)',
            }}
          >
            {t`REHACER`}
            <ArrowUUpRight size={14} weight="bold" />
          </button>
        </div>
      </div>

      {/* Ayuda de Atajos */}
      <p
        style={{
          fontSize: 'var(--text-xs)',
          color: 'var(--color-text-secondary)',
          textAlign: 'center',
          maxWidth: '44ch',
          lineHeight: 1.5,
        }}
      >
        {t`Puedes usar el teclado físico: del 1 al 9, 0 o Retroceso para borrar, y la tecla "N" para Notas.`}
      </p>

      {/* Modal explicativo de reglas */}
      {showInfo && (
        <div
          style={{
            // Re-establecer variables del chasis de GameVerse al verde esmeralda para este modal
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
            gameName="Sudoku"
            sections={SUDOKU_RULES}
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
          gameId="sudoku"
          difficulty={state.difficulty}
          message={t`¡Felicidades! Has completado el Sudoku con una precisión matemática perfecta.`}
        />
      )}

      {/* Overlay de Derrota (Game Over) */}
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
              <Heart size={32} weight="fill" style={{ color: 'var(--color-error)', filter: 'drop-shadow(0 0 6px var(--color-error))' }} />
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
              {t`[ CONSOLA BLOQUEADA ]`}
            </h2>

            <p
              style={{
                fontSize: 'var(--text-sm)',
                color: 'var(--color-text-secondary)',
                marginBottom: 'var(--space-6)',
                lineHeight: 1.5,
              }}
            >
              {t`Has cometido 3 errores de precisión. El sistema se ha bloqueado por seguridad.`}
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
