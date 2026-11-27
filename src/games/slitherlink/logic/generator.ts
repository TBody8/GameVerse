import { type Puzzle, type Cell } from './types'
import { type Difficulty } from '@/types/game'

// Helper para barajar elementos
function shuffle<T>(array: T[]): T[] {
  const newArr = [...array]
  for (let i = newArr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[newArr[i], newArr[j]] = [newArr[j], newArr[i]]
  }
  return newArr
}

// Retorna el tamaño de la cuadrícula en función de la dificultad
export function getGridSizeForDifficulty(difficulty: Difficulty): number {
  switch (difficulty) {
    case 'easy':
      return 4
    case 'medium':
      return 6
    case 'hard':
      return 8
    case 'expert':
      return 10
    default:
      return 6
  }
}

// Verifica si la adición de una celda crearía un "hueco" (isla inactiva) en la cuadrícula
// Ejecuta un BFS desde el borde exterior para verificar si todas las celdas inactivas pueden alcanzar el exterior
function checkCreatesHole(
  size: number,
  selected: boolean[][],
  testR: number,
  testC: number
): boolean {
  // Copia temporal de la selección
  const tempSelected = selected.map(row => [...row])
  tempSelected[testR][testC] = true

  // BFS para encontrar todas las celdas inactivas alcanzables desde el borde exterior
  const visited = Array.from({ length: size }, () => Array(size).fill(false))
  const queue: [number, number][] = []

  // Inicializar la cola con todas las celdas inactivas en el borde exterior
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (r === 0 || r === size - 1 || c === 0 || c === size - 1) {
        if (!tempSelected[r][c]) {
          queue.push([r, c])
          visited[r][c] = true
        }
      }
    }
  }

  // Realizar recorrido
  const dr = [-1, 1, 0, 0]
  const dc = [0, 0, -1, 1]

  while (queue.length > 0) {
    const [currR, currC] = queue.shift()!
    for (let i = 0; i < 4; i++) {
      const nr = currR + dr[i]
      const nc = currC + dc[i]
      if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
        if (!tempSelected[nr][nc] && !visited[nr][nc]) {
          visited[nr][nc] = true
          queue.push([nr, nc])
        }
      }
    }
  }

  // Si hay alguna celda inactiva que no fue visitada, significa que quedó encerrada (hay un hueco)
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!tempSelected[r][c] && !visited[r][c]) {
        return true // Se creó un hueco
      }
    }
  }

  return false
}

