import { describe, it, expect } from 'vitest'
import {
  createEmptyBoard,
  initializeBoardWithMines,
  revealCell,
  executeChord,
} from './engine'

describe('Minesweeper engine', () => {
  it('guarantees a 3x3 safe zone around the first click and accurate mine/neighbor counts', () => {
    const empty = createEmptyBoard(9, 9)
    const clickRow = 4
    const clickCol = 4
    const mineCount = 10

    const board = initializeBoardWithMines(empty, clickRow, clickCol, mineCount)

    // Exact mine count
    let totalMines = 0
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (board[r][c].isMine) totalMines++
      }
    }
    expect(totalMines).toBe(mineCount)

    // 3x3 safe zone around (4,4) must have zero mines
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        expect(board[clickRow + dr][clickCol + dc].isMine).toBe(false)
      }
    }
    expect(board[clickRow][clickCol].neighborMines).toBe(0)

    // Neighbor mine counts must match actual adjacent mines
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (board[r][c].isMine) continue
        let expected = 0
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr
            const nc = c + dc
            if (nr >= 0 && nr < 9 && nc >= 0 && nc < 9 && board[nr][nc].isMine) {
              expected++
            }
          }
        }
        expect(board[r][c].neighborMines).toBe(expected)
      }
    }
  })

  it('flood-fills connected zero-neighbor regions without revealing mines or flagged cells', () => {
    // 4x4 board with a single mine at (3,3)
    const board = createEmptyBoard(4, 4)
    board[3][3].isMine = true
    board[2][2].neighborMines = 1
    board[2][3].neighborMines = 1
    board[3][2].neighborMines = 1
    // Flag a safe cell at (0,3) to verify flood-fill respects flags
    board[0][3].isFlagged = true

    const { board: revealed, exploded } = revealCell(board, 0, 0)
    expect(exploded).toBe(false)
    expect(revealed[0][0].isRevealed).toBe(true)
    expect(revealed[2][2].isRevealed).toBe(true)
    expect(revealed[2][3].isRevealed).toBe(true)
    expect(revealed[3][2].isRevealed).toBe(true)
    // Mine and flagged cell stay hidden
    expect(revealed[3][3].isRevealed).toBe(false)
    expect(revealed[0][3].isRevealed).toBe(false)
  })

  it('detects mine detonation and victory condition when all safe cells are revealed', () => {
    const board = createEmptyBoard(3, 3)
    board[0][0].isMine = true
    board[0][1].neighborMines = 1
    board[1][0].neighborMines = 1
    board[1][1].neighborMines = 1

    // Clicking the mine explodes
    const boom = revealCell(board, 0, 0)
    expect(boom.exploded).toBe(true)
    expect(boom.board[0][0].isRevealed).toBe(true)

    // Clicking a 0-cell at (2,2) reveals all 8 safe cells -> victory condition met
    const win = revealCell(board, 2, 2)
    expect(win.exploded).toBe(false)
    const allSafeRevealed = win.board.every(row =>
      row.every(cell => cell.isMine || cell.isRevealed)
    )
    expect(allSafeRevealed).toBe(true)
    expect(win.board[0][0].isRevealed).toBe(false)
  })

  it('supports chord clicking when adjacent flags match neighborMines', () => {
    const board = createEmptyBoard(3, 3)
    board[0][0].isMine = true
    board[0][0].isFlagged = true
    board[0][1].neighborMines = 1
    board[1][0].neighborMines = 1
    board[1][1].neighborMines = 1
    board[1][1].isRevealed = true

    const chord = executeChord(board, 1, 1)
    expect(chord.exploded).toBe(false)
    expect(chord.cellsRevealed).toBeGreaterThan(0)
    expect(chord.board[0][1].isRevealed).toBe(true)
    expect(chord.board[1][0].isRevealed).toBe(true)
    expect(chord.board[2][2].isRevealed).toBe(true)
    expect(chord.board[0][0].isRevealed).toBe(false)
  })
})
