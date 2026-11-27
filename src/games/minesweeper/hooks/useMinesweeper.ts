import { useReducer, useEffect } from 'react'
import { type Difficulty } from '@/types/game'
import { type Cell, type GridSize, type GameState } from '../logic/types'
import { createEmptyBoard, initializeBoardWithMines, revealCell, executeChord } from '../logic/engine'
import { playTick, playBlock } from '@/utils/audio'

type GameAction =
  | { type: 'REVEAL_CELL'; row: number; col: number }
  | { type: 'TOGGLE_FLAG'; row: number; col: number }
  | { type: 'CHORD_CLICK'; row: number; col: number }
  | { type: 'SET_DIFFICULTY'; difficulty: Difficulty }
  | { type: 'RESET_GAME' }
  | { type: 'NEXT_GAME' }
  | { type: 'APPLY_HINT' }
  | { type: 'LOAD_STATE'; state: GameState }
  | { type: 'TICK' }

function getGridSpecs(difficulty: Difficulty): { gridSize: GridSize; mineCount: number } {
  switch (difficulty) {
    case 'easy':
      return { gridSize: { rows: 9, cols: 9 }, mineCount: 10 }
    case 'medium':
      return { gridSize: { rows: 12, cols: 12 }, mineCount: 22 }
    case 'hard':
      return { gridSize: { rows: 15, cols: 15 }, mineCount: 45 }
    case 'expert':
      return { gridSize: { rows: 18, cols: 18 }, mineCount: 75 }
    default:
      return { gridSize: { rows: 9, cols: 9 }, mineCount: 10 }
  }
}

function loadSavedProgress(difficulty: Difficulty): GameState | null {
  try {
    const saved = localStorage.getItem(`gameverse_minesweeper_save_${difficulty}`)
    if (saved) {
      const parsed = JSON.parse(saved) as GameState
      if (parsed && parsed.board) {
        return parsed
      }
    }
  } catch {
    // Ignorar save corrupto
  }
  return null
}

function createNewGameState(difficulty: Difficulty): GameState {
  const { gridSize, mineCount } = getGridSpecs(difficulty)
  const board = createEmptyBoard(gridSize.rows, gridSize.cols)

  return {
    difficulty,
    gridSize,
    mineCount,
    board,
    isFirstMove: true,
    isVictory: false,
    isGameOver: false,
    time: 0,
    moves: 0,
    flagsLeft: mineCount,
  }
}

