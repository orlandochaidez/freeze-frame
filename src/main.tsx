import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './ui/styles.css'
import { useGame } from './game/store'
import { rt } from './game/runtime'
import { actions } from './game/actions'

// Small test/debug hook (used by the automated Playwright checks).
;(window as any).__ff = { useGame, rt, actions }

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
