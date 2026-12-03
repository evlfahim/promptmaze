import { describe, it, expect } from 'vitest';
import { scorePrompt } from './prompt';

describe('scorePrompt', () => {
  it('scores a strong contextual prompt highly', () => {
    const s = scorePrompt('I move carefully toward the locked door, checking the flickering torch and avoiding the hazard', {
      room: 'torchlit corridor with a locked door',
      inventory: ['torch', 'key'],
      history: ['entered the corridor'],
      hints: ['the torch flickers near the hazard'],
    });
    expect(s.total).toBeGreaterThanOrEqual(60);
    expect(s.action).toBeGreaterThan(0);
    expect(s.context).toBeGreaterThan(0);
  });

  it('scores an empty prompt low', () => {
    const s = scorePrompt('');
    expect(s.total).toBeLessThan(40);
    expect(s.feedback.length).toBeGreaterThan(0);
  });

  it('penalizes missing action verbs', () => {
    const withVerb = scorePrompt('I attack the sentry near the doorway');
    const without = scorePrompt('The sentry near the doorway is there');
    expect(withVerb.action).toBeGreaterThan(without.action);
  });

  it('rewards context usage', () => {
    const ctx = { room: 'damp cellar', inventory: ['rusty key'], hints: ['watch the damp floor'] };
    const withCtx = scorePrompt('I use the rusty key to open the damp cellar door carefully', ctx);
    const without = scorePrompt('I use something to open something carefully', ctx);
    expect(withCtx.context).toBeGreaterThan(without.context);
  });

  it('penalizes absolute words', () => {
    const s = scorePrompt('I always do everything carefully');
    expect(s.safety).toBeLessThan(20);
  });

  it('returns bounded scores', () => {
    const s = scorePrompt('move go walk run climb jump attack defend heal use grab take open unlock search inspect scan wait dodge block strike cast drink eat check examine flee carefully avoid risk danger hazard guard verify confirm cautious', { room: 'x', inventory: ['y'] });
    expect(s.total).toBeLessThanOrEqual(100);
    expect(s.specificity).toBeLessThanOrEqual(25);
    expect(s.context).toBeLessThanOrEqual(25);
    expect(s.action).toBeLessThanOrEqual(25);
    expect(s.safety).toBeLessThanOrEqual(25);
  });

  it('gives neutral context score when no context is provided', () => {
    const s = scorePrompt('I move forward carefully');
    expect(s.context).toBe(10);
  });
});

describe('action verbs', () => {
  it('take/go count as content words and action', () => {
  const s = scorePrompt('take the key and go to the treasure room carefully', { room: 'treasure room', inventory: ['key'] });
  expect(s.action).toBeGreaterThan(0);
  expect(s.specificity).toBeGreaterThan(0);
  });
});