function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'LOAD_STATE':
      return {
        ...action.state,
      }

    case 'REVEAL_CELL': {
      if (state.isVictory || state.isGameOver) return state
      const { row, col } = action
      const cell = state.board[row][col]

      // Si tiene bandera o ya está revelada, no hacemos nada
      if (cell.isFlagged || cell.isRevealed) return state

      let currentBoard = state.board
      let isFirstMove = state.isFirstMove

      // Toque seguro: sembrar minas en el primer toque
      if (isFirstMove) {
        currentBoard = initializeBoardWithMines(state.board, row, col, state.mineCount)
        isFirstMove = false
      }

      // Revelar celda
      const res = revealCell(currentBoard, row, col)
      let newBoard = res.board
      const isGameOver = res.exploded
      let isVictory = false

      if (isGameOver) {
        // Revelar todas las minas al perder
        newBoard = newBoard.map(r =>
          r.map(c => (c.isMine ? { ...c, isRevealed: true } : c))
        )
      } else {
        // Verificar condición de victoria: todas las celdas seguras reveladas
        const allSafeRevealed = newBoard.every(r =>
          r.every(c => c.isMine || c.isRevealed)
        )
        if (allSafeRevealed) {
          isVictory = true
          // Poner banderas en todas las minas por estética
          newBoard = newBoard.map(r =>
            r.map(c => (c.isMine ? { ...c, isFlagged: true } : c))
          )
        }
      }

      return {
        ...state,
        board: newBoard,
        isFirstMove,
        isGameOver,
        isVictory,
        moves: state.moves + 1,
        flagsLeft: isVictory ? 0 : state.mineCount - countFlags(newBoard),
      }
    }

    case 'TOGGLE_FLAG': {
      if (state.isVictory || state.isGameOver || state.isFirstMove) return state
      const { row, col } = action
      const cell = state.board[row][col]

      if (cell.isRevealed) return state

      const newBoard = state.board.map((r, ri) =>
        r.map((c, ci) => (ri === row && ci === col ? { ...c, isFlagged: !c.isFlagged } : c))
      )

      return {
        ...state,
        board: newBoard,
        flagsLeft: state.mineCount - countFlags(newBoard),
      }
    }

    case 'CHORD_CLICK': {
      if (state.isVictory || state.isGameOver || state.isFirstMove) return state
      const { row, col } = action
      const cell = state.board[row][col]

      if (!cell.isRevealed || cell.isMine) return state

      const res = executeChord(state.board, row, col)
      if (res.cellsRevealed === 0) return state // El Chord no hizo nada (banderas no coinciden o no hay vecinos tapados)

      let newBoard = res.board
      const isGameOver = res.exploded
      let isVictory = false

      if (isGameOver) {
        // Revelar todas las minas
        newBoard = newBoard.map(r =>
          r.map(c => (c.isMine ? { ...c, isRevealed: true } : c))
        )
      } else {
        // Comprobar victoria
        const allSafeRevealed = newBoard.every(r =>
          r.every(c => c.isMine || c.isRevealed)
        )
        if (allSafeRevealed) {
          isVictory = true
          newBoard = newBoard.map(r =>
            r.map(c => (c.isMine ? { ...c, isFlagged: true } : c))
          )
        }
      }

      return {
        ...state,
        board: newBoard,
        isGameOver,
        isVictory,
        moves: state.moves + 1,
        flagsLeft: isVictory ? 0 : state.mineCount - countFlags(newBoard),
      }
    }

    case 'SET_DIFFICULTY': {
      return loadSavedProgress(action.difficulty) ?? createNewGameState(action.difficulty)
    }

    case 'RESET_GAME': {
      return createNewGameState(state.difficulty)
    }

    case 'NEXT_GAME': {
      return createNewGameState(state.difficulty)
    }

    case 'APPLY_HINT': {
      if (state.isVictory || state.isGameOver) return state

      // Si es el primer movimiento, simplemente revelamos una celda central para iniciar de forma segura
      if (state.isFirstMove) {
        const centerRow = Math.floor(state.gridSize.rows / 2)
        const centerCol = Math.floor(state.gridSize.cols / 2)
        return gameReducer(state, { type: 'REVEAL_CELL', row: centerRow, col: centerCol })
      }

      // Paso 0: Verificar si hay alguna bandera colocada erróneamente sobre una celda segura
      for (let r = 0; r < state.gridSize.rows; r++) {
        for (let c = 0; c < state.gridSize.cols; c++) {
          const cell = state.board[r][c]
          if (cell.isFlagged && !cell.isMine) {
            return gameReducer(state, { type: 'TOGGLE_FLAG', row: r, col: c })
          }
        }
      }

      // Buscar una celda segura que podamos revelar o una mina que podamos marcar
      let hintRow = -1
      let hintCol = -1
      let isHintFlag = false

      // Recorrer celdas reveladas numéricas
      for (let r = 0; r < state.gridSize.rows; r++) {
        for (let c = 0; c < state.gridSize.cols; c++) {
          const cell = state.board[r][c]
          if (!cell.isRevealed || cell.isMine || cell.neighborMines === 0) continue

          // Contar vecinos tapados y marcados
          const unrevealedNeighbors: Cell[] = []
          let flagCount = 0

          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const nr = r + dr
              const nc = c + dc
              if (nr >= 0 && nr < state.gridSize.rows && nc >= 0 && nc < state.gridSize.cols) {
                const neighbor = state.board[nr][nc]
                if (neighbor.isFlagged) {
                  flagCount++
                } else if (!neighbor.isRevealed) {
                  unrevealedNeighbors.push(neighbor)
                }
              }
            }
          }

          // Caso 1: Todas las celdas tapadas restantes son minas (las banderas + tapadas === número)
          if (flagCount + unrevealedNeighbors.length === cell.neighborMines && unrevealedNeighbors.length > 0) {
            const mineNeighbor = unrevealedNeighbors.find(n => n.isMine)
            if (mineNeighbor) {
              hintRow = mineNeighbor.row
              hintCol = mineNeighbor.col
              isHintFlag = true // Pista dice: "Aquí va una bandera"
              break
            }
          }

          // Caso 2: Ya se encontraron todas las minas (banderas === número), por lo que las restantes son seguras
          if (flagCount === cell.neighborMines && unrevealedNeighbors.length > 0) {
            const safeNeighbor = unrevealedNeighbors.find(n => !n.isMine)
            if (safeNeighbor) {
              hintRow = safeNeighbor.row
              hintCol = safeNeighbor.col
              isHintFlag = false // Pista dice: "Aquí es seguro revelar"
              break
            }
          }
        }
        if (hintRow !== -1) break
      }

      // Si la IA no encontró pistas lógicas directas elementales, revelamos una celda segura aleatoria
      if (hintRow === -1) {
        const safeCells: { r: number; c: number }[] = []
        for (let r = 0; r < state.gridSize.rows; r++) {
          for (let c = 0; c < state.gridSize.cols; c++) {
            const cell = state.board[r][c]
            if (!cell.isRevealed && !cell.isMine && !cell.isFlagged) {
              safeCells.push({ r, c })
            }
          }
        }

        if (safeCells.length > 0) {
          const rand = safeCells[Math.floor(Math.random() * safeCells.length)]
          hintRow = rand.r
          hintCol = rand.c
          isHintFlag = false
        }
      }

      // Si no encontramos nada que sugerir
      if (hintRow === -1) return state

      // Aplicar la sugerencia (nunca revelar una mina)
      if (isHintFlag) {
        return gameReducer(state, { type: 'TOGGLE_FLAG', row: hintRow, col: hintCol })
      } else {
        if (state.board[hintRow][hintCol].isMine) return state
        return gameReducer(state, { type: 'REVEAL_CELL', row: hintRow, col: hintCol })
      }
    }

    case 'TICK': {
      if (state.isFirstMove || state.isVictory || state.isGameOver) return state
      return {
        ...state,
        time: state.time + 1,
      }
    }

    default:
      return state
  }
}

