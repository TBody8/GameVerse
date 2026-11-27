import { useReducer, useEffect, useCallback } from 'react'
import { type CellState, type Puzzle, type Difficulty, type Position } from '../logic/types'
import { generatePuzzle } from '../logic/generator'
import { validatePuzzle, type ValidationResult } from '../logic/validator'

interface GameState {
  difficulty: Difficulty
  puzzleIndex: number
  puzzle: Puzzle
  grid: CellState[][]
  validation: ValidationResult
  isVictory: boolean
  time: number
  isRunning: boolean
  hintedCell: Position | null
  moves: number
}

type GameAction =
  | { type: 'TOGGLE_CELL'; row: number; col: number }
  | { type: 'SET_DIFFICULTY'; difficulty: Difficulty }
  | { type: 'NEXT_PUZZLE' }
  | { type: 'RESET_PUZZLE' }
  | { type: 'APPLY_HINT' }
  | { type: 'CLEAR_HINT' }
  | { type: 'LOAD_STATE'; state: GameState }
  | { type: 'TICK' }

function createNewPuzzleState(difficulty: Difficulty): GameState {
  const puzzle = generatePuzzle(difficulty)
  const grid = Array.from({ length: puzzle.gridSize }, () => Array<CellState>(puzzle.gridSize).fill('empty'))

  // Aplicar celdas iniciales reveladas
  for (const revealed of puzzle.initialRevealed) {
    grid[revealed.row][revealed.col] = revealed.state
  }

  const validation = validatePuzzle(grid, puzzle)

  return {
    difficulty,
    puzzleIndex: 0,
    puzzle,
    grid,
    validation,
    isVictory: false,
    time: 0,
    isRunning: true,
    hintedCell: null,
    moves: 0,
  }
}

function loadSavedState(difficulty: Difficulty): GameState | null {
  try {
    const saved = localStorage.getItem(`gameverse_battleships_save_${difficulty}`)
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<GameState>
      if (parsed && parsed.puzzle && parsed.grid && parsed.validation && parsed.validation.invalidCells) {
        return parsed as GameState
      }
    }
  } catch {
    // Ignore corrupt save
  }
  return null
}

function initGameState(initialDifficulty: Difficulty): GameState {
  return loadSavedState(initialDifficulty) ?? createNewPuzzleState(initialDifficulty)
}

