import { useEffect, useState } from 'react'

interface BatteryManager extends EventTarget {
  readonly charging: boolean
  readonly chargingTime: number
  readonly dischargingTime: number
  readonly level: number
}

interface NavigatorWithBattery extends Navigator {
  getBattery?: () => Promise<BatteryManager>
}

interface BatteryState {
  level: string // '85' si hay datos reales, '' si no
  isSupported: boolean
  isCharging: boolean | null
}

export function useBattery(): BatteryState {
  const [state, setState] = useState<BatteryState>({
    level: '',
    isSupported: false,
    isCharging: null,
  })

  useEffect(() => {
    let isMounted = true
    let batteryInstance: BatteryManager | null = null
    let handleUpdate: (() => void) | null = null

    const updateBatteryInfo = (battery: BatteryManager) => {
      if (!isMounted) return
      setState({
        level: `${Math.round(battery.level * 100)}`,
        isSupported: true,
        isCharging: battery.charging ?? null,
      })
    }

    const nav = navigator as NavigatorWithBattery
    if (typeof nav.getBattery === 'function') {
      nav
        .getBattery()
        .then((battery) => {
          if (!isMounted) return
          batteryInstance = battery
          handleUpdate = () => updateBatteryInfo(battery)
          updateBatteryInfo(battery)

          battery.addEventListener('levelchange', handleUpdate)
          battery.addEventListener('chargingchange', handleUpdate)
        })
        .catch(() => {
          if (!isMounted) return
          // API existe pero el navegador la bloqueó (política de privacidad)
          setState({ level: '', isSupported: false, isCharging: null })
        })
    }

    return () => {
      isMounted = false
      if (batteryInstance && handleUpdate) {
        batteryInstance.removeEventListener('levelchange', handleUpdate)
        batteryInstance.removeEventListener('chargingchange', handleUpdate)
      }
    }
  }, [])

  return state
}
