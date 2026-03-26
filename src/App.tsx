import { useState } from 'react'
import { createActor } from 'xstate'
import { gameMachine } from './engine/GameMachine'
import DraftScreen from './components/DraftScreen'
import GameBoard from './components/GameBoard'
import type { GeneralId } from './engine/types'

type AppState = 'draft' | 'game'

export default function App() {
  const [appState, setAppState] = useState<AppState>('draft')
  const [actor] = useState(() => createActor(gameMachine))

  function handleDraftComplete(playerGenerals: GeneralId[], opponentGenerals: GeneralId[]) {
    actor.start()
    actor.send({ type: 'START_GAME', playerGenerals, opponentGenerals })
    setAppState('game')
  }

  return (
    <div style={{ minHeight: '100vh' }}>
      {appState === 'draft' && (
        <DraftScreen onComplete={handleDraftComplete} />
      )}
      {appState === 'game' && (
        <GameBoard actor={actor} />
      )}
    </div>
  )
}
