import { type Difficulty } from '@/types/game'

export interface Cell {
  row: number
  col: number
  value: number | null
  isFixed: boolean
  notes: number[] // Almacenado como array para facilitar la serialización JSON del localStorage
}

export interface Puzzle {
  id: string
  initialBoard: (number | null)[][]
  solution: number[][]
}

export interface GameState {
  difficulty: Difficulty
  puzzle: Puzzle
  board: Cell[][]
  selectedCell: { row: number; col: number } | null
  isPencilMode: boolean
  time: number
  moves: number
  isVictory: boolean
  isGameOver: boolean
  lives: number
  history: {
    board: Cell[][]
  }[]
  historyIndex: number
}
