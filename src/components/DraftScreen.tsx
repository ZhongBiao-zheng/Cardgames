import { useState, useEffect } from 'react'
import { GENERALS, ALL_GENERAL_IDS } from '../engine/generals'
import { shuffle } from '../engine/CardDeck'
import type { GeneralId, General } from '../engine/types'
import { ROLE_LABEL, SKILL_TYPE_LABEL } from './detailMeta'
import styles from './DraftScreen.module.css'

interface Props {
  onComplete: (playerGenerals: GeneralId[], opponentGenerals: GeneralId[]) => void
  playerGoesFirst: boolean
}

// 1-2-2-1: lord picks 1, spy picks 2, lord picks 2, spy picks 1
// playerGoesFirst=true means player is spy → AI is lord → AI picks first
// playerGoesFirst=false means player is lord → player picks first
function buildPickOrder(playerGoesFirst: boolean): { who: 'player' | 'ai'; count: number }[] {
  if (playerGoesFirst) {
    // AI = lord (picks first), player = spy
    return [
      { who: 'ai', count: 1 },
      { who: 'player', count: 2 },
      { who: 'ai', count: 2 },
      { who: 'player', count: 1 },
    ]
  } else {
    // Player = lord (picks first), AI = spy
    return [
      { who: 'player', count: 1 },
      { who: 'ai', count: 2 },
      { who: 'player', count: 2 },
      { who: 'ai', count: 1 },
    ]
  }
}

