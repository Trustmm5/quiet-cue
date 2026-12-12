export type InterviewStyle = 'concise' | 'star' | 'technical' | 'executive';

export interface PrepContext {
  role: string;
  company: string;
  interviewType: string;
  resumeSummary: string;
  keyProjects: string;
}

export interface AnswerFormat {
  hook: string;
  points: string[];
  example: string;
  watchout: string;
  raw: string;
}

export interface TranscriptEntry {
  id: string;
  speaker: 'interviewer' | 'candidate';
  text: string;
  timestamp: number;
  isFinal: boolean;
  isQuestion: boolean;
}

export interface QAItem {
  id: string;
  question: string;
  answer: AnswerFormat;
  style: InterviewStyle;
  timestamp: number;
}

const QUESTION_STARTERS = [
  'tell me about',
  'walk me through',
  'how would you',
  'how did you',
  'how do you',
  'why did you',
  'why do you',
  'why are you',
  'what is your',
  'what was your',
  'what are the',
  'what happens when',
  'what would you',
  'can you explain',
  'could you explain',
  'can you describe',
  'describe a time',
  'give me an example',
  'compare ',
  'difference between',
  'design a ',
  'architect ',
  'where do you see',
  'when have you',
];

const NON_QUESTION_FILLERS = new Set([
  'yeah',
  'yes',
  'okay',
  'ok',
  'right',
  'sure',
  'got it',
  'makes sense',
  'thank you',
  'thanks',
  'hi',
  'hello',
  'good morning',
  'good afternoon',
  'mm-hmm',
  'uh-huh',
  'interesting',
  'cool',
  'great',
]);

export function detectInterviewQuestion(text: string): boolean {
  const cleaned = text.trim();
  if (cleaned.length < 10) return false;

  const lower = cleaned.toLowerCase().replace(/[.!,]+$/, '').trim();
  if (NON_QUESTION_FILLERS.has(lower)) return false;

  if (cleaned.includes('?')) return true;

  for (const starter of QUESTION_STARTERS) {
    if (lower.startsWith(starter)) return true;
  }

  return /\b(what|why|how|when|where|which|who|explain|describe|walk me through|tell me about)\b/i.test(
    lower
  ) && lower.split(/\s+/).length >= 5;
}

export function shouldAutoTriggerAnswer(
  utterance: string,
  lastTriggeredText: string,
  minLength = 16
): boolean {
  const normalized = utterance.trim().replace(/\s+/g, ' ');
  if (normalized.length < minLength) return false;
  if (normalized.toLowerCase() === lastTriggeredText.trim().toLowerCase()) {
    return false;
  }
  return detectInterviewQuestion(normalized);
}

export function parseStructuredAnswer(raw: string): AnswerFormat {
  const normalized = raw.replace(/\r\n/g, '\n');

  const extractSection = (heading: string, nextHeadings: string[]): string => {
    const escapedNext = nextHeadings.map((h) => `###\\s*${h}`).join('|');
    const pattern = new RegExp(
      `###\\s*${heading}\\s*\\n([\\s\\S]*?)(?=${escapedNext ? `(?:${escapedNext})|` : ''}$)`,
      'i'
    );
    const match = normalized.match(pattern);
    return match ? match[1].trim() : '';
  };

  const hook = extractSection('HOOK', ['POINTS', 'EXAMPLE', 'WATCHOUT']);
  const pointsRaw = extractSection('POINTS', ['EXAMPLE', 'WATCHOUT']);
  const example = extractSection('EXAMPLE', ['WATCHOUT']);
  const watchout = extractSection('WATCHOUT', []);

  const points = pointsRaw
    ? pointsRaw
        .split('\n')
        .map((line) => line.replace(/^\s*(?:[-•]|\*(?!\*)|\d+[.)])\s+/, '').trim())
        .filter(Boolean)
    : [];

  if (!hook && !points.length && !example && !watchout && normalized.trim()) {
    const lines = normalized
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    return {
      hook: lines[0] ?? '',
      points: lines.slice(1, 4).map((l) => l.replace(/^\s*(?:[-•]|\*(?!\*)|\d+[.)])\s+/, '').trim()),
      example: '',
      watchout: '',
      raw,
    };
  }

  return {
    hook,
    points,
    example,
    watchout,
    raw,
  };
}

export function buildInterviewPrompt(params: {
  question: string;
  style: InterviewStyle;
  prep: PrepContext;
  recentTranscript?: string[];
}): { systemInstruction: string; userPrompt: string } {
  const { question, style, prep, recentTranscript = [] } = params;

  const styleGuide: Record<InterviewStyle, string> = {
    concise:
      'Keep every section ultra-scannable for quick eye-level glancing during a live call. Short crisp sentences, strong verbs, max 3 bullets.',
    star:
      'Frame the answer around Situation, Task, Action, and measurable Result. Make the example concrete and first-person ("I led...").',
    technical:
      'Lead with the core architectural trade-off or direct technical mechanism, mention time/space/latency or reliability implications, and include concrete engineering specifics.',
    executive:
      'Lead with business impact, strategic alignment, stakeholder trade-offs, and quantifiable outcomes.',
  };

  const contextLines = [
    prep.role ? `Target Role: ${prep.role}` : '',
    prep.company ? `Target Company: ${prep.company}` : '',
    prep.interviewType ? `Interview Focus: ${prep.interviewType}` : '',
    prep.resumeSummary ? `Candidate Background:\n${prep.resumeSummary}` : '',
    prep.keyProjects ? `Key Projects & Metrics:\n${prep.keyProjects}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const systemInstruction = [
    'You are QuietCue, a real-time teleprompter assistant helping a candidate answer live interview questions smoothly and authentically.',
    'Write in natural, spoken first-person language ("I...", "In my last role...")—never robotic essay prose.',
    styleGuide[style],
    'CRITICAL OUTPUT FORMAT: Always output strictly using these exact 4 markdown headings in order so the teleprompter parser can stream them live:',
    '### HOOK',
    '(One punchy 1-2 sentence opening the candidate can say immediately in the first 3 seconds.)',
    '### POINTS',
    '- **Keyword Anchor**: concise spoken talking point (max 18 words)',
    '- **Keyword Anchor**: concise spoken talking point (max 18 words)',
    '- **Keyword Anchor**: concise spoken talking point (max 18 words)',
    '### EXAMPLE',
    '(2-3 concise sentences tying directly to the candidate background/projects if provided, or a realistic concrete illustration.)',
    '### WATCHOUT',
    '(One brief 1-sentence coaching tip on what pitfall to avoid or likely follow-up.)',
    contextLines ? `\nCANDIDATE CONTEXT:\n${contextLines}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const transcriptBlock = recentTranscript.length
    ? `Recent conversation context:\n${recentTranscript.slice(-4).join('\n')}\n\n`
    : '';

  const userPrompt = `${transcriptBlock}Interviewer question to answer right now:\n"${question.trim()}"`;

  return { systemInstruction, userPrompt };
}

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(length = 6): string {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}

export function buildCompanionUrl(origin: string, roomCode: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const code = normalizeRoomCode(roomCode);
  return `${cleanOrigin}/?companion=${encodeURIComponent(code)}`;
}

export function extractTrailingQuestion(entries: TranscriptEntry[]): string | null {
  for (let i = entries.length - 1; i >= 0; i--) {
    const entry = entries[i];
    if (entry.speaker === 'interviewer' && entry.text.trim().length >= 10) {
      if (entry.isQuestion || detectInterviewQuestion(entry.text)) {
        return entry.text.trim();
      }
    }
  }
  return null;
}
