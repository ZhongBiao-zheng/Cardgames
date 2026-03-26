import { useState, useEffect } from 'react'
import { GENERALS, ALL_GENERAL_IDS } from '../engine/generals'
import { shuffle } from '../engine/CardDeck'
import type { GeneralId } from '../engine/types'
import styles from './DraftScreen.module.css'

interface Props {
  onComplete: (playerGenerals: GeneralId[], opponentGenerals: GeneralId[]) => void
}

type DraftStep = 'lord1' | 'spy2' | 'lord2' | 'spy1' | 'order'

// 1-2-2-1 order: lord picks 1, spy picks 2, lord picks 2, spy picks 1
// Player = spy (goes first in battle), AI = lord
const PICK_ORDER: { who: 'player' | 'ai'; count: number; step: DraftStep }[] = [
  { who: 'ai', count: 1, step: 'lord1' },
  { who: 'player', count: 2, step: 'spy2' },
  { who: 'ai', count: 2, step: 'lord2' },
  { who: 'player', count: 1, step: 'spy1' },
]

export default function DraftScreen({ onComplete }: Props) {
  // Deal cards
  const [allIds] = useState<GeneralId[]>(() => shuffle([...ALL_GENERAL_IDS]) as GeneralId[])
  const [playerPrivate] = useState<GeneralId[]>(() => allIds.slice(0, 2))
  const [aiPrivate] = useState<GeneralId[]>(() => allIds.slice(2, 4))
  const [publicPool] = useState<GeneralId[]>(() => allIds.slice(4, 10))
  const [faceDownIndices] = useState<number[]>(() => [4, 5]) // last 2 are face-down

  const [playerPicked, setPlayerPicked] = useState<GeneralId[]>([])
  const [aiPicked, setAiPicked] = useState<GeneralId[]>([])
  const [pickStepIndex, setPickStepIndex] = useState(0)
  const [selected, setSelected] = useState<GeneralId[]>([])
  const [playerOrder, setPlayerOrder] = useState<GeneralId[]>([])
  const [orderPhase, setOrderPhase] = useState(false)
  const [dragIdx, setDragIdx] = useState<number | null>(null)

  const currentStep = PICK_ORDER[pickStepIndex]
  const allPicked = [...playerPicked, ...aiPicked]

  // AI auto-picks
  useEffect(() => {
    if (!currentStep || currentStep.who !== 'ai') return
    const available = [...publicPool, ...aiPrivate].filter(id => !allPicked.includes(id))
    const picks = available.slice(0, currentStep.count)
    const timer = setTimeout(() => {
      setAiPicked(prev => [...prev, ...picks])
      setPickStepIndex(i => i + 1)
    }, 600)
    return () => clearTimeout(timer)
  }, [pickStepIndex]) // eslint-disable-line react-hooks/exhaustive-deps

  function isAvailable(id: GeneralId): boolean {
    return !allPicked.includes(id)
  }

  function toggleSelect(id: GeneralId) {
    if (!currentStep || currentStep.who !== 'player') return
    if (!isAvailable(id)) return
    if (selected.includes(id)) {
      setSelected(prev => prev.filter(x => x !== id))
    } else if (selected.length < currentStep.count) {
      setSelected(prev => [...prev, id])
    }
  }

  function confirmPick() {
    if (selected.length !== currentStep.count) return
    setPlayerPicked(prev => [...prev, ...selected])
    setSelected([])
    setPickStepIndex(i => i + 1)
  }

  function startOrderPhase() {
    const allPlayerGenerals = [...playerPicked, ...playerPrivate]
    setPlayerOrder(allPlayerGenerals.slice(0, 4))
    setOrderPhase(true)
  }

  function moveOrder(from: number, to: number) {
    setPlayerOrder(prev => {
      const arr = [...prev]
      const [item] = arr.splice(from, 1)
      arr.splice(to, 0, item)
      return arr
    })
  }

  function confirmOrder() {
    const chosen = playerOrder.slice(0, 3)
    const aiChosen = [...aiPicked, ...aiPrivate].slice(0, 3) as GeneralId[]
    onComplete(chosen, aiChosen)
  }

  const isDraftDone = pickStepIndex >= PICK_ORDER.length

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>三国杀 1v1 — 选将阶段</h1>

      <div className={styles.identities}>
        <span className={styles.lord}>AI · 主公（先选）</span>
        <span className={styles.spy}>你 · 内奸（先手）</span>
      </div>

      {/* Public pool */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>公共武将池（6张）</h2>
        <div className={styles.pool}>
          {publicPool.map((id, idx) => {
            const isFaceDown = faceDownIndices.includes(idx) && !allPicked.includes(id)
            const general = GENERALS[id]
            const picked = allPicked.includes(id)
            const isSelected = selected.includes(id)
            const canSelect = currentStep?.who === 'player' && isAvailable(id) && !orderPhase

            return (
              <div
                key={id}
                className={[
                  styles.generalCard,
                  isFaceDown ? styles.faceDown : '',
                  picked ? styles.picked : '',
                  isSelected ? styles.selectedCard : '',
                  canSelect && !isFaceDown ? styles.selectable : '',
                ].join(' ')}
                onClick={() => !isFaceDown && canSelect && toggleSelect(id)}
              >
                {isFaceDown ? (
                  <span className={styles.unknown}>?</span>
                ) : (
                  <>
                    <div className={styles.genName}>{general.name}</div>
                    <div className={styles.genRole}>{general.role}</div>
                    <div className={styles.genHp}>♥ {general.maxHp}</div>
                    <div className={styles.genSkills}>
                      {general.skills.map(s => s.name).join('·')}
                    </div>
                    {picked && (
                      <div className={styles.pickedBy}>
                        {playerPicked.includes(id) ? '你' : 'AI'}
                      </div>
                    )}
                  </>
                )}
              </div>
            )
          })}
        </div>
      </section>

      {/* Player private cards */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>你的私有武将（系统发放）</h2>
        <div className={styles.pool}>
          {playerPrivate.map(id => {
            const general = GENERALS[id]
            const picked = playerPicked.includes(id)
            const isSelected = selected.includes(id)
            const canSelect = currentStep?.who === 'player' && isAvailable(id) && !orderPhase

            return (
              <div
                key={id}
                className={[
                  styles.generalCard,
                  picked ? styles.picked : '',
                  isSelected ? styles.selectedCard : '',
                  canSelect ? styles.selectable : '',
                ].join(' ')}
                onClick={() => canSelect && toggleSelect(id)}
              >
                <div className={styles.genName}>{general.name}</div>
                <div className={styles.genRole}>{general.role}</div>
                <div className={styles.genHp}>♥ {general.maxHp}</div>
                <div className={styles.genSkills}>
                  {general.skills.map(s => s.name).join('·')}
                </div>
                {picked && <div className={styles.pickedBy}>已选</div>}
              </div>
            )
          })}
        </div>
      </section>

      {/* Status & actions */}
      {!isDraftDone && !orderPhase && (
        <div className={styles.actionBar}>
          {currentStep?.who === 'ai' ? (
            <p className={styles.status}>AI 正在选将…</p>
          ) : (
            <>
              <p className={styles.status}>
                {currentStep?.step === 'spy2' ? '请选择 2 名武将' : '请选择 1 名武将'}
                （已选 {selected.length}/{currentStep?.count}）
              </p>
              <button
                className={styles.btn}
                disabled={selected.length !== currentStep?.count}
                onClick={confirmPick}
              >
                确认选择
              </button>
            </>
          )}
        </div>
      )}

      {isDraftDone && !orderPhase && (
        <div className={styles.actionBar}>
          <p className={styles.status}>选将完毕！请安排出场顺序</p>
          <button className={styles.btn} onClick={startOrderPhase}>
            安排出场顺序
          </button>
        </div>
      )}

      {/* Order phase */}
      {orderPhase && (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>出场顺序（拖拽排序，对手不可见）</h2>
          <div className={styles.orderRow}>
            {playerOrder.map((id, idx) => {
              const general = GENERALS[id]
              return (
                <div
                  key={id}
                  className={[styles.orderCard, dragIdx === idx ? styles.dragging : ''].join(' ')}
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={e => { e.preventDefault() }}
                  onDrop={() => {
                    if (dragIdx !== null && dragIdx !== idx) moveOrder(dragIdx, idx)
                    setDragIdx(null)
                  }}
                >
                  <div className={styles.orderNum}>#{idx + 1}</div>
                  <div className={styles.genName}>{general.name}</div>
                  <div className={styles.genHp}>♥ {general.maxHp}</div>
                </div>
              )
            })}
          </div>
          <div className={styles.actionBar}>
            <p className={styles.status}>选择前 3 名武将的出场顺序</p>
            <button className={styles.btn} onClick={confirmOrder}>
              确认出场顺序，开始游戏！
            </button>
          </div>
        </section>
      )}
    </div>
  )
}
