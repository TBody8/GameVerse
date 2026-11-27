import { type Bridge as BridgeType, type Island } from '../logic/types'
import { useEffect, useRef, useLayoutEffect } from 'react'
import { gsap } from 'gsap'

interface BridgeProps {
  bridge: BridgeType
  islands: Island[]
  isInvalid: boolean
  errorHintStr?: string | false
  onClick?: () => void
}

export default function Bridge({ bridge, islands, isInvalid, errorHintStr = false, onClick }: BridgeProps) {
  const lineRef = useRef<SVGLineElement>(null)
  const line2Ref = useRef<SVGLineElement>(null)
  const diamondRef = useRef<SVGPolygonElement>(null)
  const gRef = useRef<SVGGElement>(null)

  const fIsl = islands.find(i => i.id === bridge.from)
  const tIsl = islands.find(i => i.id === bridge.to)

  const hasEndpoints = Boolean(fIsl && tIsl)
  const x1 = fIsl ? fIsl.pos.col * 60 + 30 : 0
  const y1 = fIsl ? fIsl.pos.row * 60 + 30 : 0
  const x2 = tIsl ? tIsl.pos.col * 60 + 30 : 0
  const y2 = tIsl ? tIsl.pos.row * 60 + 30 : 0

  const midX = (x1 + x2) / 2
  const midY = (y1 + y2) / 2

  const strokeColor = isInvalid ? 'var(--color-error)' : '#A65D37' // Mahogany Wood Color
  const glowColor = isInvalid ? 'rgba(239, 68, 68, 0.4)' : 'rgba(166, 93, 55, 0.4)'

  const isVert = bridge.isVertical
  const offset = 4

  const prevErrorRef = useRef(isInvalid || !!errorHintStr)
  const prevCountRef = useRef(0)

  useLayoutEffect(() => {
    if (!hasEndpoints) return

    const prevCount = prevCountRef.current
    prevCountRef.current = bridge.count

    const ctx = gsap.context(() => {
      // Animación cuando el puente pasa de 0 a 1
      if (prevCount === 0 && bridge.count >= 1 && lineRef.current) {
        const midXLocal = (x1 + x2) / 2
        const midYLocal = (y1 + y2) / 2

        gsap.fromTo(
          lineRef.current,
          {
            attr: {
              x1: midXLocal,
              y1: midYLocal,
              x2: midXLocal,
              y2: midYLocal,
            },
            opacity: 0,
          },
          {
            attr: { x1, y1, x2, y2 },
            opacity: 1,
            duration: 0.25,
            ease: 'back.out(1.4)',
          }
        )
      }

      // Animación cuando el puente pasa de 1 a 2
      if (prevCount === 1 && bridge.count === 2) {
        if (line2Ref.current) {
          gsap.fromTo(
            line2Ref.current,
            { opacity: 0, strokeWidth: 0 },
            { opacity: 1, strokeWidth: 2.5, duration: 0.2, ease: 'power2.out' }
          )
        }
        if (diamondRef.current) {
          gsap.fromTo(
            diamondRef.current,
            { scale: 0, opacity: 0 },
            { scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(2)', transformOrigin: 'center' }
          )
        }
      }
    })

    return () => ctx.revert()
  }, [hasEndpoints, bridge.count, x1, y1, x2, y2])

  useEffect(() => {
    if (!hasEndpoints) return

    const isError = isInvalid || !!errorHintStr
    const wasError = prevErrorRef.current
    prevErrorRef.current = isError

    const target = gRef.current || lineRef.current
    if (!target) return

    if (isError) {
      const tween = gsap.to(target, {
        opacity: 0.3,
        stroke: 'var(--color-error)',
        duration: 0.25,
        delay: 0.1,
        yoyo: true,
        repeat: 5,
        ease: 'power2.inOut',
        onComplete: () => {
          const currentTarget = gRef.current || lineRef.current
          if (currentTarget) {
            gsap.to(currentTarget, { stroke: strokeColor, opacity: 1, duration: 0.2 })
          }
        },
      })
      return () => {
        tween.kill()
      }
    } else if (!isError && wasError) {
      gsap.killTweensOf(target)
      gsap.set(target, { clearProps: 'stroke,opacity' })
    }
  }, [hasEndpoints, isInvalid, errorHintStr, strokeColor])

  if (!fIsl || !tIsl) {
    return null
  }

  const handleBridgeClick = (e: React.MouseEvent) => {
    if (!onClick) return
    e.stopPropagation()
    onClick()
  }

  if (bridge.count === 1) {
    return (
      <g onClick={handleBridgeClick} style={{ cursor: onClick ? 'pointer' : 'default' }}>
        <line
          ref={lineRef}
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke={strokeColor}
          strokeWidth="3"
          strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 4px ${glowColor})` }}
        />
        {onClick && (
          <line
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="transparent"
            strokeWidth="18"
          />
        )}
      </g>
    )
  }

  return (
    <g
      ref={gRef}
      onClick={handleBridgeClick}
      style={{ filter: `drop-shadow(0 0 4px ${glowColor})`, cursor: onClick ? 'pointer' : 'default' }}
    >
      <line
        ref={lineRef}
        x1={x1 + (isVert ? offset : 0)}
        y1={y1 + (isVert ? 0 : offset)}
        x2={x2 + (isVert ? offset : 0)}
        y2={y2 + (isVert ? 0 : offset)}
        stroke={strokeColor}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <line
        ref={line2Ref}
        x1={x1 - (isVert ? offset : 0)}
        y1={y1 - (isVert ? 0 : offset)}
        x2={x2 - (isVert ? offset : 0)}
        y2={y2 - (isVert ? 0 : offset)}
        stroke={strokeColor}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <polygon
        ref={diamondRef}
        points={`${midX},${midY - 5} ${midX + 5},${midY} ${midX},${midY + 5} ${midX - 5},${midY}`}
        fill="#081515"
        stroke="#A65D37"
        strokeWidth="1.5"
        style={{ filter: 'drop-shadow(0 0 3px rgba(166, 93, 55, 0.5))' }}
      />
      {onClick && (
        <line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke="transparent"
          strokeWidth="18"
        />
      )}
    </g>
  )
}
