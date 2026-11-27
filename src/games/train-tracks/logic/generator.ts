import { type Puzzle, type Position } from './types'

function shuffle<T>(array: readonly T[]): T[] {
  const newArr = [...array]
  for (let i = newArr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[newArr[i], newArr[j]] = [newArr[j], newArr[i]]
  }
  return newArr
}

const DIRS = [
  { r: -1, c: 0, dir: 'N' },
  { r: 1, c: 0, dir: 'S' },
  { r: 0, c: 1, dir: 'E' },
  { r: 0, c: -1, dir: 'W' },
] as const

type Dir = 'N' | 'S' | 'E' | 'W'

function getEdgeCells(size: number): { r: number; c: number; edge: Dir }[] {
  const edges: { r: number; c: number; edge: Dir }[] = []
  const seen = new Set<string>()

  const add = (r: number, c: number, edge: Dir) => {
    const key = `${r},${c}`
    if (!seen.has(key)) {
      seen.add(key)
      edges.push({ r, c, edge })
    }
  }

  for (let i = 0; i < size; i++) {
    add(0, i, 'N') // Top edge
    add(size - 1, i, 'S') // Bottom edge
    add(i, 0, 'W') // Left edge
    add(i, size - 1, 'E') // Right edge
  }
  return edges
}

function createFallbackPuzzle(size: number): Puzzle {
  const path: Position[] = []
  // Guaranteed valid L-shaped path along top row then right column
  for (let c = 0; c < size; c++) {
    path.push({ row: 0, col: c })
  }
  for (let r = 1; r < size; r++) {
    path.push({ row: r, col: size - 1 })
  }

  const rowCounts = Array<number>(size).fill(0)
  const colCounts = Array<number>(size).fill(0)
  for (const p of path) {
    rowCounts[p.row]++
    colCounts[p.col]++
  }

  return {
    id: `proc-fallback-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    gridSize: size,
    start: { row: 0, col: 0, dir: 'E' },
    end: { row: size - 1, col: size - 1, dir: 'S' },
    rowCounts,
    colCounts,
    solution: path,
  }
}

const MAX_FALLBACK_DEPTH = 5

export function generatePuzzle(size: number, minLength: number, depth: number = 0): Puzzle {
  let bestPuzzle: Puzzle | null = null

  // Try up to 100 times to get a good puzzle
  for (let attempt = 0; attempt < 100; attempt++) {
    const edges = shuffle(getEdgeCells(size))
    const startCell = edges[0]

    // We enter the grid FROM the outside edge.
    // So if startCell is on the North edge (r=0), we are coming from the North (dir='S' pointing inwards).
    const startDir: Dir =
      startCell.edge === 'N' ? 'S' : startCell.edge === 'S' ? 'N' : startCell.edge === 'E' ? 'W' : 'E'

    const visited = Array.from({ length: size }, () => Array(size).fill(false))
    visited[startCell.r][startCell.c] = true

    const path: Position[] = [{ row: startCell.r, col: startCell.c }]
    let foundPath: Position[] | null = null
    let foundEndDir: Dir | null = null

    function dfs(r: number, c: number) {
      if (foundPath) return // Already found

      const physicalDist = Math.abs(r - startCell.r) + Math.abs(c - startCell.c)
      const minPhysicalDist = Math.floor(size / 2) + 1

      // Try to end if we are at an edge (and not the start cell)
      if (
        path.length >= minLength &&
        (r === 0 || r === size - 1 || c === 0 || c === size - 1) &&
        (r !== startCell.r || c !== startCell.c) &&
        physicalDist >= minPhysicalDist
      ) {
        const exitDir: Dir = r === 0 ? 'N' : r === size - 1 ? 'S' : c === 0 ? 'W' : 'E'
        foundPath = [...path]
        foundEndDir = exitDir
        return
      }

      const nextDirs = shuffle(DIRS)
      for (const d of nextDirs) {
        const nr = r + d.r
        const nc = c + d.c

        if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue
        if (visited[nr][nc]) continue

        // Avoid 2x2 clumps of tracks
        let is2x2 = false
        const neighbors = [
          [{ r: -1, c: 0 }, { r: 0, c: -1 }, { r: -1, c: -1 }],
          [{ r: -1, c: 0 }, { r: 0, c: 1 }, { r: -1, c: 1 }],
          [{ r: 1, c: 0 }, { r: 0, c: -1 }, { r: 1, c: -1 }],
          [{ r: 1, c: 0 }, { r: 0, c: 1 }, { r: 1, c: 1 }],
        ]

        for (const block of neighbors) {
          let count = 0
          for (const nb of block) {
            const checkR = nr + nb.r
            const checkC = nc + nb.c
            if (checkR >= 0 && checkR < size && checkC >= 0 && checkC < size && visited[checkR][checkC]) {
              count++
            }
          }
          if (count === 3) {
            is2x2 = true
            break
          }
        }

        if (is2x2) continue

        visited[nr][nc] = true
        path.push({ row: nr, col: nc })

        dfs(nr, nc)
        if (foundPath) return

        path.pop()
        visited[nr][nc] = false
      }
    }

    dfs(startCell.r, startCell.c)

    if (foundPath && foundEndDir) {
      const finalPath = foundPath as Position[]
      const rowCounts = Array<number>(size).fill(0)
      const colCounts = Array<number>(size).fill(0)
      for (const p of finalPath) {
        rowCounts[p.row]++
        colCounts[p.col]++
      }

      bestPuzzle = {
        id: `proc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        gridSize: size,
        start: { row: finalPath[0].row, col: finalPath[0].col, dir: startDir },
        end: { row: finalPath[finalPath.length - 1].row, col: finalPath[finalPath.length - 1].col, dir: foundEndDir },
        rowCounts,
        colCounts,
        solution: finalPath,
      }
      break
    }
  }

  if (!bestPuzzle) {
    if (depth < MAX_FALLBACK_DEPTH && minLength > size) {
      return generatePuzzle(size, Math.max(size, minLength - 2), depth + 1)
    }
    return createFallbackPuzzle(size)
  }

  return bestPuzzle
}
