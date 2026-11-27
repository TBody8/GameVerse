import { useState, useEffect, type ReactNode } from 'react'
import { I18nProvider as LinguiI18nProvider } from '@lingui/react'
import { i18n, initI18n, activateLocale, type Locale } from './config'

interface I18nProviderProps {
  children: ReactNode
}

export function I18nProvider({ children }: I18nProviderProps) {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let isMounted = true

    initI18n()
      .catch(() => activateLocale('es').catch(() => {}))
      .finally(() => {
        if (isMounted) setReady(true)
      })

    return () => {
      isMounted = false
    }
  }, [])

  if (!ready) {
    // Pantalla de carga mínima — usa el mismo fondo oscuro del tema
    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#060907',
        }}
      />
    )
  }

  return (
    <LinguiI18nProvider i18n={i18n}>
      {children}
    </LinguiI18nProvider>
  )
}

// Hook de conveniencia para cambiar idioma desde cualquier componente.
// Se suscribe a cambios de i18n para mantenerse sincronizado.
export function useLocale() {
  const [currentLocale, setCurrentLocale] = useState<Locale>(
    () => (i18n.locale as Locale) || 'es'
  )

  useEffect(() => {
    const handleChange = () => {
      const nextLocale = (i18n.locale as Locale) || 'es'
      setCurrentLocale((prev) => (prev !== nextLocale ? nextLocale : prev))
    }

    handleChange()
    i18n.on('change', handleChange)
    return () => {
      i18n.removeListener('change', handleChange)
    }
  }, [])

  const changeLocale = async (locale: Locale) => {
    await activateLocale(locale)
    setCurrentLocale(locale)
  }

  return { currentLocale, changeLocale }
}
