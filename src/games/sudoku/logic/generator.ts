import { type Puzzle } from './types'
import { type Difficulty } from '@/types/game'

// Verifica si un número se puede colocar de forma segura en (r, c)
function isValid(board: (number | null)[][], r: number, c: number, val: number): boolean {
  // Fila
  for (let col = 0; col < 9; col++) {
    if (board[r][col] === val) return false
  }

  // Columna
  for (let row = 0; row < 9; row++) {
    if (board[row][c] === val) return false
  }

  // Caja 3x3
  const startRow = Math.floor(r / 3) * 3
  const startCol = Math.floor(c / 3) * 3
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      if (board[startRow + i][startCol + j] === val) return false
    }
  }

  return true
}

// Resuelve el tablero por backtracking y cuenta soluciones (hasta un límite para rapidez)
function countSolutions(board: (number | null)[][], limit = 2): number {
  let solutions = 0

  function solveHelper(row: number, col: number): boolean {
    if (solutions >= limit) return true

    if (row === 9) {
      solutions++
      return solutions >= limit
    }

    if (col === 9) {
      return solveHelper(row + 1, 0)
    }

    if (board[row][col] !== null) {
      return solveHelper(row, col + 1)
    }

    for (let num = 1; num <= 9; num++) {
      if (isValid(board, row, col, num)) {
        board[row][col] = num
        if (solveHelper(row, col + 1)) {
          // Restaurar para buscar más soluciones
          board[row][col] = null
          if (solutions >= limit) return true
        } else {
          board[row][col] = null
        }
      }
    }

    return false
  }

  solveHelper(0, 0)
  return solutions
}

// Resuelve un tablero vacío o parcialmente completo y lo rellena completamente (primer resultado)
function solveFull(board: (number | null)[][]): boolean {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c] === null) {
        // Mezclar números del 1 al 9 para aleatoriedad
        const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9]
        for (let i = numbers.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1))
          ;[numbers[i], numbers[j]] = [numbers[j], numbers[i]]
        }

        for (const num of numbers) {
          if (isValid(board, r, c, num)) {
            board[r][c] = num
            if (solveFull(board)) return true
            board[r][c] = null
          }
        }
        return false
      }
    }
  }
  return true
}

// Llena de forma aleatoria e independiente las tres cajas diagonales (no colisionan entre sí)
// Esto acelera brutalmente la generación de tableros resueltos válidos aleatorios.
function fillDiagonalBoxes(board: (number | null)[][]) {
  for (let box = 0; box < 9; box += 3) {
    const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9]
    // Barajar
    for (let i = numbers.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[numbers[i], numbers[j]] = [numbers[j], numbers[i]]
    }

    let idx = 0
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        board[box + r][box + c] = numbers[idx++]
      }
    }
  }
}

// Genera un Sudoku resuelto
function generateSolvedBoard(): number[][] {
  const board: (number | null)[][] = Array.from({ length: 9 }, () => Array(9).fill(null))
  fillDiagonalBoxes(board)
  solveFull(board)
  return board as number[][]
}

export function generatePuzzle(difficulty: Difficulty): Puzzle {
  const solved = generateSolvedBoard()
  const board: (number | null)[][] = solved.map(row => [...row])

  // Cantidad de pistas fijos a conservar según la dificultad
  let targetClues = 33
  if (difficulty === 'easy') targetClues = 42
  else if (difficulty === 'medium') targetClues = 33
  else if (difficulty === 'hard') targetClues = 28
  else if (difficulty === 'expert') targetClues = 23

  // Crear lista de todas las 81 coordenadas y mezclarlas
  const coords: { r: number; c: number }[] = []
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      coords.push({ r, c })
    }
  }

  // Barajar coordenadas
  for (let i = coords.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[coords[i], coords[j]] = [coords[j], coords[i]]
  }

  let currentCluesCount = 81

  // Intentar vaciar las celdas una por una
  for (const { r, c } of coords) {
    if (currentCluesCount <= targetClues) break

    const val = board[r][c]
    board[r][c] = null

    // Verificar si vaciar esta celda todavía deja una SOLUCIÓN ÚNICA
    // countSolutions modificará el tablero temporalmente, así que pasamos una copia
    const tempCopy = board.map(row => [...row])
    if (countSolutions(tempCopy, 2) === 1) {
      currentCluesCount--
    } else {
      // Si no es única, restauramos el número
      board[r][c] = val
    }
  }

  return {
    id: `sd-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    initialBoard: board,
    solution: solved,
  }
}
