import { type Cell } from './types'

// Genera una cuadrícula vacía inicial
export function createEmptyBoard(rows: number, cols: number): Cell[][] {
  const board: Cell[][] = []
  for (let r = 0; r < rows; r++) {
    const rowCells: Cell[] = []
    for (let c = 0; c < cols; c++) {
      rowCells.push({
        row: r,
        col: c,
        isMine: false,
        isRevealed: false,
        isFlagged: false,
        neighborMines: 0,
      })
    }
    board.push(rowCells)
  }
  return board
}

// Coloca minas en el tablero asegurando que el primer toque y sus 8 vecinos estén a salvo
export function initializeBoardWithMines(
  board: Cell[][],
  clickRow: number,
  clickCol: number,
  mineCount: number
): Cell[][] {
  const rows = board.length
  const cols = board[0].length

  // Copia profunda
  const newBoard = board.map(row => row.map(cell => ({ ...cell })))

  // Crear lista de posibles coordenadas donde sembrar minas
  const availableCoords: { r: number; c: number }[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Evitar colocar mina en clickRow, clickCol y sus 8 vecinos adyacentes
      const isTooClose = Math.abs(r - clickRow) <= 1 && Math.abs(c - clickCol) <= 1
      if (!isTooClose) {
        availableCoords.push({ r, c })
      }
    }
  }

  // Si por alguna razón el tablero es diminuto y no hay suficientes casillas seguras,
  // simplemente evitamos el clickRow/clickCol original
  if (availableCoords.length < mineCount) {
    availableCoords.length = 0
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!(r === clickRow && c === clickCol)) {
          availableCoords.push({ r, c })
        }
      }
    }
  }

  // Mezclar coordenadas (Fisher-Yates) para sembrado aleatorio
  for (let i = availableCoords.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[availableCoords[i], availableCoords[j]] = [availableCoords[j], availableCoords[i]]
  }

  // Colocar las minas requeridas
  const minesToPlace = Math.min(mineCount, availableCoords.length)
  for (let i = 0; i < minesToPlace; i++) {
    const { r, c } = availableCoords[i]
    newBoard[r][c].isMine = true
  }

  // Precalcular contadores de minas vecinas
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (newBoard[r][c].isMine) continue

      let count = 0
      // Escanear los 8 vecinos
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr
          const nc = c + dc
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
            if (newBoard[nr][nc].isMine) {
              count++
            }
          }
        }
      }
      newBoard[r][c].neighborMines = count
    }
  }

  return newBoard
}

// Revela una celda seleccionada (ejecutando expansión en cadena si es 0 minas vecinas)
export function revealCell(
  board: Cell[][],
  row: number,
  col: number
): { board: Cell[][]; exploded: boolean } {
  const rows = board.length
  const cols = board[0].length
  const newBoard = board.map(r => r.map(c => ({ ...c })))

  // Si ya está marcada con bandera o revelada, no hacemos nada
  if (newBoard[row][col].isFlagged || newBoard[row][col].isRevealed) {
    return { board: newBoard, exploded: false }
  }

  // Si es una mina, ¡explota!
  if (newBoard[row][col].isMine) {
    newBoard[row][col].isRevealed = true
    return { board: newBoard, exploded: true }
  }

  // Cola para BFS
  const queue: { r: number; c: number }[] = [{ r: row, c: col }]
  newBoard[row][col].isRevealed = true

  while (queue.length > 0) {
    const { r, c } = queue.shift()!
    const cell = newBoard[r][c]

    // Si tiene 0 minas vecinas, propagamos a los adyacentes
    if (cell.neighborMines === 0) {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr
          const nc = c + dc
          // Verificar límites del tablero
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
            const neighbor = newBoard[nr][nc]
            // Solo revelar si no está revelado, ni es mina, ni tiene bandera
            if (!neighbor.isRevealed && !neighbor.isMine && !neighbor.isFlagged) {
              neighbor.isRevealed = true
              if (neighbor.neighborMines === 0) {
                queue.push({ r: nr, c: nc })
              }
            }
          }
        }
      }
    }
  }

  return { board: newBoard, exploded: false }
}

// Ejecuta el Chord Click (revelar celdas vecinas no marcadas cuando las banderas coinciden con el número)
export function executeChord(
  board: Cell[][],
  row: number,
  col: number
): { board: Cell[][]; exploded: boolean; cellsRevealed: number } {
  const rows = board.length
  const cols = board[0].length
  const cell = board[row][col]

  // Solo se puede hacer Chord en celdas reveladas que tengan minas vecinas (> 0)
  if (!cell.isRevealed || cell.isMine || cell.neighborMines === 0) {
    return { board, exploded: false, cellsRevealed: 0 }
  }

  // Contar cuántas banderas rodean a la celda
  let flagCount = 0
  const targets: { r: number; c: number }[] = []

  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const nr = row + dr
      const nc = col + dc
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
        if (board[nr][nc].isFlagged) {
          flagCount++
        } else if (!board[nr][nc].isRevealed) {
          targets.push({ r: nr, c: nc })
        }
      }
    }
  }

  // Si el número de banderas coincide exactamente con el número de la celda:
  if (flagCount === cell.neighborMines) {
    let currentBoard = board.map(r => r.map(c => ({ ...c })))
    let exploded = false
    let cellsRevealed = 0

    for (const { r, c } of targets) {
      const res = revealCell(currentBoard, r, c)
      currentBoard = res.board
      if (res.exploded) {
        exploded = true
      }
      cellsRevealed++
    }

    return { board: currentBoard, exploded, cellsRevealed }
  }

  return { board, exploded: false, cellsRevealed: 0 }
}
