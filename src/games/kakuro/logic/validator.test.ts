import { describe, it, expect } from 'vitest'
import { validatePuzzle } from './validator'
import { type KakuroCell, type KakuroPuzzle } from './types'

function create2x2Kakuro(values: [number | undefined, number | undefined, number | undefined, number | undefined]): KakuroPuzzle {
  // 3x3 grid:
  // (0,0) empty | (0,1) down:4  | (0,2) down:6
  // (1,0) right:3 | (1,1) v0    | (1,2) v1
  // (2,0) right:7 | (2,1) v2    | (2,2) v3
  const grid: KakuroCell[][] = [
    [
      { id: 'c-0-0', row: 0, col: 0, type: 'empty' },
      { id: 'c-0-1', row: 0, col: 1, type: 'clue', clue: { down: 4 } },
      { id: 'c-0-2', row: 0, col: 2, type: 'clue', clue: { down: 6 } },
    ],
    [
      { id: 'c-1-0', row: 1, col: 0, type: 'clue', clue: { right: 3 } },
      { id: 'c-1-1', row: 1, col: 1, type: 'playable', value: values[0] },
      { id: 'c-1-2', row: 1, col: 2, type: 'playable', value: values[1] },
    ],
    [
      { id: 'c-2-0', row: 2, col: 0, type: 'clue', clue: { right: 7 } },
      { id: 'c-2-1', row: 2, col: 1, type: 'playable', value: values[2] },
      { id: 'c-2-2', row: 2, col: 2, type: 'playable', value: values[3] },
    ],
  ]

  return {
    id: 'test-kakuro',
    gridSize: 3,
    grid,
    solution: [
      [0, 0, 0],
      [0, 1, 2],
      [0, 3, 4],
    ],
  }
}

describe('Kakuro Validator', () => {
  it('validates a puzzle with correct sums and unique digits per run', () => {
    const puzzle = create2x2Kakuro([1, 2, 3, 4])
    const result = validatePuzzle(puzzle.grid, puzzle)
    expect(result.isValid).toBe(true)
    expect(result.invalidCells).toHaveLength(0)
    expect(result.completedBlocks.horizontal).toHaveLength(2)
    expect(result.completedBlocks.vertical).toHaveLength(2)
  })

  it('rejects duplicate digits in a run even when sum matches', () => {
    // Row 2 clue is 7; col 1 clue is 4 -> if (1,1)=2, (2,1)=2 -> duplicate in col 1!
    const puzzle = create2x2Kakuro([2, 1, 2, 5])
    const result = validatePuzzle(puzzle.grid, puzzle)
    expect(result.isValid).toBe(false)
    expect(result.invalidBlocks.vertical).toContainEqual({ row: 0, col: 1 })
    expect(result.invalidCells).toEqual(
      expect.arrayContaining([
        { row: 1, col: 1 },
        { row: 2, col: 1 },
      ])
    )
  })

  it('rejects an empty grid with 0 playable cells', () => {
    const emptyGrid: KakuroCell[][] = [
      [
        { id: 'e-0-0', row: 0, col: 0, type: 'empty' },
        { id: 'e-0-1', row: 0, col: 1, type: 'empty' },
      ],
      [
        { id: 'e-1-0', row: 1, col: 0, type: 'empty' },
        { id: 'e-1-1', row: 1, col: 1, type: 'empty' },
      ],
    ]
    const puzzle: KakuroPuzzle = {
      id: 'empty-kakuro',
      gridSize: 2,
      grid: emptyGrid,
      solution: [
        [0, 0],
        [0, 0],
      ],
    }

    const result = validatePuzzle(emptyGrid, puzzle)
    expect(result.isValid).toBe(false)
  })
})
