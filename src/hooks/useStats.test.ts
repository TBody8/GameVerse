import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useStats } from './useStats'
import { STATS_STORAGE_KEY } from '@/utils/storage'

function createMemoryStorage(): Storage {
  let store: Record<string, string> = {}
  return {
    get length() {
      return Object.keys(store).length
    },
    clear() {
      store = {}
    },
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null
    },
    key(index: number) {
      return Object.keys(store)[index] ?? null
    },
    removeItem(key: string) {
      delete store[key]
    },
    setItem(key: string, value: string) {
      store[key] = String(value)
    },
  }
}

describe('useStats streak calculation', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage())
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('does not increment streak for multiple wins on the same day', () => {
    vi.setSystemTime(new Date(2026, 4, 10, 9, 0, 0))
    const { result } = renderHook(() => useStats())

    act(() => {
      result.current.recordWin('sudoku', 'easy', 120)
    })
    expect(result.current.stats.streak).toBe(1)
    expect(result.current.stats.totalWins).toBe(1)

    // Later the same day (11 hours later)
    vi.setSystemTime(new Date(2026, 4, 10, 20, 30, 0))
    act(() => {
      result.current.recordWin('sudoku', 'easy', 95)
    })

    expect(result.current.stats.streak).toBe(1)
    expect(result.current.stats.totalWins).toBe(2)
    expect(result.current.stats.games.sudoku.bestTime.easy).toBe(95)
  })

  it('increments streak on consecutive calendar days', () => {
    vi.setSystemTime(new Date(2026, 4, 10, 23, 50, 0))
    const { result } = renderHook(() => useStats())

    act(() => {
      result.current.recordWin('kakuro', 'medium', 200)
    })
    expect(result.current.stats.streak).toBe(1)

    // Next calendar day (even just 20 minutes after midnight)
    vi.setSystemTime(new Date(2026, 4, 11, 0, 10, 0))
    act(() => {
      result.current.recordWin('kakuro', 'medium', 180)
    })
    expect(result.current.stats.streak).toBe(2)

    // Third consecutive day
    vi.setSystemTime(new Date(2026, 4, 12, 14, 0, 0))
    act(() => {
      result.current.recordWin('bridges', 'hard', 300)
    })
    expect(result.current.stats.streak).toBe(3)
    expect(result.current.stats.totalWins).toBe(3)
  })

  it('resets streak to 1 when one or more calendar days are skipped', () => {
    vi.setSystemTime(new Date(2026, 4, 10, 12, 0, 0))
    const { result } = renderHook(() => useStats())

    act(() => {
      result.current.recordWin('slitherlink', 'easy', 60)
    })
    expect(result.current.stats.streak).toBe(1)

    vi.setSystemTime(new Date(2026, 4, 11, 12, 0, 0))
    act(() => {
      result.current.recordWin('slitherlink', 'easy', 55)
    })
    expect(result.current.stats.streak).toBe(2)

    // Skip May 12, play on May 13
    vi.setSystemTime(new Date(2026, 4, 13, 8, 0, 0))
    act(() => {
      result.current.recordWin('slitherlink', 'easy', 50)
    })
    expect(result.current.stats.streak).toBe(1)
    expect(result.current.stats.totalWins).toBe(3)

    // Verify persisted in localStorage
    const saved = JSON.parse(localStorage.getItem(STATS_STORAGE_KEY) || '{}')
    expect(saved.streak).toBe(1)
  })
})
