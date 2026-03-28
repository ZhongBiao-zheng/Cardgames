import { useSelector } from '@xstate/react'
import type { ActorRefFrom } from 'xstate'
import { canNullifyPendingEffect, canUseHandOrEquipTrick } from '../engine/GameMachine'
import type { gameMachine } from '../engine/GameMachine'
import type { GameContext, Card, General } from '../engine/types'
import { GENERALS } from '../engine/generals'
import { aiDecide, aiRespond, aiChooseDiscard } from '../ai/AIPlayer'
import GeneralPortrait from './GeneralPortrait'
import HandCards from './HandCards'
import type { HandCardVisualState } from './HandCards'
import BattleLog from './BattleLog'
import GeneralDetail from './GeneralDetail'
import CardDetail from './CardDetail'
import TrickTargetPicker from './TrickTargetPicker'
import GuanxingPicker from './GuanxingPicker'
import HoverPreview from './HoverPreview'
import type { HoverPreviewData } from './HoverPreview'
import { getSuitColor, getSuitSymbol } from './detailMeta'
import styles from './GameBoard.module.css'
import { useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'

type GameActor = ActorRefFrom<typeof gameMachine>
const TURN_INTRO_MS = 1300
const AI_JUDGE_FLIP_MS = 900
const ENTRY_SKILL_MS = 2300
const ENTRY_SKILL_FOLLOWUP_DELAY_MS = 80

interface Props {
  actor: GameActor
}

export default function GameBoard({ actor }: Props) {
  const state = useSelector(actor, s => s)
  const ctx = state.context as GameContext
  const matches = (value: unknown) => (state as unknown as { matches: (match: unknown) => boolean }).matches(value)
  const aiThinking = useRef(false)

  const [focusedGeneral, setFocusedGeneral] = useState<General | null>(null)
  const [focusedCard, setFocusedCard] = useState<Card | null>(null)
  const [hoverPreview, setHoverPreview] = useState<HoverPreviewData | null>(null)
  const [pendingSkillId, setPendingSkillId] = useState<string | null>(null)
  const [showDiscardViewer, setShowDiscardViewer] = useState(false)
  const [zhangbaMode, setZhangbaMode] = useState(false)
  const [zhangbaCards, setZhangbaCards] = useState<Card[]>([])
  const [zhihengCards, setZhihengCards] = useState<Card[]>([])
  const [wushuangDodges, setWushuangDodges] = useState<Card[]>([])
  const [wushuangKills, setWushuangKills] = useState<Card[]>([])
  const [hitWho, setHitWho] = useState<'player' | 'opponent' | null>(null)
  const [turnIntro, setTurnIntro] = useState<{ text: string; isPlayer: boolean } | null>(null)
  const [entrySkillNeedsTurnIntro, setEntrySkillNeedsTurnIntro] = useState(false)
  const isGameOver = matches('gameOver')

  // Track HP to detect damage for shake animation
  const prevPlayerHp = useRef(ctx.player.currentHp)
  const prevOpponentHp = useRef(ctx.opponent.currentHp)
  useEffect(() => {
    if (ctx.player.currentHp < prevPlayerHp.current) {
      setHitWho('player')
      setTimeout(() => setHitWho(null), 500)
    }
    if (ctx.opponent.currentHp < prevOpponentHp.current) {
      setHitWho('opponent')
      setTimeout(() => setHitWho(null), 500)
    }
    prevPlayerHp.current = ctx.player.currentHp
    prevOpponentHp.current = ctx.opponent.currentHp
  }, [ctx.player.currentHp, ctx.opponent.currentHp])

  // Auto-clear entry skill announce after animation
  const [showEntrySkill, setShowEntrySkill] = useState<string | null>(null)
  useEffect(() => {
    if (!ctx.entrySkillAnnounce) return
    setShowEntrySkill(ctx.entrySkillAnnounce)
    setTurnIntro(null)
    setEntrySkillNeedsTurnIntro(true)
    actor.send({ type: 'CLEAR_ENTRY_SKILL' })
  }, [actor, ctx.entrySkillAnnounce])

  useEffect(() => {
    if (!showEntrySkill) return
    const timer = setTimeout(() => setShowEntrySkill(null), ENTRY_SKILL_MS)
    return () => clearTimeout(timer)
  }, [showEntrySkill])

  useEffect(() => {
    if (showEntrySkill || !entrySkillNeedsTurnIntro || isGameOver) return
    let hideTimer: ReturnType<typeof setTimeout> | undefined
    const timer = setTimeout(() => {
      setTurnIntro({
        text: ctx.currentTurn === 'player' ? '你的回合' : '对手回合',
        isPlayer: ctx.currentTurn === 'player',
      })
      hideTimer = setTimeout(() => setTurnIntro(null), TURN_INTRO_MS)
      setEntrySkillNeedsTurnIntro(false)
    }, ENTRY_SKILL_FOLLOWUP_DELAY_MS)
    return () => {
      clearTimeout(timer)
      if (hideTimer) clearTimeout(hideTimer)
    }
  }, [ctx.currentTurn, entrySkillNeedsTurnIntro, isGameOver, showEntrySkill])

  const isPlayerTurn = ctx.currentTurn === 'player'
  const inPlayPhase = matches({ battle: { playPhase: 'idle' } })
  const inWaitingResponse = matches({ battle: { playPhase: 'waitingResponse' } })
  const inNullifyPrompt = matches({ battle: { playPhase: 'nullifyPrompt' } })
  const inDeathRescue = matches({ battle: { playPhase: 'deathRescue' } })
  // guicaiPrompt is a playPhase substate — use value check
  const inGuicaiPrompt = typeof state.value === 'object' &&
    'battle' in state.value &&
    typeof (state.value as Record<string, unknown>).battle === 'object' &&
    (((state.value as Record<string, unknown>).battle as Record<string, unknown>).playPhase === 'guicaiPrompt')
  const inLijianPrompt = typeof state.value === 'object' &&
    'battle' in state.value &&
    typeof (state.value as Record<string, unknown>).battle === 'object' &&
    (((state.value as Record<string, unknown>).battle as Record<string, unknown>).playPhase === 'lijianPrompt')
  const inJudgeWaitFlip = matches({ battle: 'judgeWaitFlip' })
  const inDiscardPhase = matches({ battle: 'waitingDiscard' })
  const inGuanxingAsk = matches({ battle: 'guanxingAsk' })
  const inGuanxingPrompt = matches({ battle: 'guanxingPrompt' })
  const responseMode = inWaitingResponse && !!ctx.pendingEffect &&
    ctx.pendingEffect.target === 'player' &&
    ctx.pendingEffect.type !== 'leyou'
  const discardMode = inDiscardPhase && isPlayerTurn

  const playerGeneral = GENERALS[ctx.player.selectedGenerals[ctx.player.currentGeneralIndex]]
  const opponentGeneral = GENERALS[ctx.opponent.selectedGenerals[ctx.opponent.currentGeneralIndex]]

  // 奇袭 mode: 甘宁 can use black cards as 过河拆桥
  const hasQixi = isPlayerTurn && inPlayPhase &&
    playerGeneral?.skills.some(s => s.id === 'qixi')
  // 武圣: 关羽 can use red cards as 杀
  const hasWusheng = isPlayerTurn && inPlayPhase &&
    playerGeneral?.skills.some(s => s.id === 'wusheng')
  const inZhihengPrompt = pendingSkillId === 'zhiheng'
  const hasLongdan = playerGeneral?.skills.some(s => s.id === 'longdan') ?? false
  const hasPaoxiao = playerGeneral?.skills.some(s => s.id === 'paoxiao') ?? false
  const hasLiannu = ctx.player.weapon?.id === 'zhuge-liannu'
  const canPlayKill = hasLiannu || hasPaoxiao || ctx.player.killCount < 1
  const canUseStealOrDiscardTrick = canUseHandOrEquipTrick(ctx, 'player')
  const canBaguaResponse =
    responseMode &&
    ctx.player.armor?.id === 'bagua-zhen' &&
    !ctx.pendingEffect?.baguaUsed &&
    (ctx.pendingEffect?.type === 'kill' || ctx.pendingEffect?.type === 'wanjian')

  function showCardPreview(card: Card, event: MouseEvent<HTMLElement>) {
    setHoverPreview({ kind: 'card', card, x: event.clientX, y: event.clientY })
  }

  function showGeneralPreview(general: General, event: MouseEvent<HTMLElement>) {
    setHoverPreview({ kind: 'general', general, x: event.clientX, y: event.clientY })
  }

  function clearHoverPreview() {
    setHoverPreview(null)
  }

  function canCardRespond(card: Card): boolean {
    if (!ctx.pendingEffect) return false

    if ((ctx.pendingEffect.type === 'kill' || ctx.pendingEffect.type === 'wanjian') && !ctx.pendingEffect.qingangActive) {
      return card.subtype === 'dodge' || (hasLongdan && card.subtype === 'kill')
    }

    if (ctx.pendingEffect.type === 'nanman' || ctx.pendingEffect.type === 'duel') {
      return card.subtype === 'kill' || (hasLongdan && card.subtype === 'dodge')
    }

    return false
  }

  function getDisabledReason(card: Card): string {
    if (inNullifyPrompt) {
      return card.id.startsWith('wuxie') ? '' : '当前只能使用无懈可击'
    }

    if (responseMode) {
      if (canCardRespond(card)) return ''
      if (ctx.pendingEffect?.type === 'kill' || ctx.pendingEffect?.type === 'wanjian') {
        return ctx.pendingEffect.qingangActive ? '青釭剑生效，不能出闪' : '当前响应需要闪'
      }
      return '当前响应需要杀'
    }

    if (!isPlayerTurn || !inPlayPhase) return '当前阶段不能主动使用这张牌'

    if (card.type === 'equip') return ''
    if (card.subtype === 'kill' && !canPlayKill) return '本回合已用过杀'
    if (card.subtype === 'peach' && ctx.player.currentHp >= ctx.player.maxHp) return '当前体力已满'
    if ((card.subtype === 'shunqian' || card.subtype === 'guohe') && !canUseStealOrDiscardTrick) {
      return '对手没有手牌或装备，无法使用'
    }
    if (card.subtype === 'wuxie') return '当前没有可被无懈的锦囊结算'

    return ''
  }

  function getHandCardState(card: Card): HandCardVisualState {
    if (discardMode || inGuicaiPrompt || inLijianPrompt || inZhihengPrompt || zhangbaMode) {
      return {}
    }

    if (inNullifyPrompt) {
      const enabled = card.id.startsWith('wuxie') && canNullifyPendingEffect(ctx.pendingEffect)
      return enabled
        ? { highlighted: true }
        : { disabled: true, reason: getDisabledReason(card) }
    }

    if (responseMode) {
      const enabled = canCardRespond(card) || (card.id.startsWith('wuxie') && canNullifyPendingEffect(ctx.pendingEffect))
      return enabled
        ? { highlighted: true }
        : { disabled: true, reason: getDisabledReason(card) }
    }

    if (!isPlayerTurn || !inPlayPhase) {
      return { disabled: true, reason: getDisabledReason(card) }
    }

    if (card.type === 'equip') return {}

    const usable =
      (card.subtype === 'kill' && canPlayKill) ||
      (card.subtype === 'dodge' && hasLongdan && canPlayKill) ||
      (card.subtype === 'peach' && ctx.player.currentHp < ctx.player.maxHp) ||
      card.subtype === 'duel' ||
      card.subtype === 'wuzhong' ||
      card.id.startsWith('nanman') ||
      card.id.startsWith('wanjian') ||
      card.id.startsWith('shuiyan') ||
      card.id.startsWith('bingliang') ||
      card.id.startsWith('leyou') ||
      ((card.subtype === 'shunqian' || card.subtype === 'guohe') && canUseStealOrDiscardTrick) ||
      (!!hasQixi && (card.suit === 'spade' || card.suit === 'club') && canUseStealOrDiscardTrick) ||
      (!!hasWusheng && (card.suit === 'heart' || card.suit === 'diamond') && canPlayKill)

    return usable ? {} : { disabled: true, reason: getDisabledReason(card) }
  }

  const handCardStates = Object.fromEntries(
    ctx.player.hand.map(card => [card.id, getHandCardState(card)]),
  ) as Record<string, HandCardVisualState>

  const ctxRef = useRef(ctx)
  ctxRef.current = ctx

  useEffect(() => {
    if (isGameOver) {
      setTurnIntro(null)
      return
    }
    if (ctx.entrySkillAnnounce || showEntrySkill || entrySkillNeedsTurnIntro) return
    setTurnIntro({
      text: ctx.currentTurn === 'player' ? '你的回合' : '对手回合',
      isPlayer: ctx.currentTurn === 'player',
    })
    const timer = setTimeout(() => setTurnIntro(null), TURN_INTRO_MS)
    return () => clearTimeout(timer)
  }, [ctx.entrySkillAnnounce, ctx.turnNumber, ctx.currentTurn, entrySkillNeedsTurnIntro, isGameOver, showEntrySkill])

  useEffect(() => {
    if (aiThinking.current) return
    const cur = ctxRef.current
    const isAiTurn = cur.currentTurn === 'opponent'
    if (showEntrySkill || entrySkillNeedsTurnIntro) return

    if (isAiTurn && matches({ battle: { playPhase: 'idle' } })) {
      aiThinking.current = true
      aiDecide(cur, e => { aiThinking.current = false; actor.send(e) })
      return
    }
    if (matches({ battle: { playPhase: 'waitingResponse' } }) &&
        (cur.pendingEffect?.target === 'opponent' ||
         // AI nullify: player played trick, AI has wuxie
         (canNullifyPendingEffect(cur.pendingEffect) &&
          cur.pendingEffect?.source === 'player' &&
          cur.opponent.hand.some(c => c.id.startsWith('wuxie'))))) {
      aiThinking.current = true
      aiRespond(cur, e => { aiThinking.current = false; actor.send(e) })
      return
    }
    // AI skips 观星 (it's player-only)
    if (isAiTurn && (matches({ battle: 'guanxingAsk' }) || matches({ battle: 'guanxingPrompt' }))) {
      actor.send({ type: 'GUANXING_SKIP' })
      return
    }
    if (isAiTurn && matches({ battle: 'waitingDiscard' })) {
      const toDiscard = aiChooseDiscard(cur)
      actor.send({ type: 'DISCARD_CARDS', cards: toDiscard })
    }
  }, [actor, entrySkillNeedsTurnIntro, matches, showEntrySkill])

  useEffect(() => {
    if (showEntrySkill || entrySkillNeedsTurnIntro) return
    if (!inJudgeWaitFlip || ctx.currentTurn !== 'opponent' || !ctx.pendingJudgeCard) return
    const timer = setTimeout(() => actor.send({ type: 'JUDGE_FLIP' }), AI_JUDGE_FLIP_MS)
    return () => clearTimeout(timer)
  }, [actor, ctx.currentTurn, ctx.pendingJudgeCard, entrySkillNeedsTurnIntro, inJudgeWaitFlip, showEntrySkill])

  // 仁王盾: auto-block black kills without requiring player to click "不出闪"
  useEffect(() => {
    if (!inWaitingResponse || ctx.pendingEffect?.type !== 'kill' || ctx.pendingEffect.target !== 'player') return
    const killCard = ctx.pendingEffect.card
    const isBlackKill = killCard.suit === 'spade' || killCard.suit === 'club'
    if (!isBlackKill || ctx.player.armor?.id !== 'renwang-dun') return
    const timer = setTimeout(() => actor.send({ type: 'RESPOND_PASS' }), 300)
    return () => clearTimeout(timer)
  }, [actor, inWaitingResponse, ctx.pendingEffect, ctx.player.armor])

  const hasZhangba = isPlayerTurn && inPlayPhase && ctx.player.weapon?.id === 'zhangba-shemao'

  function handleCardSelect(card: Card) {
    setFocusedCard(card)
    setFocusedGeneral(null)
    // 司马懿鬼才: clicking a hand card replaces the judge result
    if (inGuicaiPrompt) {
      setTimeout(() => actor.send({ type: 'GUICAI_REPLACE', card }), 300)
      return
    }
    // 离间: clicking a hand card discards it and triggers duel
    if (inLijianPrompt) {
      setTimeout(() => actor.send({ type: 'LIJIAN_DISCARD', card }), 300)
      return
    }
    if (inZhihengPrompt) {
      const already = zhihengCards.find(c => c.id === card.id)
      if (already) {
        setZhihengCards(zhihengCards.filter(c => c.id !== card.id))
      } else if (zhihengCards.length < 2) {
        setZhihengCards([...zhihengCards, card])
      }
      return
    }
    if (zhangbaMode) {
      const already = zhangbaCards.find(c => c.id === card.id)
      if (already) {
        setZhangbaCards(zhangbaCards.filter(c => c.id !== card.id))
      } else if (zhangbaCards.length < 2) {
        setZhangbaCards([...zhangbaCards, card])
      }
    }
    if (ctx.selectedCard?.id === card.id) {
      actor.send({ type: 'DESELECT_CARD' })
    } else {
      actor.send({ type: 'SELECT_CARD', card })
    }
  }

  function handleConfirmPlay() {
    if (!ctx.selectedCard) return
    const card = ctx.selectedCard
    setZhangbaMode(false)
    setZhangbaCards([])
    setTimeout(() => actor.send({ type: 'PLAY_CARD', card, target: 'opponent' }), 400)
  }

  function handleEquipConfirm() {
    if (!ctx.selectedCard) return
    const card = ctx.selectedCard
    setZhangbaMode(false)
    setZhangbaCards([])
    setTimeout(() => actor.send({ type: 'EQUIP_CARD', card }), 300)
  }

  const isWushuangDodge = responseMode && (ctx.pendingEffect?.dodgesRequired ?? 1) > 1
  const isWushuangDuel = responseMode &&
    ctx.pendingEffect?.type === 'duel' &&
    (ctx.pendingEffect.killsRequired ?? 1) > 1

  function handleResponseCard(card: Card) {
    const effect = ctx.pendingEffect

    if (effect?.type === 'kill' || effect?.type === 'wanjian') {
      // 青釭剑: dodge cards are blocked — silently ignore the click
      if (effect.qingangActive && (card.subtype === 'dodge' || (hasLongdan && card.subtype === 'kill'))) return
      const isDodge = card.subtype === 'dodge' || (hasLongdan && card.subtype === 'kill')
      if (isDodge) {
        if (isWushuangDodge) {
          // 无双: collect 2 dodges before sending
          const already = wushuangDodges.find(c => c.id === card.id)
          if (already) {
            setWushuangDodges(wushuangDodges.filter(c => c.id !== card.id))
          } else if (wushuangDodges.length < 2) {
            const next = [...wushuangDodges, card]
            setWushuangDodges(next)
            if (next.length === 2) {
              setTimeout(() => {
                actor.send({ type: 'RESPOND_DODGE_WUSHUANG', cards: [next[0], next[1]] })
                setWushuangDodges([])
              }, 400)
            }
          }
          return
        }
        setTimeout(() => actor.send({ type: 'RESPOND_DODGE', card }), 400)
        return
      }
    }
    if (effect?.type === 'nanman' || effect?.type === 'duel') {
      if (card.subtype === 'kill' || (hasLongdan && card.subtype === 'dodge')) {
        if (isWushuangDuel) {
          const already = wushuangKills.find(c => c.id === card.id)
          if (already) {
            setWushuangKills(wushuangKills.filter(c => c.id !== card.id))
          } else if (wushuangKills.length < 2) {
            const next = [...wushuangKills, card]
            setWushuangKills(next)
            if (next.length === 2) {
              setTimeout(() => {
                actor.send({ type: 'RESPOND_KILL_WUSHUANG', cards: [next[0], next[1]] })
                setWushuangKills([])
              }, 400)
            }
          }
          return
        }
        setTimeout(() => actor.send({ type: 'RESPOND_KILL', card }), 400)
        return
      }
    }
    if (card.id.startsWith('wuxie') && canNullifyPendingEffect(effect)) {
      setTimeout(() => actor.send({ type: 'RESPOND_NULLIFY', card }), 400)
    }
  }

  function handleDiscard(cards: Card[]) {
    actor.send({ type: 'DISCARD_CARDS', cards })
  }

  function handleSkillClick(skillId: string) {
    const skill = playerGeneral?.skills.find(s => s.id === skillId)
    if (!skill || skill.type !== 'active') return
    actor.send({ type: 'DESELECT_CARD' })
    setZhangbaMode(false)
    setZhangbaCards([])
    setZhihengCards([])
    setPendingSkillId(skillId)
  }

  function handleSkillActivate(target?: 'player' | 'opponent') {
    if (!pendingSkillId) return
    actor.send({ type: 'USE_SKILL', skillId: pendingSkillId, target })
    setPendingSkillId(null)
  }

  const selectedIsEquip = ctx.selectedCard?.type === 'equip'
  const selectedNeedsHandOrEquipTarget = !!ctx.selectedCard &&
    (ctx.selectedCard.subtype === 'shunqian' ||
      ctx.selectedCard.subtype === 'guohe' ||
      ctx.selectedCard.id.startsWith('shunqian') ||
      ctx.selectedCard.id.startsWith('guohe'))
  const canPlay = isPlayerTurn &&
    inPlayPhase &&
    !!ctx.selectedCard &&
    !selectedIsEquip &&
    !pendingSkillId &&
    (!selectedNeedsHandOrEquipTarget || canUseStealOrDiscardTrick)
  const canEquip = isPlayerTurn && inPlayPhase && selectedIsEquip

  // Compute which active skills are usable (Bug 5: gray out unusable skills)
  const skillEnabled: Record<string, boolean> = {}
  if (isPlayerTurn && inPlayPhase && playerGeneral) {
    for (const skill of playerGeneral.skills) {
      if (skill.type !== 'active') continue
      switch (skill.id) {
        case 'guanxing':
          // 观星 is only usable before draw phase — handled separately, disable in play phase
          skillEnabled[skill.id] = false
          break
        case 'zhiheng':
          // 制衡: needs at least 1 hand card, and not used this turn
          skillEnabled[skill.id] = ctx.player.hand.length > 0 && !ctx.player.zhihengUsed
          break
        case 'qixi':
          skillEnabled[skill.id] = canUseStealOrDiscardTrick
          break
        case 'guicai':
          // 鬼才: only during judge phase (no judge in this game)
          skillEnabled[skill.id] = false
          break
        default:
          skillEnabled[skill.id] = true
      }
    }
  }

  // Determine action bar content
  function renderActionBar() {
    // 司马懿鬼才: can replace judge card
    if (inGuicaiPrompt && ctx.pendingJudgeCard) {
      return (
        <>
          <div className={styles.promptLabel}>
            【鬼才】：点击手牌替换【{ctx.pendingJudgeCard.name}】的判定结果
          </div>
          <button className={styles.endTurnBtn} onClick={() => actor.send({ type: 'GUICAI_SKIP' })}>
            不发动
          </button>
        </>
      )
    }

    // 濒死救援: player can use peach to survive
    if (inDeathRescue) {
      const peach = ctx.player.hand.find(c => c.subtype === 'peach')
      return (
        <>
          <div className={styles.promptLabel}>⚠️ 濒死！使用【桃】可以回复1点体力</div>
          {peach && (
            <button className={styles.playBtn} onClick={() => actor.send({ type: 'USE_PEACH_RESCUE', card: peach })}>
              使用【桃】救援
            </button>
          )}
          <button className={styles.endTurnBtn} onClick={() => actor.send({ type: 'SKIP_PEACH_RESCUE' })}>
            放弃（武将阵亡）
          </button>
        </>
      )
    }

    if (inZhihengPrompt) {
      return (
        <>
          <div className={styles.promptLabel}>【制衡】：最多选择 2 张手牌弃置后摸等量的牌（已选 {zhihengCards.length}/2）</div>
          <button
            className={styles.playBtn}
            disabled={zhihengCards.length === 0}
            onClick={() => {
              actor.send({ type: 'USE_ZHIHENG', cards: zhihengCards })
              setZhihengCards([])
              setPendingSkillId(null)
            }}
          >
            确认制衡
          </button>
          <button
            className={styles.endTurnBtn}
            onClick={() => {
              setZhihengCards([])
              setPendingSkillId(null)
            }}
          >
            取消
          </button>
        </>
      )
    }

    if (zhangbaMode) {
      return (
        <>
          <div className={styles.promptLabel}>【丈八蛇矛】：请选择两张仍在手牌中的牌一起打出当【杀】（已选 {zhangbaCards.length}/2）</div>
          {zhangbaCards.length === 2 && (
            <button className={styles.playBtn} onClick={() => {
              const cards = zhangbaCards as [Card, Card]
              setZhangbaMode(false)
              setZhangbaCards([])
              actor.send({ type: 'DESELECT_CARD' })
              setTimeout(() => actor.send({ type: 'PLAY_ZHANGBA', cards }), 400)
            }}>
              丈八蛇矛出杀
            </button>
          )}
          <button className={styles.endTurnBtn} onClick={() => {
            setZhangbaMode(false)
            setZhangbaCards([])
          }}>
            取消丈八
          </button>
        </>
      )
    }

    // 判定翻牌: handled by battlefield overlay, show minimal hint in action bar
    if (inJudgeWaitFlip && isPlayerTurn) {
      return <div className={styles.promptLabel}>点击战场中的牌堆翻牌判定</div>
    }

    // 离间 prompt — player must discard a card
    if (inLijianPrompt && isPlayerTurn) {
      return (
        <>
          <div className={styles.promptLabel}>【离间】：点击手牌选择弃置的牌，对AI发动决斗</div>
          <button className={styles.endTurnBtn} onClick={() => setPendingSkillId(null)}>
            取消
          </button>
        </>
      )
    }

    // 观星 ask prompt (before draw phase)
    if (inGuanxingAsk && isPlayerTurn) {
      return (
        <>
          <div className={styles.promptLabel}>【观星】：是否观看并调整牌堆顶5张牌？</div>
          <button className={styles.playBtn} onClick={() => actor.send({ type: 'GUANXING_ACTIVATE' })}>
            发动观星
          </button>
          <button className={styles.endTurnBtn} onClick={() => actor.send({ type: 'GUANXING_SKIP' })}>
            不发动
          </button>
        </>
      )
    }

    // 无懈可击 prompt — opponent played a trick, player can nullify
    if (inNullifyPrompt) {
      const effect = ctx.pendingEffect
      const trickName = effect?.type === 'nanman' ? '南蛮入侵'
        : effect?.type === 'wanjian' ? '万箭齐发'
        : effect?.type === 'shunqian' ? '顺手牵羊'
        : effect?.type === 'guohe' ? '过河拆桥'
        : effect?.type === 'shuiyan' ? '水淹七军'
        : effect?.type === 'bingliang' ? '兵粮寸断（将横置于你的判定区）'
        : effect?.type === 'leyou' ? '乐不思蜀（将横置于你的判定区）'
        : '锦囊'
      const wuxie = ctx.player.hand.find(c => c.id.startsWith('wuxie'))
      return (
        <>
          <div className={styles.promptLabel}>AI 使用了【{trickName}】，是否发动【无懈可击】？</div>
          {wuxie && (
            <button className={styles.playBtn} onClick={() => actor.send({ type: 'RESPOND_NULLIFY', card: wuxie })}>
              发动无懈可击
            </button>
          )}
          <button className={styles.endTurnBtn} onClick={() => actor.send({ type: 'RESPOND_PASS' })}>
            不发动
          </button>
        </>
      )
    }

    // Response mode
    if (responseMode) {
      const effectType = ctx.pendingEffect?.type
      const promptText = effectType === 'kill' || effectType === 'wanjian'
        ? ctx.pendingEffect?.qingangActive
          ? '【青釭剑】：不能使用【闪】，只能发动八卦阵或受伤'
          : isWushuangDodge
          ? `【无双】需出2张【闪】，已选 ${wushuangDodges.length}/2`
          : '点击【闪】响应'
        : effectType === 'nanman'
        ? '点击【杀】响应南蛮入侵'
        : effectType === 'leyou'
        ? '【乐不思蜀】判定中，跳过出牌阶段'
        : isWushuangDuel
        ? `【无双】决斗：需出2张【杀】，已选 ${wushuangKills.length}/2`
        : '点击【杀】响应决斗'
      const passText = effectType === 'kill' ? '不出闪（受伤）'
        : effectType === 'wanjian' ? '不出闪（受伤）'
        : effectType === 'nanman' ? '不出杀（受伤）'
        : effectType === 'leyou' ? '确认'
        : '不出杀（受伤）'
      return (
        <>
          <div className={styles.promptLabel}>{promptText}</div>
          {canBaguaResponse && (
            <button className={styles.playBtn} onClick={() => actor.send({ type: 'BAGUA_FLIP' })}>
              发动八卦阵
            </button>
          )}
          <button className={styles.endTurnBtn} onClick={() => {
            setWushuangDodges([])
            setWushuangKills([])
            actor.send({ type: 'RESPOND_PASS' })
          }}>
            {passText}
          </button>
        </>
      )
    }

    // Skill pending
    if (pendingSkillId) {
      const skillName = playerGeneral?.skills.find(s => s.id === pendingSkillId)?.name
      return (
        <>
          <div className={styles.promptLabel}>技能：{skillName}</div>
          <button className={styles.playBtn} onClick={() => handleSkillActivate('opponent')}>
            对 AI 发动
          </button>
          <button className={styles.endTurnBtn} onClick={() => setPendingSkillId(null)}>
            取消
          </button>
        </>
      )
    }

    // Normal play
    return (
      <>
        {hasZhangba && !zhangbaMode && (
          <button className={styles.playBtn} onClick={() => {
            actor.send({ type: 'DESELECT_CARD' })
            setZhangbaCards([])
            setZhangbaMode(true)
          }}>
            丈八蛇矛
          </button>
        )}
        {canPlay && (
          <button className={styles.playBtn} onClick={handleConfirmPlay}>
            出牌
          </button>
        )}
        {canEquip && (
          <button className={styles.playBtn} onClick={handleEquipConfirm}>
            装备
          </button>
        )}
        {hasQixi && ctx.selectedCard && (ctx.selectedCard.suit === 'spade' || ctx.selectedCard.suit === 'club') && canUseStealOrDiscardTrick && (
          <button className={styles.playBtn} onClick={() => {
            const card = ctx.selectedCard!
            actor.send({ type: 'DESELECT_CARD' })
            setTimeout(() => actor.send({ type: 'QIXI_CARD', card }), 300)
          }}>
            过河拆桥
          </button>
        )}
        {hasWusheng && ctx.selectedCard && (ctx.selectedCard.suit === 'heart' || ctx.selectedCard.suit === 'diamond') && canPlayKill && (
          <button className={styles.playBtn} onClick={() => {
            const card = ctx.selectedCard!
            actor.send({ type: 'DESELECT_CARD' })
            setTimeout(() => actor.send({ type: 'WUSHENG_KILL', card }), 300)
          }}>
            杀
          </button>
        )}
        {isPlayerTurn && inPlayPhase && (
          <button className={styles.endTurnBtn} onClick={() => {
            setZhangbaMode(false)
            setZhangbaCards([])
            setZhihengCards([])
            setPendingSkillId(null)
            actor.send({ type: 'END_TURN' })
          }}>
            结束回合
          </button>
        )}
      </>
    )
  }

  if (isGameOver) {
    const playerWon = ctx.opponent.currentHp <= 0 &&
      ctx.opponent.currentGeneralIndex >= ctx.opponent.selectedGenerals.length - 1
    return (
      <div className={styles.gameOver}>
        <h1>{playerWon ? '你赢了！' : '你输了'}</h1>
        <button onClick={() => window.location.reload()}>再来一局</button>
      </div>
    )
  }

  return (
    <div className={styles.layout}>
      {/* Entry skill announcement overlay */}
      {showEntrySkill && (
        <div className={styles.entrySkillOverlay}>
          <div className={styles.entrySkillText}>{showEntrySkill}</div>
        </div>
      )}

      {turnIntro && (
        <div className={styles.turnIntroOverlay}>
          <div className={[styles.turnIntroText, turnIntro.isPlayer ? styles.turnIntroPlayer : styles.turnIntroOpponent].join(' ')}>
            {turnIntro.text}
          </div>
        </div>
      )}

      <div className={styles.board}>
        {/* AI zone */}
        <div className={[styles.aiZone, hitWho === 'opponent' ? styles.hit : ''].join(' ')}>
          <GeneralPortrait
            general={opponentGeneral}
            hp={ctx.opponent.currentHp}
            maxHp={ctx.opponent.maxHp}
            identity={ctx.opponent.identity}
            isActive={!isPlayerTurn}
            weapon={ctx.opponent.weapon}
            armor={ctx.opponent.armor}
            judgeArea={ctx.opponent.judgeArea ?? []}
            bench={ctx.opponent.selectedGenerals.slice(ctx.opponent.currentGeneralIndex + 1)}
            handCount={ctx.opponent.hand.length}
            faceDown
            onFocus={g => setFocusedGeneral(g)}
            onEquipFocus={card => { setFocusedCard(card); setFocusedGeneral(null) }}
            onHoverGeneral={showGeneralPreview}
            onHoverCard={showCardPreview}
            onHoverEnd={clearHoverPreview}
          />
        </div>

        {/* Battlefield — deck/discard + turn info + last played card */}
        <div className={styles.battlefield}>
          <div className={styles.deckInfo}>
            <div className={styles.deckPile}>{ctx.drawPile.length}</div>
            <div className={styles.deckLabel}>牌堆</div>
          </div>

          {/* Judge flip overlay — large face-down card in center */}
          {inJudgeWaitFlip && ctx.pendingJudgeCard && (
            <div
              className={[
                styles.judgeFlipOverlay,
                isPlayerTurn ? styles.judgeFlipOverlayClickable : styles.judgeFlipOverlayAuto,
              ].join(' ')}
              onClick={isPlayerTurn ? () => actor.send({ type: 'JUDGE_FLIP' }) : undefined}
            >
              <div className={styles.judgeFlipLabel}>
                【{ctx.pendingJudgeCard.name}】判定
              </div>
              <div className={styles.judgeFlipCard}>
                <span className={styles.judgeFlipCardBack}>?</span>
              </div>
              <div className={styles.judgeFlipHint}>{isPlayerTurn ? '点击翻牌' : '对手正在翻牌…'}</div>
            </div>
          )}

          <div className={styles.turnInfo}>
            <div className={styles.turnBadge}>
              回合 {ctx.turnNumber} · {isPlayerTurn ? '你的回合' : 'AI 回合'}
            </div>
            {ctx.lastPlayedCard && (() => {
              const c = ctx.lastPlayedCard
              const isRed = c.suit === 'heart' || c.suit === 'diamond'
              return (
                <div
                  key={c.id}
                  className={styles.lastPlayedCard}
                  onMouseEnter={event => showCardPreview(c, event)}
                  onMouseLeave={clearHoverPreview}
                  onClick={() => { setFocusedCard(c); setFocusedGeneral(null) }}
                >
                  <span className={styles.lastCardSuit} style={{ color: getSuitColor(c.suit) }}>{getSuitSymbol(c.suit)}</span>
                  <span className={styles.lastCardName}>{c.name}</span>
                  <span className={styles.lastCardNum} style={{ color: isRed ? '#c0392b' : '#555' }}>{c.number}</span>
                </div>
              )
            })()}
            {ctx.lastDiscardedCard && (() => {
              const c = ctx.lastDiscardedCard
              const isRed = c.suit === 'heart' || c.suit === 'diamond'
              return (
                <div
                  key={`discard-${c.id}`}
                  className={[styles.lastPlayedCard, styles.lastDiscardedCard].join(' ')}
                  onMouseEnter={event => showCardPreview(c, event)}
                  onMouseLeave={clearHoverPreview}
                  onClick={() => { setFocusedCard(c); setFocusedGeneral(null) }}
                  title="被弃置的牌"
                >
                  <span className={styles.lastCardSuit} style={{ color: getSuitColor(c.suit) }}>{getSuitSymbol(c.suit)}</span>
                  <span className={styles.lastCardName}>{c.name}</span>
                  <span className={styles.lastCardNum} style={{ color: isRed ? '#c0392b' : '#555' }}>{c.number}</span>
                </div>
              )
            })()}
            {ctx.pendingEffect && !responseMode && !ctx.pendingEffect.awaitingPlayerChoice && !ctx.pendingEffect.awaitingShuiyanChoice && !ctx.pendingEffect.awaitingNullify && (
              <div className={styles.pendingBadge}>
                等待 AI 响应【{ctx.pendingEffect.type === 'kill' ? '杀'
                  : ctx.pendingEffect.type === 'nanman' ? '南蛮入侵'
                  : ctx.pendingEffect.type === 'wanjian' ? '万箭齐发'
                  : '决斗'}】…
              </div>
            )}
          </div>

        </div>

        {/* Trick target picker overlay */}
        {ctx.pendingEffect?.awaitingPlayerChoice && (
          <TrickTargetPicker
            effect={ctx.pendingEffect}
            opponentState={ctx.opponent}
            onChoose={card => actor.send({ type: 'CHOOSE_TRICK_TARGET', targetCard: card })}
          />
        )}
        {ctx.pendingEffect?.awaitingShuiyanChoice && (
          <TrickTargetPicker
            effect={ctx.pendingEffect}
            opponentState={ctx.player}
            onChoose={card => actor.send({ type: 'CHOOSE_TRICK_TARGET', targetCard: card })}
            onPass={() => actor.send({ type: 'RESPOND_PASS' })}
          />
        )}

        {/* 观星 picker overlay */}
        {inGuanxingPrompt && ctx.guanxingCards && (
          <GuanxingPicker
            cards={ctx.guanxingCards}
            onConfirm={(topCards, bottomCards) => actor.send({ type: 'GUANXING_CONFIRM', topCards, bottomCards })}
            onSkip={() => actor.send({ type: 'GUANXING_SKIP' })}
          />
        )}

        {/* Player zone */}
        <div className={[styles.playerZone, hitWho === 'player' ? styles.hit : ''].join(' ')}>
          <GeneralPortrait
            general={playerGeneral}
            hp={ctx.player.currentHp}
            maxHp={ctx.player.maxHp}
            identity={ctx.player.identity}
            isActive={isPlayerTurn}
            weapon={ctx.player.weapon}
            armor={ctx.player.armor}
            judgeArea={ctx.player.judgeArea ?? []}
            bench={ctx.player.selectedGenerals.slice(ctx.player.currentGeneralIndex + 1)}
            handCount={ctx.player.hand.length}
            onFocus={g => { setFocusedGeneral(g); setFocusedCard(null) }}
            onSkillClick={isPlayerTurn && inPlayPhase ? handleSkillClick : undefined}
            onEquipFocus={card => { setFocusedCard(card); setFocusedGeneral(null) }}
            skillEnabled={skillEnabled}
            onHoverGeneral={showGeneralPreview}
            onHoverCard={showCardPreview}
            onHoverEnd={clearHoverPreview}
            highlightedEquip={canBaguaResponse ? 'armor' : null}
          />

          <HandCards
            cards={ctx.player.hand}
            selectedCard={ctx.selectedCard}
            onSelect={handleCardSelect}
            onResponseCard={handleResponseCard}
            onInspect={card => { setFocusedCard(card); setFocusedGeneral(null) }}
            onDiscard={handleDiscard}
            discardMode={discardMode}
            discardCount={Math.max(0, ctx.player.hand.length - ctx.player.currentHp)}
            responseMode={responseMode}
            pendingEffect={ctx.pendingEffect}
            cardStates={handCardStates}
            onHoverCard={showCardPreview}
            onHoverEnd={clearHoverPreview}
            highlightedCardIds={[
              ...zhangbaCards.map(card => card.id),
              ...zhihengCards.map(card => card.id),
              ...wushuangDodges.map(card => card.id),
              ...wushuangKills.map(card => card.id),
            ]}
          />

          <div className={styles.actionBar}>
            {renderActionBar()}
          </div>
        </div>

        <BattleLog log={ctx.log} />
      </div>

      {/* Discard pile viewer modal */}
      {showDiscardViewer && (
        <div className={styles.discardOverlay} onClick={() => setShowDiscardViewer(false)}>
          <div className={styles.discardModal} onClick={e => e.stopPropagation()}>
            <div className={styles.discardModalTitle}>弃牌区（{ctx.discardPile.length}张）</div>
            <div className={styles.discardModalCards}>
              {[...ctx.discardPile].reverse().map(card => {
                const isRed = card.suit === 'heart' || card.suit === 'diamond'
                const suitSym = { spade: '♠', heart: '♥', diamond: '♦', club: '♣' }[card.suit]
                return (
                  <div key={card.id} className={styles.discardModalCard}
                    onClick={() => { setFocusedCard(card); setFocusedGeneral(null) }}
                    onMouseEnter={event => showCardPreview(card, event)}
                    onMouseLeave={clearHoverPreview}
                  >
                    <span style={{ color: isRed ? '#c0392b' : '#222', fontSize: 9 }}>{suitSym}</span>
                    <span style={{ fontSize: 11, fontWeight: 'bold' }}>{card.name}</span>
                    <span style={{ color: isRed ? '#c0392b' : '#555', fontSize: 9 }}>{card.number}</span>
                  </div>
                )
              })}
            </div>
            <button className={styles.endTurnBtn} onClick={() => setShowDiscardViewer(false)}>关闭</button>
          </div>
        </div>
      )}

      {/* Right panel: general detail or card detail */}
      <div className={styles.rightPanel}>
        {focusedGeneral ? (
          <GeneralDetail general={focusedGeneral} />
        ) : (
          <div className={styles.cardDetailPanel}>
            <CardDetail card={focusedCard} />
          </div>
        )}
      </div>

      <HoverPreview preview={hoverPreview} />
    </div>
  )
}
