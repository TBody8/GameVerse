import { useReducer, useEffect } from 'react'
import { type Difficulty } from '@/types/game'
import { type Cell, type Puzzle, type GameState } from '../logic/types'
import { generatePuzzle } from '../logic/generator'
import { validateSudoku, type ValidationResult } from '../logic/validator'
import { playTick, playBlock } from '@/utils/audio'

type GameAction =
  | { type: 'SELECT_CELL'; row: number; col: number }
  | { type: 'SET_CELL_VALUE'; value: number | null }
  | { type: 'TOGGLE_PENCIL_MODE' }
  | { type: 'SET_DIFFICULTY'; difficulty: Difficulty }
  | { type: 'NEXT_PUZZLE' }
  | { type: 'RESET_PUZZLE' }
  | { type: 'APPLY_HINT' }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'LOAD_STATE'; state: GameState }
  | { type: 'TICK' }

interface ExtendedGameState extends GameState {
  isRunning: boolean
  validation: ValidationResult
}

// Inicializa las casillas de un tablero de Sudoku
function createSudokuBoard(puzzle: Puzzle): Cell[][] {
  const board: Cell[][] = []
  for (let r = 0; r < 9; r++) {
    const rowCells: Cell[] = []
    for (let c = 0; c < 9; c++) {
      const val = puzzle.initialBoard[r][c]
      rowCells.push({
        row: r,
        col: c,
        value: val,
        isFixed: val !== null,
        notes: [],
      })
    }
    board.push(rowCells)
  }
  return board
}

function createNewPuzzleState(difficulty: Difficulty): ExtendedGameState {
  const puzzle = generatePuzzle(difficulty)
  const board = createSudokuBoard(puzzle)
  const validation = validateSudoku(board)

  return {
    difficulty,
    puzzle,
    board,
    selectedCell: null,
    isPencilMode: false,
    time: 0,
    moves: 0,
    isVictory: false,
    isGameOver: false,
    lives: 3,
    history: [{ board: board.map(row => row.map(cell => ({ ...cell, notes: [...cell.notes] }))) }],
    historyIndex: 0,
    isRunning: true,
    validation,
  }
}

