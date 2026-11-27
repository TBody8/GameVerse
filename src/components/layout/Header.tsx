import LanguageSelector from '@/components/ui/LanguageSelector'
import { playTick } from '@/utils/audio'
import { useLocation } from 'wouter'
import { usePageTransition } from './PageTransitionWrapper'
import { gameRegistry } from '@/games/registry'

export default function Header() {
  const [location] = useLocation()
  const { navigateWithTransition } = usePageTransition()

  const handleLogoClick = (e: React.MouseEvent) => {
    e.preventDefault()
    playTick()

    // Si estamos dentro de un juego válido y disponible, despachamos el evento para que decida si muestra el modal
    if (location.startsWith('/game/')) {
      const gameId = location.slice('/game/'.length).split('/')[0]
      if (gameId && gameRegistry[gameId]?.available === true) {
        window.dispatchEvent(new CustomEvent('request-game-exit'))
        return
      }
    }

    navigateWithTransition('/')
  }

  return (
    <header
      style={{
        borderBottom: '1px solid var(--color-border)',
        backgroundColor: 'var(--color-surface)',
        position: 'relative',
      }}
    >
      <div className="handheld-header-inner">
        <a
          href="/"
          onClick={handleLogoClick}
          style={{
            fontSize: 'var(--text-xl)',
            fontWeight: 700,
            letterSpacing: 'var(--tracking-tighter)',
            color: 'var(--color-text-primary)',
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            textShadow: 'var(--shadow-neon-text)',
            textDecoration: 'none',
            cursor: 'pointer',
          }}
        >
          <span
            className="breathing-dot"
            style={{ color: 'var(--color-accent-hover)', filter: 'drop-shadow(0 0 4px var(--color-accent))' }}
          >
            ●
          </span>
          <span className="logo-text">GameVerse</span>
        </a>

        <LanguageSelector />
      </div>
    </header>
  )
}
