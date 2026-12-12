import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCompanionUrl,
  buildInterviewPrompt,
  detectInterviewQuestion,
  extractTrailingQuestion,
  generateRoomCode,
  normalizeRoomCode,
  parseStructuredAnswer,
  shouldAutoTriggerAnswer,
} from './interviewLogic';

test('detectInterviewQuestion recognizes explicit questions and interview prompts', () => {
  assert.equal(detectInterviewQuestion('Tell me about a time you resolved a production outage.'), true);
  assert.equal(detectInterviewQuestion('How would you design a rate limiter?'), true);
  assert.equal(detectInterviewQuestion('Walk me through your most recent architecture decision.'), true);
  assert.equal(detectInterviewQuestion('Yeah, makes sense'), false);
  assert.equal(detectInterviewQuestion('Okay'), false);
});

test('shouldAutoTriggerAnswer prevents duplicate or short filler triggers', () => {
  assert.equal(shouldAutoTriggerAnswer('Why do you want to join our platform team?', ''), true);
  assert.equal(
    shouldAutoTriggerAnswer(
      'Why do you want to join our platform team?',
      'Why do you want to join our platform team?'
    ),
    false
  );
  assert.equal(shouldAutoTriggerAnswer('Got it, thanks.', ''), false);
});

test('parseStructuredAnswer extracts hook, points, example, and watchout sections', () => {
  const sample = `### HOOK
I approach caching by balancing consistency guarantees against read latency.

### POINTS
- **Cache-Aside Pattern**: Keeps write paths simple and avoids stale pre-warming.
- **TTL + Event Invalidation**: Combines bounded staleness with instant purge on mutations.
- **Stampede Protection**: Uses single-flight request coalescing under hot-key spikes.

### EXAMPLE
At my last company, I introduced Redis single-flight locking on our pricing endpoint, cutting p99 latency from 420ms to 38ms.

### WATCHOUT
Be ready for follow-ups on multi-region cache invalidation lag.`;

  const parsed = parseStructuredAnswer(sample);
  assert.equal(
    parsed.hook,
    'I approach caching by balancing consistency guarantees against read latency.'
  );
  assert.equal(parsed.points.length, 3);
  assert.match(parsed.points[0], /\*\*Cache-Aside Pattern\*\*/);
  assert.match(parsed.example, /p99 latency/);
  assert.match(parsed.watchout, /multi-region/);
});

test('parseStructuredAnswer handles partial streaming output gracefully', () => {
  const partial = `### HOOK
I start by clarifying scale and consistency requirements.
### POINTS
- **Traffic Estimate**: Confirm read/write ratio first.`;

  const parsed = parseStructuredAnswer(partial);
  assert.equal(parsed.hook, 'I start by clarifying scale and consistency requirements.');
  assert.equal(parsed.points.length, 1);
  assert.equal(parsed.example, '');
  assert.equal(parsed.watchout, '');
});

test('buildInterviewPrompt injects candidate context and style guidance', () => {
  const { systemInstruction, userPrompt } = buildInterviewPrompt({
    question: 'How do you handle technical debt?',
    style: 'technical',
    prep: {
      role: 'Staff Frontend Engineer',
      company: 'Stripe',
      interviewType: 'System Design',
      resumeSummary: '8 years building React & WebRTC platforms',
      keyProjects: 'Reduced bundle size by 42%',
    },
    recentTranscript: ['Interviewer: Welcome to the technical round.'],
  });

  assert.match(systemInstruction, /Staff Frontend Engineer/);
  assert.match(systemInstruction, /Reduced bundle size by 42%/);
  assert.match(systemInstruction, /### HOOK/);
  assert.match(userPrompt, /How do you handle technical debt\?/);
});

test('room code and companion URL helpers format safely', () => {
  const code = generateRoomCode();
  assert.equal(code.length, 6);
  assert.match(code, /^[A-Z0-9]{6}$/);
  assert.equal(normalizeRoomCode(' ab-12c '), 'AB12C');
  assert.equal(
    buildCompanionUrl('https://example.com/', 'xy 99z'),
    'https://example.com/?companion=XY99Z'
  );
});

test('extractTrailingQuestion picks the most recent interviewer question', () => {
  const q = extractTrailingQuestion([
    {
      id: '1',
      speaker: 'interviewer',
      text: 'Tell me about your background in distributed systems.',
      timestamp: 1,
      isFinal: true,
      isQuestion: true,
    },
    {
      id: '2',
      speaker: 'candidate',
      text: 'Sure, I worked on stream processing for four years.',
      timestamp: 2,
      isFinal: true,
      isQuestion: false,
    },
    {
      id: '3',
      speaker: 'interviewer',
      text: 'Makes sense.',
      timestamp: 3,
      isFinal: true,
      isQuestion: false,
    },
  ]);

  assert.equal(q, 'Tell me about your background in distributed systems.');
});
