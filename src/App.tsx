import { useState } from 'react'
import { Scene } from './components/Scene'
import { Overlay } from './ui/Overlay'

export default function App() {
  const [ready, setReady] = useState(false)
  return (
    <>
      <Scene onReady={() => setReady(true)} />
      <Overlay ready={ready} />
    </>
  )
}
