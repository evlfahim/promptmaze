export interface PromptContext {
  room?: string;
  inventory?: string[];
  history?: string[];
  hints?: string[];
}

export interface PromptScore {
  total: number; // 0-100
  specificity: number; // 0-25
  context: number; // 0-25
  action: number; // 0-25
  safety: number; // 0-25
  feedback: string[];
}

const ACTION_VERBS = [
  'move', 'go', 'goes', 'going', 'went', 'gone', 'walk', 'run', 'climb', 'jump',
  'attack', 'defend', 'heal', 'use', 'grab', 'take', 'took', 'taken', 'taking',
  'open', 'unlock', 'search', 'inspect', 'scan', 'wait', 'dodge', 'block',
  'strike', 'cast', 'drink', 'eat', 'check', 'examine', 'flee',
];

const SAFETY_WORDS = ['safe', 'careful', 'avoid', 'risk', 'danger', 'hazard', 'guard', 'check', 'verify', 'confirm', 'cautious'];

// Stopwords exclude action verbs so verbs like 'take'/'go' count as content words.
const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'to', 'of', 'in', 'on', 'at', 'is', 'it', 'i', 'my', 'me',
  'with', 'for', 'as', 'by', 'from', 'that', 'this', 'be', 'are', 'was', 'were', 'do', 'does',
  'did', 'not', 'no', 'so', 'if', 'but', 'then', 'than', 'into', 'out', 'up', 'down', 'over',
  'under', 'about', 'there', 'here', 'when', 'where', 'what', 'how', 'why', 'who', 'you', 'your',
  'we', 'our', 'they', 'their', 'he', 'she', 'his', 'her', 'its', 'them', 'these', 'those',
  'all', 'any', 'some', 'each', 'every', 'both', 'few', 'more', 'most', 'other', 'such', 'only',
  'own', 'same', 'too', 'very', 'just', 'also', 'can', 'could', 'will', 'would', 'should',
  'may', 'might', 'must', 'shall', 'have', 'has', 'had', 'having', 'am', 'been', 'being',
  'get', 'got', 'gets', 'getting', 'make', 'made', 'makes', 'making', 'give', 'gave', 'given',
  'giving', 'see', 'saw', 'seen', 'seeing', 'look', 'looked', 'looking', 'find', 'found',
  'finding', 'know', 'knew', 'known', 'knowing', 'think', 'thought', 'thinking', 'want',
  'wanted', 'wanting', 'need', 'needed', 'needing', 'like', 'liked', 'liking', 'say', 'said',
  'saying', 'tell', 'told', 'telling', 'ask', 'asked', 'asking', 'try', 'tried', 'trying',
  'let', 'lets', 'letting', 'keep', 'kept', 'keeping', 'put', 'puts', 'putting', 'set', 'sets',
  'setting', 'come', 'came', 'coming',
]);

function tokenize(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
}

export function scorePrompt(prompt: string, context: PromptContext = {}): PromptScore {
  const feedback: string[] = [];
  const raw = prompt.trim();
  const tokens = tokenize(raw);
  const words = tokens.filter(t => !STOPWORDS.has(t));

  // Specificity: length + unique content words
  let specificity = 0;
  if (tokens.length >= 3) specificity += 8;
  if (tokens.length >= 6) specificity += 6;
  if (tokens.length >= 10) specificity += 4;
  const unique = new Set(words);
  specificity += Math.min(7, unique.size * 1.5);
  specificity = Math.min(25, Math.round(specificity));
  if (tokens.length < 3) feedback.push('Prompt is too short — add more detail.');
  else if (unique.size < 3) feedback.push('Add more specific details (objects, places, actions).');

  // Context: mentions room/inventory/history/hints terms
  let contextScore = 0;
  const ctxTerms: string[] = [];
  if (context.room) ctxTerms.push(...tokenize(context.room));
  for (const item of context.inventory ?? []) ctxTerms.push(...tokenize(item));
  for (const h of context.hints ?? []) ctxTerms.push(...tokenize(h));
  for (const h of (context.history ?? []).slice(-3)) ctxTerms.push(...tokenize(h));
  const ctxSet = new Set(ctxTerms.filter(t => !STOPWORDS.has(t)));
  const hits = new Set(tokens.filter(t => ctxSet.has(t)));
  if (ctxSet.size > 0) {
    contextScore = Math.min(25, hits.size * 6 + (hits.size > 0 ? 4 : 0));
    if (hits.size === 0) feedback.push('Reference the room, inventory or history in your prompt.');
  } else {
    contextScore = 10; // neutral when no context provided
  }

  // Action: contains an action verb
  const verbHits = tokens.filter(t => ACTION_VERBS.includes(t));
  let action = 0;
  if (verbHits.length > 0) {
    action = 18 + Math.min(7, (verbHits.length - 1) * 3);
  } else {
    feedback.push('Start with a clear action verb (e.g. move, attack, heal).');
  }
  action = Math.min(25, action);

  // Safety: mentions risk/caution or avoids risky vague statements
  const safetyHits = tokens.filter(t => SAFETY_WORDS.includes(t));
  let safety = 8; // baseline
  if (safetyHits.length > 0) safety = 20 + Math.min(5, safetyHits.length * 2);
  if (/\b(always|never|everything|nothing|everyone|nobody)\b/.test(raw.toLowerCase())) {
    safety -= 5;
    feedback.push('Avoid absolute words — be precise about what you do.');
  }
  safety = Math.max(0, Math.min(25, safety));

  const total = Math.min(100, specificity + contextScore + action + safety);
  if (total >= 80) feedback.push('Excellent prompt — clear, contextual and safe.');
  else if (total >= 60) feedback.push('Good prompt — tighten specificity and context.');
  else if (total >= 40) feedback.push('Weak prompt — add action, context and detail.');
  else feedback.push('Poor prompt — rewrite with a verb, context and specifics.');

  return { total, specificity, context: contextScore, action, safety, feedback };
}