export default function DraftScreen({ onComplete, playerGoesFirst }: Props) {
  const [allIds] = useState<GeneralId[]>(() => shuffle([...ALL_GENERAL_IDS]) as GeneralId[])
  const [playerPrivate] = useState<GeneralId[]>(() => allIds.slice(0, 2))
  const [aiPrivate] = useState<GeneralId[]>(() => allIds.slice(2, 4))
  const [publicPool] = useState<GeneralId[]>(() => allIds.slice(4, 10))
  const [faceDownIndices] = useState<Set<number>>(() => new Set([4, 5]))
  const [revealed, setRevealed] = useState<Set<GeneralId>>(new Set())
  const [PICK_ORDER] = useState(() => buildPickOrder(playerGoesFirst))

  const [playerPicked, setPlayerPicked] = useState<GeneralId[]>([])
  const [aiPicked, setAiPicked] = useState<GeneralId[]>([])
  const [pickStepIndex, setPickStepIndex] = useState(0)
  const [selected, setSelected] = useState<GeneralId[]>([])

  const [orderPhase, setOrderPhase] = useState(false)
  const [playerOrder, setPlayerOrder] = useState<GeneralId[]>([])
  const [dragIdx, setDragIdx] = useState<number | null>(null)

  // Detail panel: which general is focused
  const [focusedId, setFocusedId] = useState<GeneralId | null>(null)

  const currentStep = PICK_ORDER[pickStepIndex]
  const allPicked = [...playerPicked, ...aiPicked]
  const isDraftDone = pickStepIndex >= PICK_ORDER.length
  const availablePublic = publicPool.filter(id => !allPicked.includes(id))

  // AI auto-picks from public pool + its private cards
  useEffect(() => {
    if (!currentStep || currentStep.who !== 'ai') return
    const available = [...publicPool, ...aiPrivate].filter(id => !allPicked.includes(id))
    const picks = available.slice(0, currentStep.count)
    const timer = setTimeout(() => {
      setRevealed(prev => {
        const next = new Set(prev)
        picks.forEach(id => next.add(id))
        return next
      })
      const newAiPicked = [...aiPicked, ...picks]
      setAiPicked(newAiPicked)
      const nextStepIndex = pickStepIndex + 1
      setPickStepIndex(nextStepIndex)
      // Auto-enter order phase if AI was the last to pick
      if (nextStepIndex >= PICK_ORDER.length) {
        const allPlayerGenerals = [...playerPrivate, ...playerPicked]
        setPlayerOrder(allPlayerGenerals)
        setOrderPhase(true)
      }
    }, 700)
    return () => clearTimeout(timer)
  }, [pickStepIndex]) // eslint-disable-line react-hooks/exhaustive-deps

  function isFaceDown(id: GeneralId, poolIdx: number): boolean {
    return faceDownIndices.has(poolIdx) && !revealed.has(id) && !allPicked.includes(id)
  }

  function toggleSelect(id: GeneralId) {
    if (!currentStep || currentStep.who !== 'player') return
    if (allPicked.includes(id)) return
    if (selected.includes(id)) {
      setSelected(prev => prev.filter(x => x !== id))
    } else if (selected.length < currentStep.count) {
      setSelected(prev => [...prev, id])
    }
  }

  function applyPlayerPick(picks: GeneralId[]) {
    if (!currentStep || picks.length !== currentStep.count) return
    // Reveal any face-down cards that were selected
    setRevealed(prev => {
      const next = new Set(prev)
      picks.forEach(id => next.add(id))
      return next
    })
    const newPicked = [...playerPicked, ...picks]
    setPlayerPicked(newPicked)
    setSelected([])
    const nextStepIndex = pickStepIndex + 1
    setPickStepIndex(nextStepIndex)
    // Auto-enter order phase when all picks done
    if (nextStepIndex >= PICK_ORDER.length) {
      const allPlayerGenerals = [...playerPrivate, ...newPicked]
      setPlayerOrder(allPlayerGenerals)
      setOrderPhase(true)
    }
  }

  function confirmPick() {
    if (!currentStep || selected.length !== currentStep.count) return
    applyPlayerPick(selected)
  }

  useEffect(() => {
    if (!currentStep || currentStep.who !== 'player' || orderPhase) return
    if (currentStep.count !== 1 || availablePublic.length !== 1 || selected.length > 0) return
    const forcedPick = availablePublic[0]
    const timer = setTimeout(() => applyPlayerPick([forcedPick]), 350)
    return () => clearTimeout(timer)
  }, [availablePublic, currentStep, orderPhase, selected.length]) // eslint-disable-line react-hooks/exhaustive-deps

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
    const aiChosen = [...aiPrivate, ...aiPicked].slice(0, 3) as GeneralId[]
    onComplete(chosen, aiChosen)
  }

  const focusedGeneral: General | null = focusedId ? GENERALS[focusedId] : null
  const currentRoleLabel = playerGoesFirst ? '内奸' : '主公'
  const playerRoleHint = playerGoesFirst ? '先手出牌' : '先选武将'
  const enemyRoleHint = playerGoesFirst ? '先选武将' : '先手出牌'
  const instructionText = orderPhase
    ? '拖动排序，前3名出场。'
    : !currentStep
    ? '选将即将结束。'
    : currentStep.who === 'ai'
    ? `对手选 ${currentStep.count} 张。`
    : currentStep.count === 1 && availablePublic.length === 1
    ? `你是${currentRoleLabel}，最后1张自动加入武将库。`
    : `你是${currentRoleLabel}，选择 ${currentStep.count} 张加入武将库。`

  return (
    <div className={styles.wrapper}>
      {/* Left: draft area */}
      <div className={styles.container}>
        <div className={styles.headerBlock}>
          <div className={styles.eyebrow}>Draft</div>
          <h1 className={styles.title}>选将</h1>
          <div className={styles.identities}>
            <div className={[styles.identityCard, !playerGoesFirst ? styles.identityActive : '', styles.lordCard].join(' ')}>
              <div className={styles.identitySide}>{playerGoesFirst ? '对手' : '你'}</div>
              <div className={styles.identityRole}>主公</div>
              <div className={styles.identityHint}>{playerGoesFirst ? enemyRoleHint : playerRoleHint}</div>
            </div>
            <div className={[styles.identityCard, playerGoesFirst ? styles.identityActive : '', styles.spyCard].join(' ')}>
              <div className={styles.identitySide}>{playerGoesFirst ? '你' : '对手'}</div>
              <div className={styles.identityRole}>内奸</div>
              <div className={styles.identityHint}>{playerGoesFirst ? playerRoleHint : enemyRoleHint}</div>
            </div>
          </div>
        </div>

        <div className={styles.guideBanner}>
          <div className={styles.guideTitle}>{orderPhase ? '步骤 2 · 排阵' : '步骤 1 · 选将'}</div>
          <div className={styles.guideText}>{instructionText}</div>
        </div>

        {/* Public pool */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>公共武将池</h2>
          <div className={styles.pool}>
            {publicPool.map((id, idx) => {
              const isDown = isFaceDown(id, idx)
              const general = GENERALS[id]
              const picked = allPicked.includes(id)
              const isSelected = selected.includes(id)
              const canSelect = !orderPhase && currentStep?.who === 'player' && !picked

              return (
                <div
                  key={id}
                  className={[
                    styles.generalCard,
                    isDown ? styles.faceDown : '',
                    picked ? styles.picked : '',
                    isSelected ? styles.selectedCard : '',
                    canSelect ? styles.selectable : '',
                    focusedId === id ? styles.focused : '',
                  ].join(' ')}
                  onClick={() => {
                    if (canSelect) toggleSelect(id)
                    if (!isDown) setFocusedId(id === focusedId ? null : id)
                  }}
                  onMouseEnter={() => !isDown && setFocusedId(id)}
                >
                  {isDown ? (
                    <>
                      <span className={styles.unknown}>?</span>
                      {canSelect && (
                        <span className={styles.faceDownHint}>点击选择（翻面）</span>
                      )}
                    </>
                  ) : (
                    <>
                      <div className={styles.genName}>{general.name}</div>
                      <div className={styles.genRole}>{ROLE_LABEL[general.role]}</div>
                      <div className={styles.genHp}>♥ {general.maxHp}</div>
                      <div className={styles.genSkills}>
                        {general.skills.map(s => s.name).join(' · ')}
                      </div>
                      {picked && (
                        <div className={styles.pickedBy}>
                          {playerPicked.includes(id) ? '你选' : '对手'}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )
            })}
          </div>
        </section>

        {/* 武将库 — shows all player generals (private + picked), draggable for order */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>
            我的武将库（{playerPrivate.length + playerPicked.length}）
            {orderPhase && ' · 前3名出场'}
          </h2>
          <div className={styles.pool}>
            {(orderPhase ? playerOrder : [...playerPrivate, ...playerPicked]).map((id, idx) => {
              const general = GENERALS[id]
              const isOrderActive = orderPhase && idx < 3
              return (
                <div
                  key={id}
                  className={[
                    styles.generalCard,
                    styles.privateCard,
                    orderPhase ? styles.selectable : '',
                    orderPhase && isOrderActive ? styles.selectedCard : '',
                    dragIdx === idx && orderPhase ? styles.dragging : '',
                    focusedId === id ? styles.focused : '',
                  ].join(' ')}
                  draggable={orderPhase}
                  onDragStart={() => orderPhase && setDragIdx(idx)}
                  onDragOver={e => orderPhase && e.preventDefault()}
                  onDrop={() => {
                    if (orderPhase && dragIdx !== null && dragIdx !== idx) moveOrder(dragIdx, idx)
                    setDragIdx(null)
                  }}
                  onClick={() => setFocusedId(id === focusedId ? null : id)}
                  onMouseEnter={() => setFocusedId(id)}
                >
                  {orderPhase && (
                    <div className={styles.orderNum}>
                      {idx < 3 ? `#${idx + 1} 出场` : '备选'}
                    </div>
                  )}
                  <div className={styles.genName}>{general.name}</div>
                  <div className={styles.genRole}>{ROLE_LABEL[general.role]}</div>
                  <div className={styles.genHp}>♥ {general.maxHp}</div>
                  <div className={styles.genSkills}>
                    {general.skills.map(s => s.name).join(' · ')}
                  </div>
                  {!orderPhase && playerPrivate.includes(id) && (
                    <div className={styles.pickedBy}>私有</div>
                  )}
                  {!orderPhase && playerPicked.includes(id) && (
                    <div className={styles.pickedBy}>已选</div>
                  )}
                </div>
              )
            })}
          </div>
        </section>

        {/* Status & actions */}
        {!isDraftDone && !orderPhase && (
          <div className={styles.actionBar}>
            {currentStep?.who === 'ai' ? (
              <p className={styles.status}>对手选将中…</p>
            ) : (
              <>
                <p className={styles.status}>
                  选择 {currentStep?.count} 张
                  （{selected.length}/{currentStep?.count}）
                </p>
                <button
                  className={styles.btn}
                  disabled={selected.length !== currentStep?.count}
                  onClick={confirmPick}
                >
                  确定
                </button>
              </>
            )}
          </div>
        )}

        {/* Order phase confirm */}
        {orderPhase && (
          <div className={styles.actionBar}>
            <p className={styles.status}>拖动排序，前3名出场。</p>
            <button className={styles.btn} onClick={confirmOrder}>
              进入对局
            </button>
          </div>
        )}
      </div>

      {/* Right: detail panel */}
      <div className={styles.detailPanel}>
        {focusedGeneral ? (
          <div className={styles.detailContent}>
            <div className={styles.detailName}>{focusedGeneral.name}</div>
            <div className={styles.detailMeta}>
              <span className={styles.detailRole}>{ROLE_LABEL[focusedGeneral.role]}</span>
              <span className={styles.detailHp}>体力上限 ♥ {focusedGeneral.maxHp}</span>
            </div>
            <div className={styles.detailSkills}>
              {focusedGeneral.skills.map(skill => (
                <div key={skill.id} className={styles.skillEntry}>
                  <div className={styles.skillHeader}>
                    <span className={styles.skillName}>{skill.name}</span>
                    <span className={styles.skillType}>{SKILL_TYPE_LABEL[skill.type]}</span>
                  </div>
                  <div className={styles.skillDesc}>{skill.description}</div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className={styles.detailEmpty}>
            悬停或点选武将<br />查看详情
          </div>
        )}
      </div>
    </div>
  )
}
