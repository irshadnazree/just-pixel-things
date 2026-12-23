import { AppHeader, AppHeaderBadge, ThemeToggle } from '@irshadnazree/just-things-ui'

import { handleNavClick } from '../lib/router'

type Route = '/'

/** The shared just pixel things header: wordmark home link, local-only badge, Editor link, Source and theme. */
export function SiteHeader({ current, badgeTitle }: { current?: Route; badgeTitle: string }) {
  return (
    <AppHeader
      className="topbar"
      app="pixel"
      homeRender={<a href="/" onClick={(e) => handleNavClick(e, '/')} />}
      badge={<AppHeaderBadge title={badgeTitle}>Runs locally</AppHeaderBadge>}
      nav={
        <a
          href="/"
          aria-current={current === '/' ? 'page' : undefined}
          onClick={(e) => handleNavClick(e, '/')}
        >
          Editor
        </a>
      }
      actions={
        <>
          <a
            href="https://github.com/irshadnazree/just-pixel-things"
            target="_blank"
            rel="noreferrer"
          >
            Source
          </a>
          <ThemeToggle />
        </>
      }
    />
  )
}
