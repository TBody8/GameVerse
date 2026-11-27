import { useReducer, useEffect } from 'react'
import { type Difficulty } from '@/types/game'
import { type EdgeState, type GameState } from '../logic/types'
import { generatePuzzle } from '../logic/generator'
import { validateSlitherlink, type ValidationResult } from '../logic/validator'
import { playTick, playBlock } from '@/utils/audio'

type GameAction =
  | { type: 'TOGGLE_EDGE'; edgeType: 'h' | 'v'; row: number; col: number }
  | { type: 'SET_DIFFICULTY'; difficulty: Difficulty }
  | { type: 'NEXT_PUZZLE' }
  | { type: 'RESET_PUZZLE' }
  | { type: 'APPLY_HINT' }
  | { type: 'CLEAR_HINT' }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'LOAD_STATE'; state: GameState }
  | { type: 'TICK' }

interface ExtendedGameState extends GameState {
  isRunning: boolean
  validation: ValidationResult
  hintedEdge: { type: 'h' | 'v'; row: number; col: number } | null
}

function createEmptyEdges(gridSize: number): { h: EdgeState[][]; v: EdgeState[][] } {
  const h = Array.from({ length: gridSize + 1 }, () =>
    Array(gridSize).fill('empty' as EdgeState)
  )
  const v = Array.from({ length: gridSize }, () =>
    Array(gridSize + 1).fill('empty' as EdgeState)
  )
  return { h, v }
}

function createNewPuzzleState(difficulty: Difficulty): ExtendedGameState {
  const puzzle = generatePuzzle(difficulty)
  const gridSize = puzzle.gridSize
  const { h, v } = createEmptyEdges(gridSize)
  const validation = validateSlitherlink(puzzle, h, v)

  return {
    difficulty,
    gridSize,
    puzzle,
    hEdges: h,
    vEdges: v,
    time: 0,
    moves: 0,
    isVictory: false,
    history: [{ hEdges: h.map(row => [...row]), vEdges: v.map(row => [...row]) }],
    historyIndex: 0,
    isRunning: true,
    validation,
    hintedEdge: null,
  }
}

