import EditorPage from './features/editor/EditorPage.tsx'
import NotFoundPage from './features/not-found/NotFoundPage.tsx'
import { isHomePath, usePathname } from './shared/lib/router.ts'

/** Top-level pathname router rendering the editor on `/` and the 404 page elsewhere. */
export function Router() {
  const pathname = usePathname()
  if (!isHomePath(pathname)) {
    return <NotFoundPage />
  }
  return <EditorPage />
}
