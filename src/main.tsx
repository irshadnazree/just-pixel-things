import '@irshadnazree/just-things-ui/styles.css'
import './index.css'
import { ToastProvider } from '@irshadnazree/just-things-ui'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { initWorkspacePersistence } from './features/editor/storage.ts'
import { Router } from './Router.tsx'

initWorkspacePersistence()

const root = document.getElementById('root')
if (!root) {
  throw new Error('Missing #root element')
}

createRoot(root).render(
  <StrictMode>
    <ToastProvider>
      <Router />
    </ToastProvider>
  </StrictMode>,
)
