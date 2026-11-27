import { describe, it, expect } from 'vitest'
import { validateSlitherlink } from './validator'
import { type Puzzle, type EdgeState } from './types'

function createEmptyEdges(gridSize: number): { h: EdgeState[][]; v: EdgeState[][] } {
  return {
    h: Array.from({ length: gridSize + 1 }, () => Array<EdgeState>(gridSize).fill('empty')),
    v: Array.from({ length: gridSize }, () => Array<EdgeState>(gridSize + 1).fill('empty')),
  }
}

function createPuzzle(gridSize: number, clues: (number | null)[][]): Puzzle {
  return {
    id: 'test-slitherlink',
    gridSize,
    cells: clues.map((row, r) =>
      row.map((clue, c) => ({ row: r, col: c, clue }))
    ),
    solutionEdges: {
      h: Array.from({ length: gridSize + 1 }, () => Array<boolean>(gridSize).fill(false)),
      v: Array.from({ length: gridSize }, () => Array<boolean>(gridSize + 1).fill(false)),
    },
  }
}

describe('validateSlitherlink', () => {
  it('accepts a valid single closed loop matching all clues', () => {
    // 2x2 grid with a 1x1 loop around cell (0,0)
    const puzzle = createPuzzle(2, [
      [4, 1],
      [1, 0],
    ])
    const { h, v } = createEmptyEdges(2)
    // Loop around (0,0)
    h[0][0] = 'line'
    h[1][0] = 'line'
    v[0][0] = 'line'
    v[0][1] = 'line'

    const result = validateSlitherlink(puzzle, h, v)
    expect(result.isVictory).toBe(true)
    expect(result.errors).toEqual({
      cluesMatch: true,
      singleLoop: true,
      noBranches: true,
      noDeadEnds: true,
    })
    expect(result.cellStatus).toEqual([
      ['correct', 'correct'],
      ['correct', 'correct'],
    ])
  })

  it('rejects branching vertices (degree > 2)', () => {
    const puzzle = createPuzzle(2, [
      [null, null],
      [null, null],
    ])
    const { h, v } = createEmptyEdges(2)
    // Loop around (0,0) plus an extra branch edge attached to vertex (0,1)
    h[0][0] = 'line'
    h[1][0] = 'line'
    v[0][0] = 'line'
    v[0][1] = 'line'
    h[0][1] = 'line' // vertex (0,1) now has degree 3

    const result = validateSlitherlink(puzzle, h, v)
    expect(result.isVictory).toBe(false)
    expect(result.errors.noBranches).toBe(false)
    expect(result.errors.singleLoop).toBe(false)
  })

  it('rejects multiple disconnected closed loops', () => {
    // 3x3 grid with two separate 1x1 loops at (0,0) and (2,2)
    const puzzle = createPuzzle(3, [
      [4, null, null],
      [null, null, null],
      [null, null, 4],
    ])
    const { h, v } = createEmptyEdges(3)

    // Loop 1 around (0,0)
    h[0][0] = 'line'
    h[1][0] = 'line'
    v[0][0] = 'line'
    v[0][1] = 'line'

    // Loop 2 around (2,2)
    h[2][2] = 'line'
    h[3][2] = 'line'
    v[2][2] = 'line'
    v[2][3] = 'line'

    const result = validateSlitherlink(puzzle, h, v)
    expect(result.isVictory).toBe(false)
    expect(result.errors.cluesMatch).toBe(true)
    expect(result.errors.noBranches).toBe(true)
    expect(result.errors.noDeadEnds).toBe(true)
    expect(result.errors.singleLoop).toBe(false)
  })

  it('detects clue count mismatches (incomplete and exceeded)', () => {
    const puzzle = createPuzzle(2, [
      [3, 0],
      [null, null],
    ])
    const { h, v } = createEmptyEdges(2)
    // Draw a valid 1x1 loop around (0,0): cell (0,0) has 4 edges (exceeded vs 3), cell (0,1) has 1 edge (exceeded vs 0)
    h[0][0] = 'line'
    h[1][0] = 'line'
    v[0][0] = 'line'
    v[0][1] = 'line'

    const exceededResult = validateSlitherlink(puzzle, h, v)
    expect(exceededResult.isVictory).toBe(false)
    expect(exceededResult.errors.cluesMatch).toBe(false)
    expect(exceededResult.cellStatus[0][0]).toBe('exceeded')
    expect(exceededResult.cellStatus[0][1]).toBe('exceeded')

    // Remove two edges so cell (0,0) has 2 edges (incomplete vs 3)
    h[1][0] = 'empty'
    v[0][1] = 'empty'
    const incompleteResult = validateSlitherlink(puzzle, h, v)
    expect(incompleteResult.isVictory).toBe(false)
    expect(incompleteResult.errors.cluesMatch).toBe(false)
    expect(incompleteResult.cellStatus[0][0]).toBe('incomplete')
    expect(incompleteResult.cellStatus[0][1]).toBe('correct')
  })
})
