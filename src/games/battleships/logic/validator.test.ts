import { describe, it, expect } from 'vitest'
import { validatePuzzle } from './validator'
import { type CellState, type Puzzle } from './types'

function createTestPuzzle(rowCounts: number[], colCounts: number[], fleet: Record<number, number>): Puzzle {
  const size = rowCounts.length
  return {
    id: 'test-bs',
    gridSize: size,
    fleet,
    rowCounts,
    colCounts,
    solution: Array.from({ length: size }, () => Array<CellState>(size).fill('water')),
    initialRevealed: [],
  }
}

describe('Battleships Validator', () => {
  it('validates a correct fleet with no touching ships', () => {
    const puzzle = createTestPuzzle([2, 0, 2, 0], [2, 1, 0, 1], { 2: 1, 1: 2 })
    const grid: CellState[][] = [
      ['ship', 'ship', 'water', 'water'],
      ['water', 'water', 'water', 'water'],
      ['ship', 'water', 'water', 'ship'],
      ['water', 'water', 'water', 'water'],
    ]

    const result = validatePuzzle(grid, puzzle)
    expect(result.isValid).toBe(true)
    expect(result.hasDiagonalTouch).toBe(false)
    expect(result.hasShapeError).toBe(false)
    expect(result.fleetStatus[2]).toEqual({ found: 1, required: 1 })
    expect(result.fleetStatus[1]).toEqual({ found: 2, required: 2 })
  })

  it('rejects ships touching diagonally', () => {
    const puzzle = createTestPuzzle([1, 1, 0, 0], [1, 1, 0, 0], { 1: 2 })
    const grid: CellState[][] = [
      ['ship', 'water', 'water', 'water'],
      ['water', 'ship', 'water', 'water'],
      ['water', 'water', 'water', 'water'],
      ['water', 'water', 'water', 'water'],
    ]

    const result = validatePuzzle(grid, puzzle)
    expect(result.isValid).toBe(false)
    expect(result.hasDiagonalTouch).toBe(true)
    expect(result.invalidCells).toEqual(
      expect.arrayContaining([
        { row: 0, col: 0 },
        { row: 1, col: 1 },
      ])
    )
  })

  it('rejects L-shaped ship clusters and does not count them in fleetStatus', () => {
    const puzzle = createTestPuzzle([2, 1, 0, 0], [2, 1, 0, 0], { 3: 1 })
    const grid: CellState[][] = [
      ['ship', 'ship', 'water', 'water'],
      ['ship', 'water', 'water', 'water'],
      ['water', 'water', 'water', 'water'],
      ['water', 'water', 'water', 'water'],
    ]

    const result = validatePuzzle(grid, puzzle)
    expect(result.isValid).toBe(false)
    expect(result.hasShapeError).toBe(true)
    // L-shaped cluster of 3 cells must NOT be counted as a valid size-3 ship
    expect(result.fleetStatus[3]).toEqual({ found: 0, required: 1 })
  })
})