function gameReducer(state: ExtendedGameState, action: GameAction): ExtendedGameState {
  switch (action.type) {
    case 'LOAD_STATE':
      return {
        ...action.state,
        isRunning: !action.state.isVictory,
        validation: validateSlitherlink(action.state.puzzle, action.state.hEdges, action.state.vEdges),
        hintedEdge: null,
      } as ExtendedGameState

    case 'TOGGLE_EDGE': {
      if (state.isVictory) return state

      const { edgeType, row, col } = action
      const newHEdges = state.hEdges.map(r => [...r])
      const newVEdges = state.vEdges.map(r => [...r])

      const current = edgeType === 'h' ? state.hEdges[row][col] : state.vEdges[row][col]
      const nextState: EdgeState =
        current === 'empty' ? 'line' : current === 'line' ? 'x' : 'empty'

      if (edgeType === 'h') {
        newHEdges[row][col] = nextState
      } else {
        newVEdges[row][col] = nextState
      }

      // Validar la cuadrícula actual
      const validation = validateSlitherlink(state.puzzle, newHEdges, newVEdges)
      const isVictory = validation.isVictory

      // Historial (deshacer / rehacer)
      const nextHistory = state.history.slice(0, state.historyIndex + 1)
      nextHistory.push({
        hEdges: newHEdges.map(r => [...r]),
        vEdges: newVEdges.map(r => [...r]),
      })

      return {
        ...state,
        hEdges: newHEdges,
        vEdges: newVEdges,
        moves: state.moves + 1,
        isVictory,
        isRunning: !isVictory,
        history: nextHistory,
        historyIndex: nextHistory.length - 1,
        validation,
        hintedEdge: null,
      }
    }

    case 'UNDO': {
      if (state.isVictory || state.historyIndex === 0) return state
      const nextIndex = state.historyIndex - 1
      const hist = state.history[nextIndex]
      const newHEdges = hist.hEdges.map(r => [...r])
      const newVEdges = hist.vEdges.map(r => [...r])
      const validation = validateSlitherlink(state.puzzle, newHEdges, newVEdges)

      return {
        ...state,
        hEdges: newHEdges,
        vEdges: newVEdges,
        historyIndex: nextIndex,
        validation,
        isVictory: validation.isVictory,
        isRunning: !validation.isVictory,
        hintedEdge: null,
      }
    }

    case 'REDO': {
      if (state.isVictory || state.historyIndex === state.history.length - 1) return state
      const nextIndex = state.historyIndex + 1
      const hist = state.history[nextIndex]
      const newHEdges = hist.hEdges.map(r => [...r])
      const newVEdges = hist.vEdges.map(r => [...r])
      const validation = validateSlitherlink(state.puzzle, newHEdges, newVEdges)

      return {
        ...state,
        hEdges: newHEdges,
        vEdges: newVEdges,
        historyIndex: nextIndex,
        validation,
        isVictory: validation.isVictory,
        isRunning: !validation.isVictory,
        hintedEdge: null,
      }
    }

    case 'SET_DIFFICULTY': {
      try {
        const saved = localStorage.getItem(`gameverse_slitherlink_save_${action.difficulty}`)
        if (saved) {
          const parsed = JSON.parse(saved)
          if (parsed && parsed.puzzle && parsed.hEdges && parsed.vEdges) {
            return {
              ...parsed,
              isRunning: !parsed.isVictory,
              validation: validateSlitherlink(parsed.puzzle, parsed.hEdges, parsed.vEdges),
              hintedEdge: null,
            } as ExtendedGameState
          }
        }
      } catch {
        // Ignore invalid saved state
      }
      return createNewPuzzleState(action.difficulty)
    }

    case 'NEXT_PUZZLE': {
      return createNewPuzzleState(state.difficulty)
    }

    case 'RESET_PUZZLE': {
      const { h, v } = createEmptyEdges(state.gridSize)
      const validation = validateSlitherlink(state.puzzle, h, v)
      return {
        ...state,
        hEdges: h,
        vEdges: v,
        time: 0,
        moves: 0,
        isVictory: false,
        history: [{ hEdges: h.map(row => [...row]), vEdges: v.map(row => [...row]) }],
        historyIndex: 0,
        isRunning: true,
        validation,
        hintedEdge: null,
      }
    }

    case 'APPLY_HINT': {
      if (state.isVictory) return state

      const solution = state.puzzle.solutionEdges
      const newHEdges = state.hEdges.map(r => [...r])
      const newVEdges = state.vEdges.map(r => [...r])
      
      const errantLines: { type: 'h' | 'v'; r: number; c: number }[] = []
      const trueLinesWithClues: { type: 'h' | 'v'; r: number; c: number }[] = []
      const trueLinesGeneric: { type: 'h' | 'v'; r: number; c: number }[] = []
      const trueXsWithClues: { type: 'h' | 'v'; r: number; c: number }[] = []
      const trueXsGeneric: { type: 'h' | 'v'; r: number; c: number }[] = []

      // Función para verificar si un borde colinda con alguna celda que tenga números
      const isAdjacentToClue = (type: 'h' | 'v', r: number, c: number): boolean => {
        if (type === 'h') {
          const cellAbove = r > 0 ? state.puzzle.cells[r - 1][c] : null
          const cellBelow = r < state.gridSize ? state.puzzle.cells[r][c] : null
          return (cellAbove?.clue !== null && cellAbove?.clue !== undefined) || 
                 (cellBelow?.clue !== null && cellBelow?.clue !== undefined)
        } else {
          const cellLeft = c > 0 ? state.puzzle.cells[r][c - 1] : null
          const cellRight = c < state.gridSize ? state.puzzle.cells[r][c] : null
          return (cellLeft?.clue !== null && cellLeft?.clue !== undefined) || 
                 (cellRight?.clue !== null && cellRight?.clue !== undefined)
        }
      }

      // 1. Clasificar todos los bordes Horizontales
      for (let r = 0; r <= state.gridSize; r++) {
        for (let c = 0; c < state.gridSize; c++) {
          const isSol = solution.h[r][c]
          const isPlayer = newHEdges[r][c]

          if (isPlayer === 'line' && !isSol) {
            errantLines.push({ type: 'h', r, c })
          } else if (isPlayer === 'empty') {
            const hasClue = isAdjacentToClue('h', r, c)
            if (isSol) {
              if (hasClue) trueLinesWithClues.push({ type: 'h', r, c })
              else trueLinesGeneric.push({ type: 'h', r, c })
            } else {
              if (hasClue) trueXsWithClues.push({ type: 'h', r, c })
              else trueXsGeneric.push({ type: 'h', r, c })
            }
          }
        }
      }

      // 2. Clasificar todos los bordes Verticales
      for (let r = 0; r < state.gridSize; r++) {
        for (let c = 0; c <= state.gridSize; c++) {
          const isSol = solution.v[r][c]
          const isPlayer = newVEdges[r][c]

          if (isPlayer === 'line' && !isSol) {
            errantLines.push({ type: 'v', r, c })
          } else if (isPlayer === 'empty') {
            const hasClue = isAdjacentToClue('v', r, c)
            if (isSol) {
              if (hasClue) trueLinesWithClues.push({ type: 'v', r, c })
              else trueLinesGeneric.push({ type: 'v', r, c })
            } else {
              if (hasClue) trueXsWithClues.push({ type: 'v', r, c })
              else trueXsGeneric.push({ type: 'v', r, c })
            }
          }
        }
      }

      // 3. Tomar decisión en base a la escala de prioridades
      let target: { type: 'h' | 'v'; r: number; c: number } | null = null

      if (errantLines.length > 0) {
        // Prioridad 1: Corregir líneas erróneas
        target = errantLines[Math.floor(Math.random() * errantLines.length)]
        if (target.type === 'h') newHEdges[target.r][target.c] = 'x'
        else newVEdges[target.r][target.c] = 'x'
      } else if (trueLinesWithClues.length > 0) {
        // Prioridad 2: Líneas solución pegadas a pistas
        target = trueLinesWithClues[Math.floor(Math.random() * trueLinesWithClues.length)]
        if (target.type === 'h') newHEdges[target.r][target.c] = 'line'
        else newVEdges[target.r][target.c] = 'line'
      } else if (trueLinesGeneric.length > 0) {
        // Prioridad 3: Líneas solución en zonas vacías
        target = trueLinesGeneric[Math.floor(Math.random() * trueLinesGeneric.length)]
        if (target.type === 'h') newHEdges[target.r][target.c] = 'line'
        else newVEdges[target.r][target.c] = 'line'
      } else if (trueXsWithClues.length > 0) {
        // Prioridad 4: X lógicas al lado de números
        target = trueXsWithClues[Math.floor(Math.random() * trueXsWithClues.length)]
        if (target.type === 'h') newHEdges[target.r][target.c] = 'x'
        else newVEdges[target.r][target.c] = 'x'
      } else if (trueXsGeneric.length > 0) {
        // Prioridad 5: X genéricas de descarte
        target = trueXsGeneric[Math.floor(Math.random() * trueXsGeneric.length)]
        if (target.type === 'h') newHEdges[target.r][target.c] = 'x'
        else newVEdges[target.r][target.c] = 'x'
      }

      if (target) {
        const validation = validateSlitherlink(state.puzzle, newHEdges, newVEdges)
        
        const nextHistory = state.history.slice(0, state.historyIndex + 1)
        nextHistory.push({
          hEdges: newHEdges.map(r => [...r]),
          vEdges: newVEdges.map(r => [...r]),
        })

        return {
          ...state,
          hEdges: newHEdges,
          vEdges: newVEdges,
          moves: state.moves + 1,
          isVictory: validation.isVictory,
          isRunning: !validation.isVictory,
          history: nextHistory,
          historyIndex: nextHistory.length - 1,
          validation,
          hintedEdge: { type: target.type, row: target.r, col: target.c },
        }
      }

      return state
    }

    case 'CLEAR_HINT': {
      return {
        ...state,
        hintedEdge: null,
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

function initSlitherlinkState(initialDifficulty: Difficulty): ExtendedGameState {
  try {
    const saved = localStorage.getItem(`gameverse_slitherlink_save_${initialDifficulty}`)
    if (saved) {
      const parsed = JSON.parse(saved) as GameState
      if (parsed && parsed.puzzle && parsed.hEdges && parsed.vEdges) {
        return {
          ...parsed,
          isRunning: !parsed.isVictory,
          validation: validateSlitherlink(parsed.puzzle, parsed.hEdges, parsed.vEdges),
          hintedEdge: null,
        }
      }
    }
  } catch {
    // Borrar save corrupto e iniciar limpio
  }
  return createNewPuzzleState(initialDifficulty)
}

export function useSlitherlink(initialDifficulty: Difficulty = 'easy') {
  const [state, dispatch] = useReducer(gameReducer, initialDifficulty, initSlitherlinkState)

  // Temporizador Tick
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

  // Desvanecer resalte del hint después de 1.5s
  useEffect(() => {
    if (state.hintedEdge) {
      const timer: ReturnType<typeof setTimeout> = setTimeout(() => {
        dispatch({ type: 'CLEAR_HINT' })
      }, 1500)
      return () => clearTimeout(timer)
    }
  }, [state.hintedEdge])

  const saveProgress = () => {
    localStorage.setItem(`gameverse_slitherlink_save_${state.difficulty}`, JSON.stringify({
      difficulty: state.difficulty,
      gridSize: state.gridSize,
      puzzle: state.puzzle,
      hEdges: state.hEdges,
      vEdges: state.vEdges,
      time: state.time,
      moves: state.moves,
      isVictory: state.isVictory,
      history: state.history,
      historyIndex: state.historyIndex,
    }))
  }

  const clearProgress = () => {
    localStorage.removeItem(`gameverse_slitherlink_save_${state.difficulty}`)
  }

  return {
    state,
    toggleEdge: (edgeType: 'h' | 'v', row: number, col: number) => {
      if (!state.isVictory) {
        const current = edgeType === 'h' ? state.hEdges[row][col] : state.vEdges[row][col]
        if (current === 'line') {
          playBlock()
        } else {
          playTick()
        }
      }
      dispatch({ type: 'TOGGLE_EDGE', edgeType, row, col })
    },
    undo: () => dispatch({ type: 'UNDO' }),
    redo: () => dispatch({ type: 'REDO' }),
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
