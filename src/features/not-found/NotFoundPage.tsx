import { Button, EmptyState, Surface } from '@irshadnazree/just-things-ui'

import { SiteHeader } from '../../shared/components/SiteHeader'
import { handleNavClick, usePathname } from '../../shared/lib/router'

/** Shown for any path that is not a known route. Cloudflare serves it from 404.html with a 404 status. */
export default function NotFoundPage() {
  const pathname = usePathname()
  return (
    <div className="app app--single">
      <SiteHeader badgeTitle="Everything runs locally in your browser" />
      <main className="main">
        <div className="empty">
          <Surface padding="none" className="empty-surface">
            <EmptyState
              titleAs="h1"
              icon={
                <svg
                  viewBox="0 0 48 48"
                  width="44"
                  height="44"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden
                >
                  <rect x="6" y="9" width="36" height="30" rx="3" />
                  <path d="M16 18h4v4h-4zM22 18h4v4h-4zM28 18h4v4h-4zM16 30h4v4h-4zM28 26h4v8h-4z" />
                </svg>
              }
              title="Page not found"
              description={
                <>
                  Nothing lives at <code className="jt-num">{pathname}</code>. Head back to the
                  editor.
                </>
              }
              actions={
                <Button
                  variant="primary"
                  render={<a href="/" onClick={(e) => handleNavClick(e, '/')} />}
                >
                  Back to editor
                </Button>
              }
            />
          </Surface>
        </div>
      </main>
    </div>
  )
}
