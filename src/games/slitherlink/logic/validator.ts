import { type Puzzle, type EdgeState } from './types'

export interface ValidationResult {
  isVictory: boolean
  cellStatus: ('correct' | 'exceeded' | 'incomplete')[][]
  errors: {
    cluesMatch: boolean
    singleLoop: boolean
    noBranches: boolean
    noDeadEnds: boolean
  }
}

export function validateSlitherlink(
  puzzle: Puzzle,
  hEdges: EdgeState[][],
  vEdges: EdgeState[][]
): ValidationResult {
  const N = puzzle.gridSize
  const cellStatus: ('correct' | 'exceeded' | 'incomplete')[][] = Array.from(
    { length: N },
    () => Array(N).fill('correct')
  )

  let cluesMatch = true
  let noBranches = true
  let noDeadEnds = true
  let singleLoop = false

  // 1. Validar pistas de las celdas
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const cell = puzzle.cells[r][c]
      
      // Contar bordes activos alrededor de la celda
      const activeCount =
        (hEdges[r][c] === 'line' ? 1 : 0) +
        (hEdges[r + 1][c] === 'line' ? 1 : 0) +
        (vEdges[r][c] === 'line' ? 1 : 0) +
        (vEdges[r][c + 1] === 'line' ? 1 : 0)

      if (cell.clue !== null) {
        if (activeCount === cell.clue) {
          cellStatus[r][c] = 'correct'
        } else if (activeCount > cell.clue) {
          cellStatus[r][c] = 'exceeded'
          cluesMatch = false
        } else {
          cellStatus[r][c] = 'incomplete'
          cluesMatch = false
        }
      } else {
        cellStatus[r][c] = 'correct' // Sin pista siempre es correcto
      }
    }
  }

  // 2. Comprobar grados de los puntos de intersección (vértices)
  // Grado esperado para cada punto: 0 (no visitado) o 2 (camino pasa de largo).
  // Grados 1 = callejones/líneas muertas. Grados 3 y 4 = bifurcaciones.
  let activeLinesCount = 0
  const activeDots = new Set<string>()

  // Contar cuántos bordes activos hay en total
  for (let r = 0; r <= N; r++) {
    for (let c = 0; c < N; c++) {
      if (hEdges[r][c] === 'line') activeLinesCount++
    }
  }
  for (let r = 0; r < N; r++) {
    for (let c = 0; c <= N; c++) {
      if (vEdges[r][c] === 'line') activeLinesCount++
    }
  }

  // Si no hay líneas dibujadas, es incompleto por definición
  if (activeLinesCount === 0) {
    return {
      isVictory: false,
      cellStatus,
      errors: {
        cluesMatch: false,
        singleLoop: false,
        noBranches: true,
        noDeadEnds: true,
      },
    }
  }

  // Medir grados de cada vértice
  for (let r = 0; r <= N; r++) {
    for (let c = 0; c <= N; c++) {
      let degree = 0
      
      // Horizontal izquierda
      if (c > 0 && hEdges[r][c - 1] === 'line') degree++
      // Horizontal derecha
      if (c < N && hEdges[r][c] === 'line') degree++
      // Vertical arriba
      if (r > 0 && vEdges[r - 1][c] === 'line') degree++
      // Vertical abajo
      if (r < N && vEdges[r][c] === 'line') degree++

      if (degree > 0) {
        activeDots.add(`${r},${c}`)
      }

      if (degree === 1) {
        noDeadEnds = false
      } else if (degree > 2) {
        noBranches = false
      }
    }
  }

  // 3. Comprobar continuidad y lazo único
  if (noDeadEnds && noBranches && activeLinesCount > 0) {
    // Si no hay ramificaciones ni extremos sueltos, todo lo dibujado son bucles cerrados simples.
    // Ahora debemos asegurar que sea exactamente UN SOLO bucle cerrado completo.
    
    // Buscar cualquier punto activo para arrancar la exploración
    const startDot = Array.from(activeDots)[0]
    const visitedEdges = new Set<string>()
    const visitedDots = new Set<string>()

    const queue: string[] = [startDot]
    visitedDots.add(startDot)

    while (queue.length > 0) {
      const currDot = queue.shift()!
      const [rStr, cStr] = currDot.split(',')
      const r = parseInt(rStr, 10)
      const c = parseInt(cStr, 10)

      // Vecinos activos de este punto
      const neighbors: { dot: string; edge: string }[] = []

      // Izquierda
      if (c > 0 && hEdges[r][c - 1] === 'line') {
        neighbors.push({ dot: `${r},${c - 1}`, edge: `h-${r}-${c - 1}` })
      }
      // Derecha
      if (c < N && hEdges[r][c] === 'line') {
        neighbors.push({ dot: `${r},${c + 1}`, edge: `h-${r}-${c}` })
      }
      // Arriba
      if (r > 0 && vEdges[r - 1][c] === 'line') {
        neighbors.push({ dot: `${r - 1},${c}`, edge: `v-${r - 1}-${c}` })
      }
      // Abajo
      if (r < N && vEdges[r][c] === 'line') {
        neighbors.push({ dot: `${r + 1},${c}`, edge: `v-${r}-${c}` })
      }

      for (const n of neighbors) {
        if (!visitedEdges.has(n.edge)) {
          visitedEdges.add(n.edge)
          if (!visitedDots.has(n.dot)) {
            visitedDots.add(n.dot)
            queue.push(n.dot)
          }
        }
      }
    }

    // Si la cantidad de bordes que visitamos en el BFS es igual a la cantidad de bordes activos totales en el tablero,
    // significa que están todos conectados en un único bucle cerrado continuo.
    if (visitedEdges.size === activeLinesCount) {
      singleLoop = true
    }
  }

  const isVictory = cluesMatch && noBranches && noDeadEnds && singleLoop

  return {
    isVictory,
    cellStatus,
    errors: {
      cluesMatch,
      singleLoop,
      noBranches,
      noDeadEnds,
    },
  }
}
