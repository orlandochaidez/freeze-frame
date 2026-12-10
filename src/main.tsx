import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './ui/styles.css'
import { useGame, isUnlocked } from './game/store'
import { CHALLENGES } from './game/challenges'
import { rt } from './game/runtime'
import { actions } from './game/actions'

// Small test/debug hook (used by the automated Playwright checks).
;(window as any).__ff = { useGame, rt, actions, CHALLENGES, isUnlocked }

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