function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'LOAD_STATE':
      return action.state

    case 'TOGGLE_CELL': {
      if (state.isVictory) return state

      const { row, col } = action
      // Las celdas iniciales reveladas no se pueden cambiar
      const isFixed = state.puzzle.initialRevealed.some(p => p.row === row && p.col === col)
      if (isFixed) return state

      const newGrid = state.grid.map((r, ri) =>
        r.map((c, ci) => {
          if (ri === row && ci === col) {
            if (c === 'empty') return 'water'
            if (c === 'water') return 'ship'
            return 'empty'
          }
          return c
        })
      )

      const validation = validatePuzzle(newGrid, state.puzzle)
      const isVictory = validation.isValid

      return {
        ...state,
        grid: newGrid,
        validation,
        isVictory,
        isRunning: !isVictory,
        hintedCell: null,
        moves: state.moves + 1,
      }
    }

    case 'APPLY_HINT': {
      if (state.isVictory) return state

      const newGrid = state.grid.map(row => [...row])
      const solution = state.puzzle.solution
      let changed = false
      let targetCell: Position | null = null

      const isFixedCell = (r: number, c: number) =>
        state.puzzle.initialRevealed.some(p => p.row === r && p.col === c)

      // 1a. Priorizar celdas que violan reglas (toques diagonales, forma en L, barcos sobrantes)
      for (const inv of state.validation.invalidCells) {
        if (!isFixedCell(inv.row, inv.col) && newGrid[inv.row][inv.col] !== solution[inv.row][inv.col]) {
          newGrid[inv.row][inv.col] = solution[inv.row][inv.col]
          changed = true
          targetCell = { row: inv.row, col: inv.col }
          break
        }
      }

      // 1b. Priorizar barcos en filas o columnas con conteo excedido
      if (!changed) {
        for (let r = 0; r < state.puzzle.gridSize && !changed; r++) {
          for (let c = 0; c < state.puzzle.gridSize && !changed; c++) {
            const lineExceeded =
              state.validation.rowStatus[r] === 'exceeded' || state.validation.colStatus[c] === 'exceeded'
            if (
              lineExceeded &&
              !isFixedCell(r, c) &&
              newGrid[r][c] === 'ship' &&
              newGrid[r][c] !== solution[r][c]
            ) {
              newGrid[r][c] = solution[r][c]
              changed = true
              targetCell = { row: r, col: c }
            }
          }
        }
      }

      // 1c. Corregir cualquier otra celda rellena que difiera de la solución
      if (!changed) {
        for (let r = 0; r < state.puzzle.gridSize && !changed; r++) {
          for (let c = 0; c < state.puzzle.gridSize && !changed; c++) {
            if (!isFixedCell(r, c) && newGrid[r][c] !== 'empty' && newGrid[r][c] !== solution[r][c]) {
              newGrid[r][c] = solution[r][c]
              changed = true
              targetCell = { row: r, col: c }
            }
          }
        }
      }

      // 2. Si no había errores, revelar una celda vacía
      if (!changed) {
        const emptyCells: Position[] = []
        for (let r = 0; r < state.puzzle.gridSize; r++) {
          for (let c = 0; c < state.puzzle.gridSize; c++) {
            if (newGrid[r][c] === 'empty') {
              emptyCells.push({ row: r, col: c })
            }
          }
        }

        if (emptyCells.length > 0) {
          const emptyShips = emptyCells.filter(pos => solution[pos.row][pos.col] === 'ship')
          const pos =
            emptyShips.length > 0
              ? emptyShips[Math.floor(Math.random() * emptyShips.length)]
              : emptyCells[Math.floor(Math.random() * emptyCells.length)]

          newGrid[pos.row][pos.col] = solution[pos.row][pos.col]
          changed = true
          targetCell = pos
        }
      }

      if (changed) {
        const validation = validatePuzzle(newGrid, state.puzzle)
        return {
          ...state,
          grid: newGrid,
          validation,
          isVictory: validation.isValid,
          isRunning: !validation.isValid,
          hintedCell: targetCell,
          moves: state.moves + 1,
        }
      }

      return state
    }

    case 'CLEAR_HINT': {
      return {
        ...state,
        hintedCell: null,
      }
    }

    case 'SET_DIFFICULTY': {
      return loadSavedState(action.difficulty) ?? createNewPuzzleState(action.difficulty)
    }

    case 'NEXT_PUZZLE': {
      return createNewPuzzleState(state.difficulty)
    }

    case 'RESET_PUZZLE': {
      const grid = Array.from({ length: state.puzzle.gridSize }, () => Array<CellState>(state.puzzle.gridSize).fill('empty'))
      for (const revealed of state.puzzle.initialRevealed) {
        grid[revealed.row][revealed.col] = revealed.state
      }
      const validation = validatePuzzle(grid, state.puzzle)

      return {
        ...state,
        grid,
        validation,
        isVictory: false,
        time: 0,
        moves: 0,
        isRunning: true,
        hintedCell: null,
      }
    }

    case 'TICK': {
      if (!state.isRunning) return state
      return {
        ...state,
        time: state.time + 1,
      }
    }

    default:
      return state
  }
}

export function useBattleships(initialDifficulty: Difficulty = 'easy') {
  const [state, dispatch] = useReducer(gameReducer, initialDifficulty, initGameState)

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null
    if (state.isRunning) {
      interval = setInterval(() => {
        dispatch({ type: 'TICK' })
      }, 1000)
    }
    return () => {
      if (interval) clearInterval(interval)
    }
  }, [state.isRunning])

  const saveProgress = useCallback(() => {
    try {
      localStorage.setItem(`gameverse_battleships_save_${state.difficulty}`, JSON.stringify(state))
    } catch {
      // Ignore storage errors
    }
  }, [state])

  const clearProgress = useCallback(() => {
    try {
      localStorage.removeItem(`gameverse_battleships_save_${state.difficulty}`)
    } catch {
      // Ignore storage errors
    }
  }, [state.difficulty])

  return {
    state,
    toggleCell: (row: number, col: number) => dispatch({ type: 'TOGGLE_CELL', row, col }),
    setDifficulty: (difficulty: Difficulty) => {
      if (state.moves > 0 && !state.isVictory) {
        saveProgress()
      } else if (state.isVictory) {
        clearProgress()
      }
      dispatch({ type: 'SET_DIFFICULTY', difficulty })
    },
    nextPuzzle: () => {
      clearProgress()
      dispatch({ type: 'NEXT_PUZZLE' })
    },
    resetPuzzle: () => {
      clearProgress()
      dispatch({ type: 'RESET_PUZZLE' })
    },
    applyHint: () => dispatch({ type: 'APPLY_HINT' }),
    saveProgress,
    clearProgress,
  }
}
