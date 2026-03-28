import { useState } from 'react'
import { createActor } from 'xstate'
import { gameMachine } from './engine/GameMachine'
import HomeScreen from './components/HomeScreen'
import ModeSelectScreen from './components/ModeSelectScreen'
import DraftScreen from './components/DraftScreen'
import GameBoard from './components/GameBoard'
import IdentityReveal from './components/IdentityReveal'
import type { GeneralId } from './engine/types'

type AppState = 'home' | 'mode' | 'identity' | 'draft' | 'game'
type GameMode = '1v1' | null

export default function App() {
  const [appState, setAppState] = useState<AppState>('home')
  const [gameMode, setGameMode] = useState<GameMode>(null)
  // playerGoesFirst: true = player is spy (goes first), false = player is lord (AI goes first)
  const [playerGoesFirst, setPlayerGoesFirst] = useState(true)
  const [actor] = useState(() => createActor(gameMachine))

  function handleStart() {
    setAppState('mode')
  }

  function handleModeSelect() {
    setGameMode('1v1')
    setAppState('identity')
  }

  function handleIdentityDone(goesFirst: boolean) {
    setPlayerGoesFirst(goesFirst)
    setAppState('draft')
  }

  function handleDraftComplete(playerGenerals: GeneralId[], opponentGenerals: GeneralId[]) {
    actor.start()
    actor.send({
      type: 'START_GAME',
      playerGenerals,
      opponentGenerals,
      playerGoesFirst,
    })
    setAppState('game')
  }

  return (
    <div style={{ minHeight: '100vh' }}>
      {appState === 'home' && (
        <HomeScreen onStart={handleStart} />
      )}
      {appState === 'mode' && (
        <ModeSelectScreen
          onBack={() => setAppState('home')}
          onSelectMode={handleModeSelect}
        />
      )}
      {appState === 'identity' && (
        <IdentityReveal onDone={handleIdentityDone} />
      )}
      {appState === 'draft' && (
        <DraftScreen onComplete={handleDraftComplete} playerGoesFirst={playerGoesFirst} />
      )}
      {appState === 'game' && (
        <GameBoard actor={actor} key={gameMode ?? 'default'} />
      )}
    </div>
  )
}
