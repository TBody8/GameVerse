import { type Cell } from './types'

export interface ValidationResult {
  isVictory: boolean
  isDuplicate: boolean[][] // Matriz 9x9 de conflictos en tiempo real
}

export function validateSudoku(board: Cell[][]): ValidationResult {
  const isDuplicate = Array.from({ length: 9 }, () => Array(9).fill(false))
  let totalFilled = 0

  // 1. Detectar duplicados en Filas
  for (let r = 0; r < 9; r++) {
    // Almacena mapa de valor -> lista de columnas que lo contienen
    const valueMap: Record<number, number[]> = {}
    for (let c = 0; c < 9; c++) {
      const val = board[r][c].value
      if (val !== null) {
        totalFilled++
        if (!valueMap[val]) valueMap[val] = []
        valueMap[val].push(c)
      }
    }
    // Marcar duplicados
    for (const valStr in valueMap) {
      const cols = valueMap[parseInt(valStr, 10)]
      if (cols.length > 1) {
        for (const c of cols) {
          isDuplicate[r][c] = true
        }
      }
    }
  }

  // 2. Detectar duplicados en Columnas
  for (let c = 0; c < 9; c++) {
    const valueMap: Record<number, number[]> = {}
    for (let r = 0; r < 9; r++) {
      const val = board[r][c].value
      if (val !== null) {
        if (!valueMap[val]) valueMap[val] = []
        valueMap[val].push(r)
      }
    }
    // Marcar duplicados
    for (const valStr in valueMap) {
      const rows = valueMap[parseInt(valStr, 10)]
      if (rows.length > 1) {
        for (const r of rows) {
          isDuplicate[r][c] = true
        }
      }
    }
  }

  // 3. Detectar duplicados en Regiones (Cajas 3x3)
  for (let boxRow = 0; boxRow < 9; boxRow += 3) {
    for (let boxCol = 0; boxCol < 9; boxCol += 3) {
      const valueMap: Record<number, { r: number; c: number }[]> = {}
      
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          const r = boxRow + i
          const c = boxCol + j
          const val = board[r][c].value
          if (val !== null) {
            if (!valueMap[val]) valueMap[val] = []
            valueMap[val].push({ r, c })
          }
        }
      }

      // Marcar duplicados
      for (const valStr in valueMap) {
        const coords = valueMap[parseInt(valStr, 10)]
        if (coords.length > 1) {
          for (const { r, c } of coords) {
            isDuplicate[r][c] = true
          }
        }
      }
    }
  }

  // 4. Victoria
  // Si hay 81 casillas rellenas y ninguna es duplicada (conflicto)
  let hasAnyDuplicate = false
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (isDuplicate[r][c]) {
        hasAnyDuplicate = true
        break
      }
    }
    if (hasAnyDuplicate) break
  }

  const isVictory = totalFilled === 81 && !hasAnyDuplicate

  return {
    isVictory,
    isDuplicate,
  }
}
