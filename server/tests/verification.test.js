import { describe, it, expect } from 'vitest';
import { lexicalScore, decide, buildQuestions, gradeAnswers } from '../services/verificationLogic.js';

describe('answer scoring', () => {
  it('matches exact, contained and fuzzy short answers', () => {
    expect(lexicalScore('To M, always on time', 'it says to m always on time')).toBe(1);
    expect(lexicalScore('14B', '14b')).toBe(1);
    expect(lexicalScore('Asha V', 'Asha')).toBeLessThan(1);
    expect(lexicalScore('dog on a beach', 'a cat in a car')).toBeLessThan(0.35);
    expect(lexicalScore('anything', '')).toBe(0);
  });
  it('decides only from answers (verified / review / failed)', () => {
    expect(decide([{ id: 'a', score: 1 }, { id: 'b', score: 0.9 }]).status).toBe('verified');
    expect(decide([{ id: 'a', score: 1 }, { id: 'b', score: 0.1 }]).status).toBe('needs_review');
    expect(decide([{ id: 'a', score: 0.1 }, { id: 'b', score: 0 }]).status).toBe('failed');
    expect(decide([]).status).toBe('needs_review');
  });
  it('grades a submission end to end without an AI key', async () => {
    const qs = [{ id: 'q1', text: 'x' }, { id: 'q2', text: 'y' }];
    const exp = [{ id: 'q1', answer: 'dog on a beach' }, { id: 'q2', answer: '14B' }];
    const scores = await gradeAnswers(qs, exp, [{ id: 'q1', answer: 'A dog on a beach' }, { id: 'q2', answer: '14B' }]);
    expect(decide(scores).status).toBe('verified');
  });
});

describe('question generation privacy', () => {
  const evidence = [{ label: 'Engraving on the case back', value: 'To M, always on time' }, { label: 'Cash inside', value: 'two 500 rupee notes' }, { label: 'Photo inside', value: 'dog on a beach' }];
  it('creates 3 to 5 questions and never leaks expected answers', async () => {
    const qs = await buildQuestions({ evidence, details: 'Library card for Asha', publicLabel: 'Ameerpet', eventAt: new Date() });
    expect(qs.length).toBeGreaterThanOrEqual(3);
    expect(qs.length).toBeLessThanOrEqual(5);
    for (const q of qs) expect(q.text.toLowerCase()).not.toContain(q.expected.toLowerCase());
  });
  it('uses the three specific wallet answers when the report also has private notes', async () => {
    const walletEvidence = [
      { label: 'Library card name', value: 'Asha V' },
      { label: 'Photo inside', value: 'dog on a beach' },
      { label: 'Cash inside', value: 'two 500 rupee notes' },
    ];
    const qs = await buildQuestions({ evidence: walletEvidence, details: 'Contains a library card and a folded photo of a dog.' });
    expect(qs.map((q) => q.expected)).toEqual(walletEvidence.map((entry) => entry.value));
  });
  it('drops a question that would contain its own answer', async () => {
    const qs = await buildQuestions({ evidence: [{ label: 'Code 14B', value: 'code 14b' }], details: '', distinguishing: ['scratch'], publicLabel: 'Park', eventAt: new Date() });
    expect(qs.some((q) => q.expected === 'code 14b')).toBe(false);
  });
});
