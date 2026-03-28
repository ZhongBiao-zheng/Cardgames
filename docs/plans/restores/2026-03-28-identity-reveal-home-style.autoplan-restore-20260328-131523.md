# /autoplan Restore Point
Captured: 2026-03-28 | Branch: main | Commit: a82b87c

## Re-run Instructions
1. Copy "Original Plan State" below back to your plan file
2. Invoke `/autoplan`

## Original Plan State
<!-- /autoplan restore point: docs/plans/restores/2026-03-28-identity-reveal-home-style.autoplan-restore-20260328-131523.md -->
# 身份牌抽取页延续首页视觉语言计划

## Goal

把 `home -> mode -> identity` 这段开场做成同一套体验，而不是进入身份抽取页后突然掉到一个普通翻牌小页面。

用户点下“开始游戏”之后，应该感觉自己还在同一个产品里，只是从首页英雄区进入了下一幕。身份抽取需要更有仪式感，更有层次，也要把“主公 / 内奸，谁先手，下一步进入选将”讲清楚。

## Problem Statement

- `src/components/IdentityReveal.tsx` 已经用了和首页接近的暗底 + 金色高光，但层级还是偏平。
- `src/components/HomeScreen.tsx` 的 hero 有明确的 badge、标题、副标题、行动按钮和节奏，身份抽取页现在只有一个中间舞台和两张牌，像另一个 demo 页面。
- `src/components/IdentityReveal.module.css` 里有翻牌动画和结果卡，但缺少“选择前、选择中、揭示后”的分层叙事。
- 文案风格不统一，`Identity Draw` 还是英文，`src/App.smoke.test.tsx` 期待的标题和提示文案也和当前实现不一致。

## User Outcome

- 进入身份抽取页时，用户一眼知道这还是首页那套视觉语言的下一幕。
- 两张身份牌看起来像一个正式的开局仪式，不是两个普通卡片组件。
- 用户点击后，能明确感到“我做了一个决定”，不是只等 800ms 然后看结果。
- 翻牌结果要立刻解释“你是谁、谁先手、下一步去哪”，避免第一次玩还要自己猜规则。

## Existing Code Leverage

- `src/App.tsx`
  `home -> mode -> identity -> draft` 的 screen 状态已经清楚，不需要新路由。
- `src/components/HomeScreen.tsx`
  已有 hero 的 badge、title、subtitle、primary action 节奏，可以复用为 identity screen 的信息层次模板。
- `src/components/ModeSelectScreen.tsx`
  已有“上一页 / 当前步骤 / 进入对局”的过渡语气，可以复用到身份抽取前后的文案口径。
- `src/components/IdentityReveal.tsx`
  已有核心状态机，`flipped`、`revealed`、`spyPos` 足够支撑这次 UI 重构，不需要改规则逻辑。
- `src/components/IdentityReveal.module.css`
  已有翻牌、正反面、结果卡基础结构，可以在这个壳上重做布局和状态表达，不必重写交互机制。
- `src/styles/global.css`
  已有 `--gold`、`--red`、`--text-dim` 等变量，可作为统一主题基础。

## Scope

### In Scope

- 重做 identity screen 的信息层级，让它明显继承首页 hero 的视觉语言。
- 给两张身份牌加入更强的舞台感、预备态、hover 态、选中待揭示态、揭示完成态、未选中降权态。
- 把结果区做成下一步的明确承接，而不是一个突然出现的普通提示框。
- 统一文案到中文，去掉 `Identity Draw` 这类混杂文案。
- 补 smoke / component 级验证，覆盖首页进入身份抽取页后的关键标题和提示文案。
- 保证移动端布局不塌，卡牌和结果区不互相挤压。

### Not In Scope

- 修改身份规则本身，不改“内奸先手，主公后手”。
- 修复 `DraftScreen.module.css` 缺失导致的 build blocker，这个问题单独处理。
- 重做首页和模式页，只允许抽共享样式方向，不做大范围返工。
- 增加动画库、设计系统框架、路由框架。

## Affected Files

- `src/components/IdentityReveal.tsx`
- `src/components/IdentityReveal.module.css`
- `src/App.smoke.test.tsx`
- `src/styles/global.css`，仅当抽共享 token 有明确收益时才改

## Implementation Plan

### 1. Rebuild the page hierarchy

- 把 identity screen 从“只有卡牌”的结构改成“intro header + ritual stage + result continuation”三段。
- header 延续首页的 badge、title、subtitle 节奏，但内容要聚焦“抽身份牌决定开局顺序”。
- stage 需要有背景氛围、舞台边界和中心焦点，避免两张牌直接漂在空白中间。

### 2. Make the choice feel ceremonial

- 两张身份牌默认态要像封存中的身份令牌，而不是普通牌背。
- hover/focus 态要给出可点击反馈，但不能抢过真正翻牌时的戏剧性。
- 点击后增加“已选中，即将揭示”的中间状态，告诉用户系统收到了操作。
- 未被选中的那张牌在结果揭示后要降权，但仍保留少量信息，让用户理解完整结果。

### 3. Strengthen the reveal result

- 结果区不是简单 toast，要像首页 CTA 的下一段剧情。
- 清楚写出身份、先后手、下一步进入选将的含义。
- 按钮文案保持和前面页面一致的语气，减少跳戏。

### 4. Unify copy and state coverage

- 标题、提示、副文案、按钮文案全部切成同一中文语气。
- 明确写出 idle、hover、selected-pending、revealed-win-state、revealed-other-state 这些 UI state。
- 如果用户快速连点，页面只接受第一次点击，其余点击静默忽略，视觉上也要看得出来页面已锁定。

### 5. Lock in verification

- 更新 `src/App.smoke.test.tsx`，让它验证首页进入身份抽取页后的最终标题和提示文案。
- 如有必要，为 `IdentityReveal` 增加更细的 component test，验证第一次点击后不会再次触发第二次选择。
- 在 `DraftScreen.module.css` 缺失修复前，至少保证 type-check 和 smoke 测试层面的计划可落地。

## Acceptance Criteria

- 从首页进入身份抽取页时，视觉上像同一产品的下一幕，不像切到新应用。
- 身份牌在 idle、hover、selected、revealed 4 个关键状态都有明确差异。
- `主公 / 内奸` 的身份含义和先后手结果一眼可读。
- 页面文案统一为中文，不再混用 `Identity Draw` 这类英文词。
- 移动端下卡牌、标题、结果区能按顺序排开，不出现拥挤遮挡。
- 验证层面至少覆盖“首页 -> 模式 -> 身份抽取”的关键文案和主流程状态。

## Risks And Constraints

- 当前仓库存在独立的 build blocker，`src/components/DraftScreen.tsx` 引用了缺失的 `DraftScreen.module.css`，所以这次计划不能把“完整生产 build 通过”当作身份页改造的单独成功标准。
- 当前大实现计划文件 `docs/plans/2026-03-26-sanguosha-1v1.md` 不是这次 UX polish 的好载体，后续 review 以本文件为准。
- 现在没有单独的设计文档，这会让视觉判断更多依赖现有代码和首页实物，而不是先验设计稿。
