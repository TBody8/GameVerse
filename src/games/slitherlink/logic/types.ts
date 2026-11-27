import { type Difficulty } from '@/types/game'

export type EdgeState = 'empty' | 'line' | 'x'

export interface Coordinate {
  row: number
  col: number
}

export interface Cell {
  row: number
  col: number
  clue: number | null
}

export interface Puzzle {
  id: string
  gridSize: number // N para una cuadrícula N x N
  cells: Cell[][]
  // Solución guardada como booleanos en los bordes
  solutionEdges: {
    h: boolean[][] // (N+1) x N
    v: boolean[][] // N x (N+1)
  }
}

export interface GameState {
  difficulty: Difficulty
  gridSize: number
  puzzle: Puzzle
  hEdges: EdgeState[][] // (N+1) x N
  vEdges: EdgeState[][] // N x (N+1)
  time: number
  moves: number
  isVictory: boolean
  history: {
    hEdges: EdgeState[][]
    vEdges: EdgeState[][]
  }[]
  historyIndex: number
}
