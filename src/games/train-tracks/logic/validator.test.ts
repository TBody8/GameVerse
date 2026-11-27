import { describe, it, expect } from 'vitest'
import { validatePuzzle } from './validator'
import { type CellState, type Puzzle } from './types'

function createBasePuzzle(): Puzzle {
  // 3x3 grid, L-shaped path: (0,0) -> (0,1) -> (0,2) -> (1,2) -> (2,2)
  return {
    id: 'test-tt',
    gridSize: 3,
    start: { row: 0, col: 0, dir: 'E' },
    end: { row: 2, col: 2, dir: 'S' },
    rowCounts: [3, 1, 1],
    colCounts: [1, 1, 3],
    solution: [
      { row: 0, col: 0 },
      { row: 0, col: 1 },
      { row: 0, col: 2 },
      { row: 1, col: 2 },
      { row: 2, col: 2 },
    ],
  }
}

describe('Train Tracks Validator', () => {
  it('validates a correct continuous path matching row and column counts', () => {
    const puzzle = createBasePuzzle()
    const grid: CellState[][] = [
      ['track', 'track', 'track'],
      ['empty', 'empty', 'track'],
      ['empty', 'empty', 'track'],
    ]
    const connections: Record<string, string[]> = {
      '0,0': ['0,1'],
      '0,1': ['0,0', '0,2'],
      '0,2': ['0,1', '1,2'],
      '1,2': ['0,2', '2,2'],
      '2,2': ['1,2'],
    }

    const result = validatePuzzle(grid, puzzle, connections)
    expect(result.isValid).toBe(true)
    expect(result.rules.countsMatch).toBe(true)
    expect(result.rules.singlePath).toBe(true)
    expect(result.rules.noLoops).toBe(true)
    expect(result.rules.noBranches).toBe(true)
    expect(result.rules.noDeadEnds).toBe(true)
  })

  it('rejects branching tracks', () => {
    const puzzle: Puzzle = {
      ...createBasePuzzle(),
      rowCounts: [3, 2, 1],
      colCounts: [1, 2, 3],
    }
    const grid: CellState[][] = [
      ['track', 'track', 'track'],
      ['empty', 'track', 'track'],
      ['empty', 'empty', 'track'],
    ]
    const connections: Record<string, string[]> = {
      '0,0': ['0,1'],
      '0,1': ['0,0', '0,2', '1,1'], // degree 3 -> branch!
      '0,2': ['0,1', '1,2'],
      '1,1': ['0,1'],
      '1,2': ['0,2', '2,2'],
      '2,2': ['1,2'],
    }

    const result = validatePuzzle(grid, puzzle, connections)
    expect(result.isValid).toBe(false)
    expect(result.rules.noBranches).toBe(false)
  })

  it('rejects disconnected loops / cycles', () => {
    const puzzle: Puzzle = {
      id: 'test-loop',
      gridSize: 4,
      start: { row: 0, col: 0, dir: 'E' },
      end: { row: 0, col: 3, dir: 'E' },
      rowCounts: [4, 0, 2, 2],
      colCounts: [1, 3, 3, 1],
      solution: [],
    }
    const grid: CellState[][] = [
      ['track', 'track', 'track', 'track'],
      ['empty', 'empty', 'empty', 'empty'],
      ['empty', 'track', 'track', 'empty'],
      ['empty', 'track', 'track', 'empty'],
    ]
    const connections: Record<string, string[]> = {
      '0,0': ['0,1'],
      '0,1': ['0,0', '0,2'],
      '0,2': ['0,1', '0,3'],
      '0,3': ['0,2'],
      // Disconnected 2x2 loop
      '2,1': ['2,2', '3,1'],
      '2,2': ['2,1', '3,2'],
      '3,1': ['2,1', '3,2'],
      '3,2': ['2,2', '3,1'],
    }

    const result = validatePuzzle(grid, puzzle, connections)
    expect(result.isValid).toBe(false)
    expect(result.rules.noLoops).toBe(false)
  })

  it('rejects row/col count mismatch even when path connects A to B', () => {
    const puzzle = createBasePuzzle()
    // Alternate path (0,0)->(1,0)->(2,0)->(2,1)->(2,2) does not match rowCounts [3,1,1]
    const grid: CellState[][] = [
      ['track', 'empty', 'empty'],
      ['track', 'empty', 'empty'],
      ['track', 'track', 'track'],
    ]
    const connections: Record<string, string[]> = {
      '0,0': ['1,0'],
      '1,0': ['0,0', '2,0'],
      '2,0': ['1,0', '2,1'],
      '2,1': ['2,0', '2,2'],
      '2,2': ['2,1'],
    }

    const result = validatePuzzle(grid, puzzle, connections)
    expect(result.isValid).toBe(false)
    expect(result.rules.countsMatch).toBe(false)
    expect(result.rowStatus[0]).toBe('incomplete')
    expect(result.rowStatus[2]).toBe('exceeded')
  })
})
