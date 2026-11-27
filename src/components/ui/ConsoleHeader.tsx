import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import ScrambleText from './ScrambleText'
import { t } from '@lingui/macro'

export default function ConsoleHeader() {
  const [stage, setStage] = useState<'scramble' | 'blink' | 'collapse' | 'done'>('scramble')

  const containerRef = useRef<HTMLHeadingElement>(null)
  const prefixGroupRef = useRef<HTMLSpanElement>(null)
  const sysLoadTextRef = useRef<HTMLSpanElement>(null)
  const slashTextRef = useRef<HTMLSpanElement>(null)

  const seleccionarCartuchoText = t`SELECCIONAR CARTUCHO`

  useEffect(() => {
    if (stage === 'blink') {
      const ctx = gsap.context(() => {
        if (sysLoadTextRef.current) {
          gsap.fromTo(
            sysLoadTextRef.current,
            { opacity: 0.3 },
            {
              opacity: 1,
              duration: 0.6,
              repeat: -1,
              yoyo: true,
              ease: 'sine.inOut',
            }
          )
        }
      }, containerRef)

      const timer = setTimeout(() => {
        setStage('collapse')
      }, 2500)

      return () => {
        clearTimeout(timer)
        ctx.revert()
      }
    }

    if (stage === 'collapse') {
      const ctx = gsap.context(() => {
        const tl = gsap.timeline({
          onComplete: () => {
            setStage('done')
          },
        })

        const targets = [sysLoadTextRef.current, slashTextRef.current].filter(Boolean)
        if (targets.length > 0) {
          tl.to(targets, {
            opacity: 0,
            x: -16,
            duration: 0.35,
            stagger: 0.05,
            ease: 'power3.in',
          })
        }

        if (prefixGroupRef.current) {
          tl.to(
            prefixGroupRef.current,
            {
              scaleX: 0,
              opacity: 0,
              transformOrigin: 'left center',
              duration: 0.45,
              ease: 'power4.inOut',
            },
            '-=0.2'
          )
        }
      }, containerRef)

      return () => {
        ctx.revert()
      }
    }
  }, [stage])

  return (
    <h1
      ref={containerRef}
      className="neon-header-display"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'center',
        rowGap: '4px',
        width: '100%',
        overflow: 'hidden',
        lineHeight: 1.15,
        textAlign: 'center',
      }}
    >
      <span style={{ marginInlineEnd: 'var(--space-2)', userSelect: 'none' }} aria-hidden="true">◀</span>

      {stage !== 'done' && (
        <span
          ref={prefixGroupRef}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            flexShrink: 0,
            overflow: 'hidden',
            whiteSpace: 'nowrap',
            marginInlineEnd: 'var(--space-2)',
          }}
        >
          {stage === 'scramble' ? (
            <ScrambleText text="SYS.LOAD //" duration={500} delay={100} />
          ) : (
            <>
              <span ref={sysLoadTextRef}>SYS.LOAD</span>
              <span ref={slashTextRef} style={{ marginInlineStart: 'var(--space-2)' }}>
                //
              </span>
            </>
          )}
        </span>
      )}

      <span>
        {stage === 'scramble' ? (
          <ScrambleText
            text={seleccionarCartuchoText}
            duration={900}
            delay={200}
            onComplete={() => setStage('blink')}
          />
        ) : (
          seleccionarCartuchoText
        )}
      </span>

      <span style={{ marginInlineStart: 'var(--space-2)', userSelect: 'none' }}>▶</span>
    </h1>
  )
}
