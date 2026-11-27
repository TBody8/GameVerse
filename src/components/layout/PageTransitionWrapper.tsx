import { createContext, useContext, useState, useRef, useEffect, type ReactNode } from 'react'
import { useLocation } from 'wouter'
import { gsap } from 'gsap'
import { playSwooshSound } from '@/utils/audio'

interface TransitionContextProps {
  navigateWithTransition: (to: string) => void
  isTransitioning: boolean
}

const TransitionContext = createContext<TransitionContextProps | null>(null)

export function usePageTransition() {
  const context = useContext(TransitionContext)
  if (!context) throw new Error('usePageTransition must be used within a PageTransitionProvider')
  return context
}

interface PageTransitionProviderProps {
  children: ReactNode
}

export function PageTransitionProvider({ children }: PageTransitionProviderProps) {
  const [location, setLocation] = useLocation()
  const [isTransitioning, setIsTransitioning] = useState(false)
  const overlayRef = useRef<HTMLDivElement>(null)
  const timelineRef = useRef<gsap.core.Timeline | null>(null)
  const entryTweenRef = useRef<gsap.core.Tween | null>(null)
  const raf1Ref = useRef<number | null>(null)
  const raf2Ref = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      timelineRef.current?.kill()
      entryTweenRef.current?.kill()
      if (raf1Ref.current !== null) cancelAnimationFrame(raf1Ref.current)
      if (raf2Ref.current !== null) cancelAnimationFrame(raf2Ref.current)
      document.body.style.setProperty('--flicker-speed', '0.15s')
    }
  }, [])

  const navigateWithTransition = (to: string) => {
    if (isTransitioning || location === to) return

    const screen = document.querySelector('.handheld-bezel') as HTMLElement | null
    if (!screen) {
      setLocation(to)
      return
    }

    setIsTransitioning(true)

    // Reproducir swoosh de consola warp
    playSwooshSound()

    const overlay = overlayRef.current

    // Acelerar parpadeo de scanline CRT sutilmente de fondo
    document.body.style.setProperty('--flicker-speed', '0.04s')

    // Hardware acceleration hint (GPU-only properties)
    screen.style.willChange = 'transform, opacity'

    const isGoingBack = to === '/'

    // Configurar la escala de salida y entrada según la inercia del movimiento
    const exitScale = isGoingBack ? 0.88 : 1.15
    const entryStartScale = isGoingBack ? 0.94 : 1.05

    timelineRef.current?.kill()
    entryTweenRef.current?.kill()
    if (raf1Ref.current !== null) cancelAnimationFrame(raf1Ref.current)
    if (raf2Ref.current !== null) cancelAnimationFrame(raf2Ref.current)

    const tl = gsap.timeline({
      onComplete: () => {
        // Actualizar la ruta real de wouter
        setLocation(to)

        // Dar tiempo a React para montar la nueva ruta (evitar Jank)
        raf1Ref.current = requestAnimationFrame(() => {
          raf2Ref.current = requestAnimationFrame(() => {
            const newScreen = document.querySelector('.handheld-bezel') as HTMLElement | null
            if (!newScreen) {
              setIsTransitioning(false)
              document.body.style.setProperty('--flicker-speed', '0.15s')
              return
            }

            newScreen.style.willChange = 'transform, opacity'

            // Fase de llegada: GPU-only transform + opacity
            entryTweenRef.current = gsap.fromTo(
              newScreen,
              { scale: entryStartScale, opacity: 0 },
              {
                scale: 1,
                opacity: 1,
                duration: 0.4,
                ease: 'power2.out',
                clearProps: 'transform,opacity',
                onComplete: () => {
                  setIsTransitioning(false)
                  document.body.style.setProperty('--flicker-speed', '0.15s')
                  newScreen.style.willChange = 'auto'
                },
              }
            )
          })
        })
      },
    })

    timelineRef.current = tl

    // Animación de salida: compresión + zoom + opacity (solo GPU)
    tl.to(screen, {
      scale: isGoingBack ? 1.02 : 0.98,
      duration: 0.15,
      ease: 'power2.in',
    }).to(screen, {
      scale: exitScale,
      opacity: 0,
      duration: 0.35,
      ease: isGoingBack ? 'power3.inOut' : 'power3.in',
    })

    if (overlay) {
      tl.fromTo(
        overlay,
        { opacity: 0 },
        {
          opacity: 1,
          backgroundColor: 'rgba(5, 150, 105, 0.2)',
          duration: 0.18,
          yoyo: true,
          repeat: 1,
        },
        '-=0.28'
      )
    }
  }

  return (
    <TransitionContext.Provider value={{ navigateWithTransition, isTransitioning }}>
      {children}
      {/* Overlay para destellos esmeralda rápidos */}
      <div
        ref={overlayRef}
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'transparent',
          pointerEvents: 'none',
          zIndex: 99999,
          opacity: 0,
        }}
      />
    </TransitionContext.Provider>
  )
}
