import { useEffect } from 'react'
import { gsap } from 'gsap'
import { type CellState, type Position } from '../logic/types'

interface UseTrainAnimationProps {
  isVictory: boolean
  grid: CellState[][]
  connections: Record<string, string[]>
  start: Position
  end: Position
  solution: Position[]
  onComplete: () => void
}

function traceSolvedPath(
  grid: CellState[][],
  connections: Record<string, string[]>,
  start: Position,
  end: Position
): Position[] | null {
  const size = grid.length
  if (size === 0) return null

  const startKey = `${start.row},${start.col}`
  const endKey = `${end.row},${end.col}`

  const isTrack = (r: number, c: number) =>
    r >= 0 && r < size && c >= 0 && c < size && (grid[r][c] === 'track' || grid[r][c] === 'overpass')

  const getNeighbors = (r: number, c: number): Position[] => {
    const key = `${r},${c}`
    const conns = connections[key]
    if (conns && conns.length > 0) {
      return conns
        .map(k => {
          const [nr, nc] = k.split(',').map(Number)
          return { row: nr, col: nc }
        })
        .filter(p => isTrack(p.row, p.col))
    }

    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]
    const neighbors: Position[] = []
    for (const [dr, dc] of dirs) {
      const nr = r + dr
      const nc = c + dc
      if (isTrack(nr, nc)) neighbors.push({ row: nr, col: nc })
    }
    return neighbors
  }

  // BFS from start to end along actual placed track cells
  const queue: Position[][] = [[start]]
  const visited = new Set<string>([startKey])

  while (queue.length > 0) {
    const path = queue.shift()!
    const curr = path[path.length - 1]
    const currKey = `${curr.row},${curr.col}`

    if (currKey === endKey) {
      return path
    }

    for (const next of getNeighbors(curr.row, curr.col)) {
      const nextKey = `${next.row},${next.col}`
      if (!visited.has(nextKey)) {
        visited.add(nextKey)
        queue.push([...path, next])
      }
    }
  }

  return null
}

export function useTrainAnimation({
  isVictory,
  grid,
  connections,
  start,
  end,
  solution,
  onComplete,
}: UseTrainAnimationProps) {
  useEffect(() => {
    if (!isVictory) return

    const path = traceSolvedPath(grid, connections, start, end) ?? solution
    if (path.length === 0) return

    const train = document.getElementById('victory-train')
    if (!train) {
      onComplete()
      return
    }

    const tl = gsap.timeline({
      onComplete,
    })

    // Asegurarse de que el tren empiece visible y colocado
    tl.set(train, { opacity: 0.9, scale: 1, filter: 'drop-shadow(0 0 8px var(--color-accent-hover))' })

    // Animación del tren recorriendo el camino real del jugador
    path.forEach((pos, index) => {
      const targetX = pos.col * 100 + 50
      const targetY = pos.row * 100 + 50

      if (index === 0) {
        tl.set(train, { x: targetX, y: targetY })
      } else {
        const prevPos = path[index - 1]
        let rotation = 0
        if (pos.col > prevPos.col) rotation = 0
        if (pos.col < prevPos.col) rotation = 180
        if (pos.row > prevPos.row) rotation = 90
        if (pos.row < prevPos.row) rotation = 270

        tl.to(train, {
          x: targetX,
          y: targetY,
          rotation,
          duration: 0.15,
          ease: 'none',
        })
      }
    })

    // Desvanecer el tren con un destello
    tl.to(train, {
      scale: 1.4,
      opacity: 0,
      duration: 0.25,
      ease: 'power2.out',
    })

    return () => {
      tl.kill()
    }
  }, [isVictory, grid, connections, start, end, solution, onComplete])
}