// Auxiliar para contar banderas en el tablero
function countFlags(board: Cell[][]): number {
  let count = 0
  for (const row of board) {
    for (const cell of row) {
      if (cell.isFlagged) count++
    }
  }
  return count
}

function initMinesweeperState(initialDifficulty: Difficulty): GameState {
  return loadSavedProgress(initialDifficulty) ?? createNewGameState(initialDifficulty)
}

export function useMinesweeper(initialDifficulty: Difficulty = 'easy') {
  const [state, dispatch] = useReducer(gameReducer, initialDifficulty, initMinesweeperState)

  // Nixie Timer Tick Effect
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null
    const shouldTick = !state.isFirstMove && !state.isVictory && !state.isGameOver
    if (shouldTick) {
      interval = setInterval(() => {
        dispatch({ type: 'TICK' })
      }, 1000)
    }
    return () => {
      if (interval) clearInterval(interval)
    }
  }, [state.isFirstMove, state.isVictory, state.isGameOver])

  const saveProgress = () => {
    localStorage.setItem(`gameverse_minesweeper_save_${state.difficulty}`, JSON.stringify(state))
  }

  const clearProgress = () => {
    localStorage.removeItem(`gameverse_minesweeper_save_${state.difficulty}`)
  }

  return {
    state,
    revealCell: (row: number, col: number) => {
      if (!state.isVictory && !state.isGameOver) {
        const cell = state.board[row][col]
        if (!cell.isFlagged && !cell.isRevealed) {
          if (!state.isFirstMove && cell.isMine) {
            playBlock()
          } else {
            playTick()
          }
        }
      }
      dispatch({ type: 'REVEAL_CELL', row, col })
    },
    toggleFlag: (row: number, col: number) => {
      if (!state.isVictory && !state.isGameOver && !state.isFirstMove) {
        const cell = state.board[row][col]
        if (!cell.isRevealed) {
          playTick()
        }
      }
      dispatch({ type: 'TOGGLE_FLAG', row, col })
    },
    chordClick: (row: number, col: number) => {
      if (!state.isVictory && !state.isGameOver && !state.isFirstMove) {
        const res = executeChord(state.board, row, col)
        if (res.cellsRevealed > 0) {
          if (res.exploded) {
            playBlock()
          } else {
            playTick()
          }
        }
      }
      dispatch({ type: 'CHORD_CLICK', row, col })
    },
    setDifficulty: (difficulty: Difficulty) => {
      // Auto-guardar progreso de partida inconclusa
      if (state.moves > 0 && !state.isVictory && !state.isGameOver) {
        saveProgress()
      } else if (state.isVictory || state.isGameOver) {
        clearProgress()
      }
      dispatch({ type: 'SET_DIFFICULTY', difficulty })
    },
    resetGame: () => {
      clearProgress()
      dispatch({ type: 'RESET_GAME' })
    },
    nextGame: () => {
      clearProgress()
      dispatch({ type: 'NEXT_GAME' })
    },
    applyHint: () => {
      if (!state.isVictory && !state.isGameOver) {
        playTick()
      }
      dispatch({ type: 'APPLY_HINT' })
    },
    saveProgress,
    clearProgress,
  }
}
