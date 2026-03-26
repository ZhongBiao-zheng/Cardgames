import type { GameContext, ResponseEntry } from './types';

/**
 * ResponseStack — LIFO chain for 无懈可击 (Nullification) responses.
 *
 * XState's built-in event queue is FIFO, which conflicts with the LIFO
 * requirement of the nullification response chain. This module handles
 * the response chain as pure functions operating on GameContext.
 *
 * Resolution rule:
 *   - Odd number of entries  → original effect is NULLIFIED
 *   - Even number of entries → original effect APPLIES
 *
 * Anti-infinite-loop guard:
 *   - The same player cannot respond twice in a row.
 */

export function pushResponse(ctx: GameContext, entry: ResponseEntry): GameContext {
  const last = ctx.responseStack[ctx.responseStack.length - 1];
  // Guard: same player cannot respond consecutively
  if (last && last.playedBy === entry.playedBy) {
    return ctx; // silently ignore
  }
  return {
    ...ctx,
    responseStack: [...ctx.responseStack, entry],
  };
}

export function resolveResponseStack(ctx: GameContext): {
  nullified: boolean;
  ctx: GameContext;
} {
  const nullified = ctx.responseStack.length % 2 === 1;
  return {
    nullified,
    ctx: { ...ctx, responseStack: [] },
  };
}

export function canRespond(
  ctx: GameContext,
  playedBy: 'player' | 'opponent',
): boolean {
  const last = ctx.responseStack[ctx.responseStack.length - 1];
  if (last && last.playedBy === playedBy) return false;
  return true;
}

export function whoRespondsNext(ctx: GameContext): 'player' | 'opponent' | null {
  if (ctx.responseStack.length === 0) return null;
  const last = ctx.responseStack[ctx.responseStack.length - 1];
  return last.playedBy === 'player' ? 'opponent' : 'player';
}