function gameReducer(state: ExtendedGameState, action: GameAction): ExtendedGameState {
  switch (action.type) {
    case 'LOAD_STATE':
      return {
        ...action.state,
        lives: action.state.lives !== undefined ? action.state.lives : 3,
        isGameOver: action.state.isGameOver || false,
        isRunning: !action.state.isVictory && !action.state.isGameOver,
        validation: validateSudoku(action.state.board),
      } as ExtendedGameState

    case 'SELECT_CELL': {
      if (state.isVictory || state.isGameOver) return state
      return {
        ...state,
        selectedCell: { row: action.row, col: action.col },
      }
    }

    case 'TOGGLE_PENCIL_MODE': {
      return {
        ...state,
        isPencilMode: !state.isPencilMode,
      }
    }

    case 'SET_CELL_VALUE': {
      if (state.isVictory || state.isGameOver || !state.selectedCell) return state

      const { row, col } = state.selectedCell
      const targetCell = state.board[row][col]
      if (targetCell.isFixed) return state // Bloqueado, no se puede editar pista

      const val = action.value
      if (state.isPencilMode && targetCell.value !== null) {
        // No mutar notas ocultas ni incrementar movimientos si la celda ya tiene un número sólido
        return state
      }
      if (val === null && targetCell.value === null && targetCell.notes.length === 0) {
        return state
      }

      const newBoard = state.board.map(r => r.map(c => ({ ...c, notes: [...c.notes] })))
      const cell = newBoard[row][col]

      let newLives = state.lives
      let isGameOver = false

      if (state.isPencilMode) {
        if (val === null) {
          // Goma en modo lápiz: limpia todas las notas
          cell.notes = []
        } else {
          // Alternar nota en la celda
          if (cell.notes.includes(val)) {
            cell.notes = cell.notes.filter(n => n !== val)
          } else {
            cell.notes.push(val)
            cell.notes.sort()
          }
        }
      } else {
        // Modo Normal
        if (val === null) {
          // Permitir borrar cualquier celda no fija (tanto valor sólido como notas)
          cell.value = null
          cell.notes = []
        } else {
          if (cell.value === val) return state // Sin cambios

          cell.value = val
          cell.notes = [] // Limpiar notas si se introduce valor sólido
          
          // Validar contra la solución única del puzzle
          const correctValue = state.puzzle.solution[row][col]
          if (val !== correctValue) {
            newLives = Math.max(0, state.lives - 1)
            if (newLives === 0) {
              isGameOver = true
            }
          } else {
            // AUTOCLEAN ACTIVO: solo cuando el dígito colocado es correcto
            const boxStartRow = Math.floor(row / 3) * 3
            const boxStartCol = Math.floor(col / 3) * 3

            for (let r = 0; r < 9; r++) {
              for (let c = 0; c < 9; c++) {
                // Misma fila, misma columna o misma región 3x3
                const isRowMatch = r === row
                const isColMatch = c === col
                const isBoxMatch =
                  r >= boxStartRow && r < boxStartRow + 3 &&
                  c >= boxStartCol && c < boxStartCol + 3

                if (isRowMatch || isColMatch || isBoxMatch) {
                  if (!(r === row && c === col)) {
                    newBoard[r][c].notes = newBoard[r][c].notes.filter(n => n !== val)
                  }
                }
              }
            }
          }
        }
      }

      // Validar conflictos
      const validation = validateSudoku(newBoard)
      const isVictory = !isGameOver && validation.isVictory

      // Historial
      const nextHistory = state.history.slice(0, state.historyIndex + 1)
      nextHistory.push({
        board: newBoard.map(r => r.map(c => ({ ...c, notes: [...c.notes] }))),
      })

      return {
        ...state,
        board: newBoard,
        moves: state.moves + 1,
        isVictory,
        isGameOver,
        lives: newLives,
        isRunning: !isVictory && !isGameOver,
        history: nextHistory,
        historyIndex: nextHistory.length - 1,
        validation,
      }
    }

    case 'UNDO': {
      if (state.isVictory || state.isGameOver || state.historyIndex === 0) return state
      const nextIndex = state.historyIndex - 1
      const hist = state.history[nextIndex]
      const newBoard = hist.board.map(r => r.map(c => ({ ...c, notes: [...c.notes] })))
      const validation = validateSudoku(newBoard)

      return {
        ...state,
        board: newBoard,
        historyIndex: nextIndex,
        validation,
        isVictory: validation.isVictory,
        isRunning: !validation.isVictory,
      }
    }

    case 'REDO': {
      if (state.isVictory || state.isGameOver || state.historyIndex === state.history.length - 1) return state
      const nextIndex = state.historyIndex + 1
      const hist = state.history[nextIndex]
      const newBoard = hist.board.map(r => r.map(c => ({ ...c, notes: [...c.notes] })))
      const validation = validateSudoku(newBoard)

      return {
        ...state,
        board: newBoard,
        historyIndex: nextIndex,
        validation,
        isVictory: validation.isVictory,
        isRunning: !validation.isVictory,
      }
    }

    case 'SET_DIFFICULTY': {
      try {
        const saved = localStorage.getItem(`gameverse_sudoku_save_${action.difficulty}`)
        if (saved) {
          const parsed = JSON.parse(saved) as GameState
          if (parsed && parsed.puzzle && parsed.board) {
            // Re-hidratar sets de notas guardados como arrays
            const board: Cell[][] = parsed.board.map((row) =>
              row.map((cell) => ({
                ...cell,
                notes: cell.notes || [],
              }))
            )
            return {
              ...parsed,
              board,
              lives: parsed.lives !== undefined ? parsed.lives : 3,
              isGameOver: parsed.isGameOver || false,
              isRunning: !parsed.isVictory && !parsed.isGameOver,
              validation: validateSudoku(board),
            }
          }
        }
      } catch {
        // Ignorar save corrupto
      }
      return createNewPuzzleState(action.difficulty)
    }

    case 'NEXT_PUZZLE': {
      return createNewPuzzleState(state.difficulty)
    }

    case 'RESET_PUZZLE': {
      const board = createSudokuBoard(state.puzzle)
      const validation = validateSudoku(board)
      return {
        ...state,
        board,
        time: 0,
        moves: 0,
        isVictory: false,
        isGameOver: false,
        lives: 3,
        history: [{ board: board.map(r => r.map(c => ({ ...c, notes: [...c.notes] }))) }],
        historyIndex: 0,
        isRunning: true,
        validation,
      }
    }

    case 'APPLY_HINT': {
      if (state.isVictory || state.isGameOver) return state

      let targetRow = -1
      let targetCol = -1

      // Si hay una celda seleccionada que NO es fija y que no tiene ya el valor correcto, la usamos
      if (state.selectedCell) {
        const { row, col } = state.selectedCell
        const cell = state.board[row][col]
        if (!cell.isFixed && cell.value !== state.puzzle.solution[row][col]) {
          targetRow = row
          targetCol = col
        }
      }

      // Si no hay celda elegible seleccionada, buscamos la primera celda vacía o con valor incorrecto
      if (targetRow === -1) {
        for (let r = 0; r < 9; r++) {
          for (let c = 0; c < 9; c++) {
            const cell = state.board[r][c]
            if (!cell.isFixed && cell.value !== state.puzzle.solution[r][c]) {
              targetRow = r
              targetCol = c
              break
            }
          }
          if (targetRow !== -1) break
        }
      }

      // Si no encontramos ninguna celda para dar pista, retornamos
      if (targetRow === -1) return state

      const correctValue = state.puzzle.solution[targetRow][targetCol]
      const newBoard = state.board.map(r => r.map(c => ({ ...c, notes: [...c.notes] })))
      const cell = newBoard[targetRow][targetCol]

      cell.value = correctValue
      cell.notes = [] // Limpiar notas

      // Autoclean de Notas del Hint
      const boxStartRow = Math.floor(targetRow / 3) * 3
      const boxStartCol = Math.floor(targetCol / 3) * 3

      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const isRowMatch = r === targetRow
          const isColMatch = c === targetCol
          const isBoxMatch =
            r >= boxStartRow && r < boxStartRow + 3 &&
            c >= boxStartCol && c < boxStartCol + 3

          if (isRowMatch || isColMatch || isBoxMatch) {
            if (!(r === targetRow && c === targetCol)) {
              newBoard[r][c].notes = newBoard[r][c].notes.filter(n => n !== correctValue)
            }
          }
        }
      }

      const validation = validateSudoku(newBoard)
      
      const nextHistory = state.history.slice(0, state.historyIndex + 1)
      nextHistory.push({
        board: newBoard.map(r => r.map(c => ({ ...c, notes: [...c.notes] }))),
      })

      return {
        ...state,
        board: newBoard,
        moves: state.moves + 1,
        selectedCell: { row: targetRow, col: targetCol }, // Enfocar la celda de la pista
        isVictory: validation.isVictory,
        isRunning: !validation.isVictory,
        history: nextHistory,
        historyIndex: nextHistory.length - 1,
        validation,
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

function initSudokuState(initialDifficulty: Difficulty): ExtendedGameState {
  try {
    const saved = localStorage.getItem(`gameverse_sudoku_save_${initialDifficulty}`)
    if (saved) {
      const parsed = JSON.parse(saved) as GameState
      if (parsed && parsed.puzzle && parsed.board) {
        const board: Cell[][] = parsed.board.map((row) =>
          row.map((cell) => ({
            ...cell,
            notes: cell.notes || [],
          }))
        )
        return {
          ...parsed,
          board,
          lives: parsed.lives !== undefined ? parsed.lives : 3,
          isGameOver: parsed.isGameOver || false,
          isRunning: !parsed.isVictory && !parsed.isGameOver,
          validation: validateSudoku(board),
        }
      }
    }
  } catch {
    // Ignorar save corrupto
  }
  return createNewPuzzleState(initialDifficulty)
}

export function useSudoku(initialDifficulty: Difficulty = 'easy') {
  const [state, dispatch] = useReducer(gameReducer, initialDifficulty, initSudokuState)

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

  const saveProgress = () => {
    localStorage.setItem(`gameverse_sudoku_save_${state.difficulty}`, JSON.stringify({
      difficulty: state.difficulty,
      puzzle: state.puzzle,
      board: state.board,
      selectedCell: state.selectedCell,
      isPencilMode: state.isPencilMode,
      time: state.time,
      moves: state.moves,
      isVictory: state.isVictory,
      isGameOver: state.isGameOver,
      lives: state.lives,
      history: state.history,
      historyIndex: state.historyIndex,
    }))
  }

  const clearProgress = () => {
    localStorage.removeItem(`gameverse_sudoku_save_${state.difficulty}`)
  }

  return {
    state,
    selectCell: (row: number, col: number) => {
      if (!state.isVictory && !state.isGameOver) {
        playTick()
      }
      dispatch({ type: 'SELECT_CELL', row, col })
    },
    setCellValue: (value: number | null) => {
      if (!state.isVictory && !state.isGameOver && state.selectedCell) {
        const { row, col } = state.selectedCell
        const cell = state.board[row][col]
        if (!cell.isFixed) {
          if (state.isPencilMode) {
            if (cell.value === null && (value !== null || cell.notes.length > 0)) {
              playTick()
            }
          } else if (value === null) {
            if (cell.value !== null || cell.notes.length > 0) {
              playTick()
            }
          } else if (cell.value !== value) {
            if (value !== state.puzzle.solution[row][col]) {
              playBlock()
            } else {
              playTick()
            }
          }
        }
      }
      dispatch({ type: 'SET_CELL_VALUE', value })
    },
    togglePencilMode: () => {
      playTick()
      dispatch({ type: 'TOGGLE_PENCIL_MODE' })
    },
    undo: () => dispatch({ type: 'UNDO' }),
    redo: () => dispatch({ type: 'REDO' }),
    setDifficulty: (difficulty: Difficulty) => {
      if (state.moves > 0 && !state.isVictory && !state.isGameOver) {
        saveProgress()
      } else if (state.isVictory || state.isGameOver) {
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
