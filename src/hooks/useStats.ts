import { useState, useCallback, useEffect } from 'react'
import { getStats, saveStats, type GlobalStats } from '@/utils/storage'

function toLocalMidnight(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export function useStats() {
  const [stats, setStats] = useState<GlobalStats>(getStats)

  // Sincronizar stats en caso de que cambien en otra pestaña u otro componente
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'gameverse_stats') {
        setStats(getStats())
      }
    }
    // Para actualizaciones dentro de la misma pestaña usamos un evento custom
    const handleCustomChange = () => setStats(getStats())

    window.addEventListener('storage', handleStorageChange)
    window.addEventListener('gameverse-stats-updated', handleCustomChange)
    return () => {
      window.removeEventListener('storage', handleStorageChange)
      window.removeEventListener('gameverse-stats-updated', handleCustomChange)
    }
  }, [])

  const recordWin = useCallback((gameId: string, difficulty: string, time: number) => {
    const currentStats = getStats()

    // Calcular Racha (Streak) normalizando ambas fechas a medianoche local
    const todayMidnight = toLocalMidnight(new Date())
    const today = todayMidnight.toDateString()
    let newStreak = currentStats.streak

    if (currentStats.lastPlayDate) {
      const parsedLast = new Date(currentStats.lastPlayDate)
      if (!Number.isNaN(parsedLast.getTime())) {
        const lastMidnight = toLocalMidnight(parsedLast)
        const diffMs = todayMidnight.getTime() - lastMidnight.getTime()
        const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24))

        if (diffDays === 1) {
          newStreak = Math.max(currentStats.streak, 0) + 1
        } else if (diffDays > 1 || diffDays < 0) {
          newStreak = 1
        } else if (diffDays === 0 && newStreak === 0) {
          newStreak = 1
        }
      } else {
        newStreak = 1
      }
    } else {
      newStreak = 1
    }

    // Actualizar o crear objeto del juego
    const gameStat = currentStats.games[gameId] || { wins: 0, bestTime: {} }

    // Actualizar victoria y mejor tiempo
    const isBetterTime =
      gameStat.bestTime[difficulty] === undefined || time < gameStat.bestTime[difficulty]
    const updatedGameStat = {
      ...gameStat,
      wins: gameStat.wins + 1,
      bestTime: {
        ...gameStat.bestTime,
        [difficulty]: isBetterTime ? time : gameStat.bestTime[difficulty],
      },
    }

    const updatedStats: GlobalStats = {
      ...currentStats,
      totalWins: currentStats.totalWins + 1,
      streak: newStreak,
      lastPlayDate: today,
      games: {
        ...currentStats.games,
        [gameId]: updatedGameStat,
      },
    }

    saveStats(updatedStats)
    setStats(updatedStats)
    // Notificar a otros componentes
    window.dispatchEvent(new Event('gameverse-stats-updated'))
  }, [])

  return { stats, recordWin }
}