// Genera un puzzle proceduralmente
export function generatePuzzle(difficulty: Difficulty): Puzzle {
  const size = getGridSizeForDifficulty(difficulty)
  let solutionH: boolean[][] = []
  let solutionV: boolean[][] = []
  let selected: boolean[][] = []

  // Intentos globales para asegurar generación exitosa
  for (let attempt = 0; attempt < 100; attempt++) {
    selected = Array.from({ length: size }, () => Array(size).fill(false))

    // Punto de partida aleatorio
    const startR = Math.floor(Math.random() * size)
    const startC = Math.floor(Math.random() * size)
    selected[startR][startC] = true

    // Determinar cantidad de celdas activas deseadas
    const minCells = Math.floor(size * size * 0.3)
    const maxCells = Math.floor(size * size * 0.6)
    const targetSize = minCells + Math.floor(Math.random() * (maxCells - minCells))

    let currentSize = 1
    let possibleGrowth = true

    while (currentSize < targetSize && possibleGrowth) {
      const candidates: [number, number][] = []

      // Buscar vecinos inactivos
      const dr = [-1, 1, 0, 0]
      const dc = [0, 0, -1, 1]

      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (selected[r][c]) {
            for (let i = 0; i < 4; i++) {
              const nr = r + dr[i]
              const nc = c + dc[i]
              if (nr >= 0 && nr < size && nc >= 0 && nc < size && !selected[nr][nc]) {
                // Verificar si esta celda no se añadió antes a candidatos
                if (!candidates.some(([cr, cc]) => cr === nr && cc === nc)) {
                  candidates.push([nr, nc])
                }
              }
            }
          }
        }
      }

      // Barajar candidatos para añadir aleatoriedad
      const shuffledCandidates = shuffle(candidates)
      let cellAdded = false

      for (const [cr, cc] of shuffledCandidates) {
        // Asegurar que añadir esta celda no crea un bucle interno/hueco
        if (!checkCreatesHole(size, selected, cr, cc)) {
          selected[cr][cc] = true
          currentSize++
          cellAdded = true
          break
        }
      }

      if (!cellAdded) {
        possibleGrowth = false
      }
    }

    // El área activa debe ser de un tamaño razonable para el grid actual
    if (currentSize >= Math.min(4, minCells)) {
      // Éxito: construimos los bordes del bucle solución
      solutionH = Array.from({ length: size + 1 }, () => Array(size).fill(false))
      solutionV = Array.from({ length: size }, () => Array(size + 1).fill(false))

      // Un borde es parte de la solución si divide una celda activa de una inactiva
      const getVal = (r: number, c: number) => {
        if (r < 0 || r >= size || c < 0 || c >= size) return false
        return selected[r][c]
      }

      // Bordes Horizontales
      for (let r = 0; r <= size; r++) {
        for (let c = 0; c < size; c++) {
          solutionH[r][c] = getVal(r - 1, c) !== getVal(r, c)
        }
      }

      // Bordes Verticales
      for (let r = 0; r < size; r++) {
        for (let c = 0; c <= size; c++) {
          solutionV[r][c] = getVal(r, c - 1) !== getVal(r, c)
        }
      }

      break
    }
  }

  // Si fallara por completo la generación aleatoria (caso de seguridad extremo), creamos un cuadrado 2x2 centrado
  if (solutionH.length === 0) {
    solutionH = Array.from({ length: size + 1 }, () => Array(size).fill(false))
    solutionV = Array.from({ length: size }, () => Array(size + 1).fill(false))
    selected = Array.from({ length: size }, () => Array(size).fill(false))
    
    const mid = Math.floor(size / 2) - 1
    selected[mid][mid] = true
    selected[mid][mid+1] = true
    selected[mid+1][mid] = true
    selected[mid+1][mid+1] = true

    const getVal = (r: number, c: number) => {
      if (r < 0 || r >= size || c < 0 || c >= size) return false
      return selected[r][c]
    }

    for (let r = 0; r <= size; r++) {
      for (let c = 0; c < size; c++) {
        solutionH[r][c] = getVal(r - 1, c) !== getVal(r, c)
      }
    }
    for (let r = 0; r < size; r++) {
      for (let c = 0; c <= size; c++) {
        solutionV[r][c] = getVal(r, c - 1) !== getVal(r, c)
      }
    }
  }

  // Generar pistas numéricas e implementar el thinning
  const cells: Cell[][] = []
  
  // Factores de conservación de pistas según dificultad
  let revealProbability = 0.55
  if (difficulty === 'easy') revealProbability = 0.65
  if (difficulty === 'medium') revealProbability = 0.50
  if (difficulty === 'hard') revealProbability = 0.38
  if (difficulty === 'expert') revealProbability = 0.26

  for (let r = 0; r < size; r++) {
    const rowCells: Cell[] = []
    for (let c = 0; c < size; c++) {
      // Contar bordes solución de la celda
      const activeEdges =
        (solutionH[r][c] ? 1 : 0) +
        (solutionH[r + 1][c] ? 1 : 0) +
        (solutionV[r][c] ? 1 : 0) +
        (solutionV[r][c + 1] ? 1 : 0)

      // Thinning inteligente: los ceros y treses son esenciales, los mostramos casi siempre
      let keep = Math.random() < revealProbability
      if (activeEdges === 0 || activeEdges === 3) {
        keep = Math.random() < (difficulty === 'expert' ? 0.70 : 0.90)
      }

      rowCells.push({
        row: r,
        col: c,
        clue: keep ? activeEdges : null,
      })
    }
    cells.push(rowCells)
  }

  return {
    id: `sl-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    gridSize: size,
    cells,
    solutionEdges: {
      h: solutionH,
      v: solutionV,
    },
  }
}
