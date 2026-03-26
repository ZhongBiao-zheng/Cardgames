import { describe, it, expect } from 'vitest';
import { createDeck, shuffle, drawCards } from './CardDeck';

describe('CardDeck', () => {
  // Deck has 52 cards: 28 basic + 17 tricks + 7 equips
  it('creates exactly 52 cards', () => {
    expect(createDeck()).toHaveLength(52);
  });

  it('has correct card counts by subtype', () => {
    const deck = createDeck();
    expect(deck.filter(c => c.subtype === 'kill')).toHaveLength(16);
    expect(deck.filter(c => c.subtype === 'dodge')).toHaveLength(8);
    expect(deck.filter(c => c.subtype === 'peach')).toHaveLength(4);
    expect(deck.filter(c => c.type === 'trick')).toHaveLength(17);
    expect(deck.filter(c => c.type === 'equip')).toHaveLength(7);
  });

  it('all card ids are unique', () => {
    const deck = createDeck();
    const ids = deck.map(c => c.id);
    expect(new Set(ids).size).toBe(52);
  });

  it('shuffle returns same cards in (likely) different order', () => {
    const deck = createDeck();
    const shuffled = shuffle([...deck]);
    expect(shuffled).toHaveLength(52);
    expect(shuffled.map(c => c.id).sort()).toEqual(deck.map(c => c.id).sort());
  });

  it('drawCards removes from front of pile', () => {
    const deck = createDeck();
    const { drawn, remaining } = drawCards(deck, 4);
    expect(drawn).toHaveLength(4);
    expect(remaining).toHaveLength(48);
    expect(drawn[0].id).toBe(deck[0].id);
  });

  it('drawCards reshuffles discard when draw pile empty', () => {
    const discard = createDeck();
    const { drawn, remaining, newDiscard } = drawCards([], 4, discard);
    expect(drawn).toHaveLength(4);
    expect(remaining).toHaveLength(48);
    expect(newDiscard).toHaveLength(0);
  });

  it('drawCards stops if both piles empty', () => {
    const { drawn } = drawCards([], 4, []);
    expect(drawn).toHaveLength(0);
  });

  it('drawCards handles crossing pile boundary mid-draw', () => {
    const deck = createDeck().slice(0, 2);
    const discard = createDeck().slice(0, 5);
    const { drawn } = drawCards(deck, 5, discard);
    expect(drawn).toHaveLength(5);
  });
});
