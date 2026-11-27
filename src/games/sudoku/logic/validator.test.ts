import { describe, it, expect } from 'vitest'
import { validateSudoku } from './validator'
import { generatePuzzle } from './generator'
import { type Cell } from './types'

function toBoard(grid: (number | null)[][]): Cell[][] {
  return grid.map((row, r) =>
    row.map((value, c) => ({
      row: r,
      col: c,
      value,
      isFixed: value !== null,
      notes: [],
    }))
  )
}

describe('Sudoku generator & validator', () => {
  it('generates a valid 9x9 puzzle whose solution passes validation', () => {
    const puzzle = generatePuzzle('easy')
    expect(puzzle.initialBoard).toHaveLength(9)
    expect(puzzle.solution).toHaveLength(9)

    // Every initial clue must match the solution
    let clueCount = 0
    for (let r = 0; r < 9; r++) {
      expect(puzzle.initialBoard[r]).toHaveLength(9)
      expect(puzzle.solution[r]).toHaveLength(9)
      for (let c = 0; c < 9; c++) {
        const clue = puzzle.initialBoard[r][c]
        if (clue !== null) {
          clueCount++
          expect(clue).toBe(puzzle.solution[r][c])
        }
      }
    }
    expect(clueCount).toBeGreaterThan(0)
    expect(clueCount).toBeLessThan(81)

    // Initial board is not yet solved and has no duplicates
    const initialValidation = validateSudoku(toBoard(puzzle.initialBoard))
    expect(initialValidation.isVictory).toBe(false)
    expect(initialValidation.isDuplicate.flat().some(Boolean)).toBe(false)

    // Full solution is a victory with zero duplicates
    const solvedValidation = validateSudoku(toBoard(puzzle.solution))
    expect(solvedValidation.isVictory).toBe(true)
    expect(solvedValidation.isDuplicate.flat().some(Boolean)).toBe(false)
  })

  it('detects row, column, and 3x3 box conflicts', () => {
    const grid: (number | null)[][] = Array.from({ length: 9 }, () => Array(9).fill(null))
    // Row conflict: (0,0) and (0,5)
    grid[0][0] = 5
    grid[0][5] = 5
    // Column conflict: (2,1) and (7,1)
    grid[2][1] = 8
    grid[7][1] = 8
    // 3x3 Box conflict: (4,4) and (5,5)
    grid[4][4] = 3
    grid[5][5] = 3

    const result = validateSudoku(toBoard(grid))
    expect(result.isVictory).toBe(false)
    expect(result.isDuplicate[0][0]).toBe(true)
    expect(result.isDuplicate[0][5]).toBe(true)
    expect(result.isDuplicate[2][1]).toBe(true)
    expect(result.isDuplicate[7][1]).toBe(true)
    expect(result.isDuplicate[4][4]).toBe(true)
    expect(result.isDuplicate[5][5]).toBe(true)
    expect(result.isDuplicate[8][8]).toBe(false)
  })

  it('rejects a full board that contains a duplicate', () => {
    const puzzle = generatePuzzle('easy')
    const broken = puzzle.solution.map(row => [...row])
    // Corrupt (0,0) to match (0,1)
    broken[0][0] = broken[0][1]

    const result = validateSudoku(toBoard(broken))
    expect(result.isVictory).toBe(false)
    expect(result.isDuplicate[0][0]).toBe(true)
    expect(result.isDuplicate[0][1]).toBe(true)
  })
})
