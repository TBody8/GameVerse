import { t } from '@lingui/macro'

interface ControlPanelProps {
  flagsLeft: number
}

export default function ControlPanel({ flagsLeft }: ControlPanelProps) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        maxWidth: '380px',
        gap: 'var(--space-2)',
        marginTop: 'var(--space-1)',
      }}
    >
      {/* Marcador Nixie de Banderas / Minas restantes (Centrado y Premium) */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <span
          style={{
            fontSize: '10px',
            fontFamily: 'var(--font-sans)',
            color: 'var(--color-text-secondary)',
            textTransform: 'uppercase',
            letterSpacing: 'var(--tracking-wide)',
            fontWeight: 700,
            marginBottom: '4px',
          }}
        >
          {t`MINAS / BANDERAS`}
        </span>
        <div
          className="font-mono"
          style={{
            fontSize: 'var(--text-xl)',
            fontWeight: 700,
            color: 'var(--color-accent-text)',
            backgroundColor: '#0A0D0B',
            border: '2px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            padding: 'var(--space-2) var(--space-6)',
            minWidth: '80px',
            textAlign: 'center',
            boxShadow: 'var(--shadow-neon-glow)',
            textShadow: 'var(--shadow-neon-text)',
          }}
        >
          {flagsLeft}
        </div>
      </div>
    </div>
  )
}
