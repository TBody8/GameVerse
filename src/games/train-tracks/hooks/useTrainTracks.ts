import { useReducer, useEffect, useCallback } from 'react'
import { type CellState, type Puzzle, type Difficulty, type Position } from '../logic/types'
import { generatePuzzle } from '../logic/generator'
import { validatePuzzle, type ValidationResult } from '../logic/validator'

interface GameState {
  difficulty: Difficulty
  puzzleIndex: number
  puzzle: Puzzle
  grid: CellState[][]
  connections: Record<string, string[]>
  history: string[]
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

const ORTHO_DIRS: readonly [number, number][] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
]

function createInitialGrid(size: number, start: Position, end: Position): CellState[][] {
  const grid = Array.from({ length: size }, () => Array<CellState>(size).fill('empty'))
  // Pistas iniciales fijas: estaciones A y B
  grid[start.row][start.col] = 'track'
  grid[end.row][end.col] = 'track'
  return grid
}

function getGridSize(difficulty: Difficulty): number {
  switch (difficulty) {
    case 'easy': return 4
    case 'medium': return 6
    case 'hard': return 8
    case 'expert': return 10
    default: return 6
  }
}

function getMinLength(size: number): number {
  return Math.floor(size * size * 0.4)
}

function cloneConnections(connections: Record<string, string[]>): Record<string, string[]> {
  const copy: Record<string, string[]> = {}
  for (const [k, v] of Object.entries(connections)) {
    copy[k] = [...v]
  }
  return copy
}

function getMaxConns(row: number, col: number, puzzle: Puzzle): number {
  const isStart = row === puzzle.start.row && col === puzzle.start.col
  const isEnd = row === puzzle.end.row && col === puzzle.end.col
  return isStart || isEnd ? 1 : 2
}

function connectTrackCell(
  row: number,
  col: number,
  grid: CellState[][],
  connections: Record<string, string[]>,
  history: string[],
  puzzle: Puzzle,
  preferredNeighbors: string[] = []
): void {
  const key = `${row},${col}`
  const size = puzzle.gridSize
  if (!connections[key]) connections[key] = []

  const maxConns = getMaxConns(row, col, puzzle)
  const validNeighbors: string[] = []

  for (const [dr, dc] of ORTHO_DIRS) {
    const nr = row + dr
    const nc = col + dc
    if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
      if (grid[nr][nc] === 'track') {
        const nKey = `${nr},${nc}`
        if (connections[key].includes(nKey)) continue
        const nMax = getMaxConns(nr, nc, puzzle)
        if ((connections[nKey]?.length || 0) < nMax) {
          validNeighbors.push(nKey)
        }
      }
    }
  }

  validNeighbors.sort((a, b) => {
    const aPref = preferredNeighbors.includes(a) ? 1 : 0
    const bPref = preferredNeighbors.includes(b) ? 1 : 0
    if (aPref !== bPref) return bPref - aPref
    return history.indexOf(b) - history.indexOf(a)
  })

  const needed = Math.max(0, maxConns - connections[key].length)
  const toConnect = validNeighbors.slice(0, needed)
  for (const nKey of toConnect) {
    connections[key].push(nKey)
    connections[nKey] = [...(connections[nKey] || []), key]
  }
}

function disconnectCellAndHeal(
  row: number,
  col: number,
  grid: CellState[][],
  connections: Record<string, string[]>,
  history: string[],
  puzzle: Puzzle
): void {
  const key = `${row},${col}`
  const size = puzzle.gridSize
  const conns = connections[key] || []

  for (const nKey of conns) {
    if (connections[nKey]) {
      connections[nKey] = connections[nKey].filter(k => k !== key)
    }
  }
  delete connections[key]

  const hIdx = history.indexOf(key)
  if (hIdx >= 0) history.splice(hIdx, 1)

  // Auto-Heal neighbors
  for (const nKey of conns) {
    const [nrStr, ncStr] = nKey.split(',')
    const nr = parseInt(nrStr, 10)
    const nc = parseInt(ncStr, 10)
    const nMax = getMaxConns(nr, nc, puzzle)
    const needed = nMax - (connections[nKey]?.length || 0)

    if (needed > 0) {
      const healCands: string[] = []
      for (const [dr, dc] of ORTHO_DIRS) {
        const nnr = nr + dr
        const nnc = nc + dc
        if (nnr >= 0 && nnr < size && nnc >= 0 && nnc < size) {
          const nnKey = `${nnr},${nnc}`
          if (nnKey !== key && !(connections[nKey] || []).includes(nnKey) && grid[nnr][nnc] === 'track') {
            const nnMax = getMaxConns(nnr, nnc, puzzle)
            if ((connections[nnKey]?.length || 0) < nnMax) {
              healCands.push(nnKey)
            }
          }
        }
      }
      healCands.sort((a, b) => history.indexOf(b) - history.indexOf(a))
      const toHeal = healCands.slice(0, needed)
      for (const hKey of toHeal) {
        connections[nKey] = [...(connections[nKey] || []), hKey]
        connections[hKey] = [...(connections[hKey] || []), nKey]
      }
    }
  }
}

