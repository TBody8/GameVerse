import { type Difficulty } from '@/types/game'

export interface Cell {
  row: number
  col: number
  isMine: boolean
  isRevealed: boolean
  isFlagged: boolean
  neighborMines: number // Cantidad de minas en el vecindario de 8 celdas
}

export interface GridSize {
  rows: number
  cols: number
}

export interface GameState {
  difficulty: Difficulty
  gridSize: GridSize
  mineCount: number
  board: Cell[][]
  isFirstMove: boolean
  isVictory: boolean
  isGameOver: boolean
  time: number
  moves: number
  flagsLeft: number
}