function createNewPuzzleState(difficulty: Difficulty): GameState {
  const size = getGridSize(difficulty)
  const puzzle = generatePuzzle(size, getMinLength(size))
  const grid = createInitialGrid(puzzle.gridSize, puzzle.start, puzzle.end)

  const startKey = `${puzzle.start.row},${puzzle.start.col}`
  const endKey = `${puzzle.end.row},${puzzle.end.col}`

  const connections: Record<string, string[]> = {
    [startKey]: [],
    [endKey]: [],
  }
  const history = [startKey, endKey]

  const validation = validatePuzzle(grid, puzzle, connections)

  return {
    difficulty,
    puzzleIndex: 0,
    puzzle,
    grid,
    connections,
    history,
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
    const saved = localStorage.getItem(`gameverse_traintracks_save_${difficulty}`)
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<GameState>
      if (parsed && parsed.puzzle && parsed.grid && parsed.connections && parsed.history) {
        return parsed as GameState
      }
    }
  } catch {
    // Corrupt or missing save — start fresh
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
      // Las celdas start y end son fijas
      const isStart = row === state.puzzle.start.row && col === state.puzzle.start.col
      const isEnd = row === state.puzzle.end.row && col === state.puzzle.end.col
      if (isStart || isEnd) return state

      const newGrid = state.grid.map(r => [...r])
      const newConnections = cloneConnections(state.connections)
      const newHistory = [...state.history]
      const key = `${row},${col}`

      const currentState = state.grid[row][col]

      if (currentState === 'empty') {
        // empty -> track
        newGrid[row][col] = 'track'
        newHistory.push(key)
        connectTrackCell(row, col, newGrid, newConnections, newHistory, state.puzzle)
      } else if (currentState === 'track' || currentState === 'overpass') {
        // track -> blocked
        newGrid[row][col] = 'blocked'
        disconnectCellAndHeal(row, col, newGrid, newConnections, newHistory, state.puzzle)
      } else {
        // blocked -> empty
        newGrid[row][col] = 'empty'
      }

      const validation = validatePuzzle(newGrid, state.puzzle, newConnections)
      const isVictory = validation.isValid

      return {
        ...state,
        grid: newGrid,
        connections: newConnections,
        history: newHistory,
        validation,
        isVictory,
        isRunning: !isVictory,
        hintedCell: null,
        moves: state.moves + 1,
      }
    }

    case 'CLEAR_HINT': {
      return {
        ...state,
        hintedCell: null,
      }
    }

    case 'APPLY_HINT': {
      if (state.isVictory) return state

      const newGrid = state.grid.map(row => [...row])
      const newConnections = cloneConnections(state.connections)
      const newHistory = [...state.history]
      const solution = state.puzzle.solution
      let changed = false
      let targetCell: Position | null = null

      const isSolutionCell = (r: number, c: number) => solution.some(p => p.row === r && p.col === c)

      // 1. Quitar una vía sobrante que el jugador haya puesto por error
      for (let r = 0; r < state.puzzle.gridSize; r++) {
        for (let c = 0; c < state.puzzle.gridSize; c++) {
          if ((newGrid[r][c] === 'track' || newGrid[r][c] === 'overpass') && !isSolutionCell(r, c)) {
            newGrid[r][c] = 'blocked'
            disconnectCellAndHeal(r, c, newGrid, newConnections, newHistory, state.puzzle)
            changed = true
            targetCell = { row: r, col: c }
            break
          }
        }
        if (changed) break
      }

      // 2. Si no había errores, poner la siguiente vía correcta preservando las conexiones existentes
      if (!changed) {
        for (let i = 0; i < solution.length; i++) {
          const pos = solution[i]
          if (newGrid[pos.row][pos.col] !== 'track') {
            newGrid[pos.row][pos.col] = 'track'
            const key = `${pos.row},${pos.col}`
            if (!newHistory.includes(key)) newHistory.push(key)

            const preferredNeighbors: string[] = []
            if (i > 0) preferredNeighbors.push(`${solution[i - 1].row},${solution[i - 1].col}`)
            if (i < solution.length - 1) preferredNeighbors.push(`${solution[i + 1].row},${solution[i + 1].col}`)

            connectTrackCell(pos.row, pos.col, newGrid, newConnections, newHistory, state.puzzle, preferredNeighbors)
            changed = true
            targetCell = pos
            break
          }
        }
      }

      if (changed) {
        const sKey = `${state.puzzle.start.row},${state.puzzle.start.col}`
        const eKey = `${state.puzzle.end.row},${state.puzzle.end.col}`
        if (!newConnections[sKey]) newConnections[sKey] = []
        if (!newConnections[eKey]) newConnections[eKey] = []

        const validation = validatePuzzle(newGrid, state.puzzle, newConnections)
        return {
          ...state,
          grid: newGrid,
          connections: newConnections,
          history: newHistory,
          validation,
          isVictory: validation.isValid,
          isRunning: !validation.isValid,
          hintedCell: targetCell,
          moves: state.moves + 1,
        }
      }

      return state
    }

    case 'SET_DIFFICULTY': {
      return loadSavedState(action.difficulty) ?? createNewPuzzleState(action.difficulty)
    }

    case 'NEXT_PUZZLE': {
      return createNewPuzzleState(state.difficulty)
    }

    case 'RESET_PUZZLE': {
      const grid = createInitialGrid(state.puzzle.gridSize, state.puzzle.start, state.puzzle.end)
      const startKey = `${state.puzzle.start.row},${state.puzzle.start.col}`
      const endKey = `${state.puzzle.end.row},${state.puzzle.end.col}`
      const connections: Record<string, string[]> = { [startKey]: [], [endKey]: [] }
      const history = [startKey, endKey]

      const validation = validatePuzzle(grid, state.puzzle, connections)

      return {
        ...state,
        grid,
        connections,
        history,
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

export function useTrainTracks(initialDifficulty: Difficulty = 'easy') {
  const [state, dispatch] = useReducer(gameReducer, initialDifficulty, initGameState)

  // Timer Tick effect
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
      localStorage.setItem(`gameverse_traintracks_save_${state.difficulty}`, JSON.stringify(state))
    } catch {
      // Ignore storage quota errors
    }
  }, [state])

  const clearProgress = useCallback(() => {
    try {
      localStorage.removeItem(`gameverse_traintracks_save_${state.difficulty}`)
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
