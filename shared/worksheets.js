// =============================================================================
// HOPE SESSIONS — QUESTION BANK & SCORING
// Shared by the API (which computes the official score) and the UI.
//
// The four worksheets follow the structure of the four source documents
// (strengths, self-care, boundary types, challenging negative thoughts).
// Wording is HOPE's own; edit prompts here freely. Changing a question `id`
// orphans answers already saved under the old id, so keep ids stable.
//
// Question types
//   list3   three short text answers                 admin scores 0..max
//   text    one free-text answer                     admin scores 0..max
//   rating  client rates 1-3 (+ optional focus flag) score defaults to the rating
//   choice  client picks the statement that fits     score defaults to option.points
//   (any question with scored: false is collected but not scored)
// =============================================================================

export const WORKSHEETS = [
  {
    id: 'strengths',
    title: 'Strengths & Qualities',
    tagline: 'Notice what is already good in you.',
    intro:
      'For each prompt, write up to three things. Short answers are perfectly fine — there are no right or wrong answers.',
    icon: 'sparkles',
    questions: [
      { id: 'st_skills', type: 'list3', max: 5, prompt: 'Skills and talents I have' },
      { id: 'st_appearance', type: 'list3', max: 5, prompt: 'Things I appreciate about how I look' },
      { id: 'st_helped', type: 'list3', max: 5, prompt: 'Ways I have supported other people' },
      { id: 'st_values', type: 'list3', max: 5, prompt: 'The things that matter most to me' },
      { id: 'st_compliments', type: 'list3', max: 5, prompt: 'Kind words people have said about me' },
      { id: 'st_overcome', type: 'list3', max: 5, prompt: 'Difficult times I have worked my way through' },
      { id: 'st_unique', type: 'list3', max: 5, prompt: 'What makes me, me' },
      { id: 'st_joy', type: 'list3', max: 5, prompt: 'Moments when I brought happiness to someone' }
    ]
  },
  {
    id: 'selfcare',
    title: 'Self-Care Check-in',
    tagline: 'How well are you looking after yourself?',
    intro:
      'Rate how often or how well you do each of these. Tick “I’d like to focus on this” for anything you want to do more of. Be honest — a low rating is simply useful information.',
    icon: 'heart',
    ratingLabels: { 1: 'Rarely / not well', 2: 'Sometimes / okay', 3: 'Often / well' },
    questions: [
      // Physical
      { id: 'sc_ph_meals', section: 'Body & physical health', type: 'rating', max: 3, prompt: 'Eating nourishing, balanced meals' },
      { id: 'sc_ph_regular', section: 'Body & physical health', type: 'rating', max: 3, prompt: 'Keeping to regular mealtimes' },
      { id: 'sc_ph_move', section: 'Body & physical health', type: 'rating', max: 3, prompt: 'Moving my body or exercising' },
      { id: 'sc_ph_sleep', section: 'Body & physical health', type: 'rating', max: 3, prompt: 'Getting enough good-quality sleep' },
      { id: 'sc_ph_water', section: 'Body & physical health', type: 'rating', max: 3, prompt: 'Drinking enough water through the day' },
      { id: 'sc_ph_checkups', section: 'Body & physical health', type: 'rating', max: 3, prompt: 'Keeping up with GP, dental and health check-ups' },
      { id: 'sc_ph_rest', section: 'Body & physical health', type: 'rating', max: 3, prompt: 'Resting properly when I’m unwell' },
      { id: 'sc_ph_overall', section: 'Body & physical health', type: 'rating', max: 3, prompt: 'Overall, how I care for my body' },
      // Emotional
      { id: 'sc_em_breaks', section: 'Mind & emotions', type: 'rating', max: 3, prompt: 'Taking real time off from work or study' },
      { id: 'sc_em_hobbies', section: 'Mind & emotions', type: 'rating', max: 3, prompt: 'Making time for hobbies I enjoy' },
      { id: 'sc_em_screens', section: 'Mind & emotions', type: 'rating', max: 3, prompt: 'Switching off from my phone and notifications' },
      { id: 'sc_em_express', section: 'Mind & emotions', type: 'rating', max: 3, prompt: 'Letting my feelings out in healthy ways (talking, writing, music, art)' },
      { id: 'sc_em_achieve', section: 'Mind & emotions', type: 'rating', max: 3, prompt: 'Giving myself credit for what I achieve' },
      { id: 'sc_em_comfort', section: 'Mind & emotions', type: 'rating', max: 3, prompt: 'Doing small things that comfort and calm me' },
      { id: 'sc_em_share', section: 'Mind & emotions', type: 'rating', max: 3, prompt: 'Talking through my worries with someone I trust' },
      { id: 'sc_em_overall', section: 'Mind & emotions', type: 'rating', max: 3, prompt: 'Overall, how I care for my emotional wellbeing' },
      // Social
      { id: 'sc_so_time', section: 'Relationships & connection', type: 'rating', max: 3, prompt: 'Spending quality time with people I enjoy' },
      { id: 'sc_so_home', section: 'Relationships & connection', type: 'rating', max: 3, prompt: 'Staying in touch with family and friends back home' },
      { id: 'sc_so_new', section: 'Relationships & connection', type: 'rating', max: 3, prompt: 'Building new connections where I live now' },
      { id: 'sc_so_partner', section: 'Relationships & connection', type: 'rating', max: 3, prompt: 'Making time for my partner (if I have one)' },
      { id: 'sc_so_ask', section: 'Relationships & connection', type: 'rating', max: 3, prompt: 'Asking for help when I need it' },
      { id: 'sc_so_overall', section: 'Relationships & connection', type: 'rating', max: 3, prompt: 'Overall, how I care for my relationships' },
      // Spiritual / meaning
      { id: 'sc_sp_nature', section: 'Meaning & reflection', type: 'rating', max: 3, prompt: 'Spending time outdoors or in nature' },
      { id: 'sc_sp_quiet', section: 'Meaning & reflection', type: 'rating', max: 3, prompt: 'Prayer, meditation or quiet reflection' },
      { id: 'sc_sp_values', section: 'Meaning & reflection', type: 'rating', max: 3, prompt: 'Living in a way that fits my values' },
      { id: 'sc_sp_cause', section: 'Meaning & reflection', type: 'rating', max: 3, prompt: 'Giving time to a community or cause I care about' },
      { id: 'sc_sp_overall', section: 'Meaning & reflection', type: 'rating', max: 3, prompt: 'Overall, how I nurture meaning in my life' },
      // Work
      { id: 'sc_wk_grow', section: 'Work & study', type: 'rating', max: 3, prompt: 'Growing my skills at work or study' },
      { id: 'sc_wk_no', section: 'Work & study', type: 'rating', max: 3, prompt: 'Saying no when my workload is too much' },
      { id: 'sc_wk_pause', section: 'Work & study', type: 'rating', max: 3, prompt: 'Taking short breaks during the working day' },
      { id: 'sc_wk_balance', section: 'Work & study', type: 'rating', max: 3, prompt: 'Keeping work and personal life in balance' },
      { id: 'sc_wk_voice', section: 'Work & study', type: 'rating', max: 3, prompt: 'Speaking up for fair treatment and my needs at work' },
      { id: 'sc_wk_overall', section: 'Work & study', type: 'rating', max: 3, prompt: 'Overall, how I look after myself at work' }
    ]
  },
  {
    id: 'boundaries',
    title: 'Personal Boundaries',
    tagline: 'Where do your limits sit today?',
    intro:
      'For each area, choose the statement that sounds most like you right now, then add a recent example if one comes to mind.',
    icon: 'shield',
    choiceLabels: { porous: 'Porous', healthy: 'Healthy', rigid: 'Rigid' },
    questions: [
      {
        id: 'bd_physical',
        type: 'choice',
        max: 3,
        prompt: 'Physical — personal space and touch',
        options: [
          { key: 'healthy', points: 3, text: 'I’m comfortable with closeness when it feels right, and I say no when it doesn’t.' },
          { key: 'porous', points: 1, text: 'I often allow or start physical closeness even when it doesn’t feel right.' },
          { key: 'rigid', points: 1, text: 'I avoid touch or closeness, even when it would be welcome.' }
        ]
      },
      {
        id: 'bd_emotional',
        type: 'choice',
        max: 3,
        prompt: 'Emotional — your feelings and other people’s',
        options: [
          { key: 'rigid', points: 1, text: 'I keep my feelings to myself and find it hard to make room for others’ feelings.' },
          { key: 'porous', points: 1, text: 'I tend to overshare, or carry other people’s emotions as if they were mine.' },
          { key: 'healthy', points: 3, text: 'I share my feelings with people I trust, at a pace that feels right to me.' }
        ]
      },
      {
        id: 'bd_intellectual',
        type: 'choice',
        max: 3,
        prompt: 'Intellectual — thoughts, opinions and ideas',
        options: [
          { key: 'porous', points: 1, text: 'I usually go along with what others think, even when I disagree.' },
          { key: 'rigid', points: 1, text: 'I find it hard to accept that a different view might be valid.' },
          { key: 'healthy', points: 3, text: 'I can hold my own view while staying open to other people’s.' }
        ]
      },
      {
        id: 'bd_intimate',
        type: 'choice',
        max: 3,
        optional: true,
        prompt: 'Intimate — closeness and intimacy in relationships (optional)',
        options: [
          { key: 'healthy', points: 3, text: 'I’m clear about my own wishes and limits around intimacy.' },
          { key: 'rigid', points: 1, text: 'I shut down my own wishes for intimacy, even when they fit my values.' },
          { key: 'porous', points: 1, text: 'I sometimes go along with intimacy I don’t really want.' }
        ]
      },
      {
        id: 'bd_material',
        type: 'choice',
        max: 3,
        prompt: 'Material — money and belongings',
        options: [
          { key: 'porous', points: 1, text: 'I lend, give or spend more than I can comfortably afford.' },
          { key: 'healthy', points: 3, text: 'I can be generous while still protecting my own needs.' },
          { key: 'rigid', points: 1, text: 'I find it very hard to share money or belongings, even when it’s reasonable.' }
        ]
      },
      {
        id: 'bd_time',
        type: 'choice',
        max: 3,
        prompt: 'Time — how your hours are spent',
        options: [
          { key: 'rigid', points: 1, text: 'I struggle when plans change and rarely leave room for spontaneity.' },
          { key: 'healthy', points: 3, text: 'I make time for what matters to me and can still be flexible.' },
          { key: 'porous', points: 1, text: 'Other people often decide how my time is spent, and what matters gets squeezed out.' }
        ]
      }
    ]
  },
  {
    id: 'thoughts',
    title: 'Challenging Negative Thoughts',
    tagline: 'Look at a difficult thought from every side.',
    intro:
      'Pick one negative thought that has been bothering you. Write it down, then work through the questions to test it and find a more balanced view.',
    icon: 'brain',
    questions: [
      { id: 'th_thought', type: 'text', scored: false, max: 0, prompt: 'The negative thought I want to work on', placeholder: 'e.g. “I’m not good enough for this job.”' },
      { id: 'th_for', type: 'text', max: 5, prompt: 'What facts or experiences seem to support this thought?' },
      { id: 'th_against', type: 'text', max: 5, prompt: 'What facts or experiences don’t fit with this thought?' },
      { id: 'th_assume', type: 'text', max: 5, prompt: 'Am I assuming anything I can’t actually prove? What?' },
      { id: 'th_friend', type: 'text', max: 5, prompt: 'If a close friend had this thought, what would I say to them?' },
      { id: 'th_future', type: 'text', max: 5, prompt: 'How much will this matter in a year? In five years?' },
      { id: 'th_balanced', type: 'text', max: 5, prompt: 'Seen more hopefully, how could I rephrase this thought?' }
    ]
  }
];

export const WORKSHEET_IDS = WORKSHEETS.map((w) => w.id);
export const WORKSHEET_BY_ID = Object.fromEntries(WORKSHEETS.map((w) => [w.id, w]));

// Practitioner scale for free-text answers (0..5)
export const TEXT_SCALE = [
  { value: 0, label: 'Not addressed' },
  { value: 1, label: 'Minimal' },
  { value: 2, label: 'Emerging' },
  { value: 3, label: 'Moderate' },
  { value: 4, label: 'Good' },
  { value: 5, label: 'Strong' }
];

export const BANDS = [
  { min: 80, key: 'flourishing', label: 'Flourishing', message: 'You are showing strong self-awareness and healthy habits. Keep nurturing them.' },
  { min: 60, key: 'steady', label: 'Steady', message: 'You have a solid foundation, with a few areas that would benefit from a little more attention.' },
  { min: 40, key: 'growing', label: 'Growing', message: 'You are building awareness. Some areas would benefit from gentle, consistent care.' },
  { min: 0, key: 'care', label: 'Needs gentle care', message: 'Several areas need support right now — that is okay, and it is exactly what your sessions are here for.' }
];

export function bandFor(percent) {
  return BANDS.find((b) => percent >= b.min) || BANDS[BANDS.length - 1];
}

export function isScored(q) {
  return q.scored !== false && q.max > 0;
}

/** True when the client has given any answer to the question. */
export function isAnswered(q, value) {
  if (value == null) return false;
  switch (q.type) {
    case 'list3':
      return Array.isArray(value) && value.some((v) => String(v || '').trim() !== '');
    case 'text':
      return String(value).trim() !== '';
    case 'rating':
      return [1, 2, 3].includes(value?.r);
    case 'choice':
      return Boolean(value?.c);
    default:
      return false;
  }
}

/** Score suggested from the answer itself (rating/choice), or null when a practitioner must judge. */
export function autoScore(q, value) {
  if (!isScored(q) || !isAnswered(q, value)) return null;
  if (q.type === 'rating') return Math.min(q.max, value.r);
  if (q.type === 'choice') {
    const opt = q.options.find((o) => o.key === value.c);
    return opt ? Math.min(q.max, opt.points) : null;
  }
  return null;
}

/**
 * Score that counts for a question:
 *   practitioner score if set → auto score from the answer → 0 if unanswered → null (awaiting practitioner).
 */
export function effectiveScore(q, value, manual) {
  if (!isScored(q)) return null;
  if (typeof manual === 'number' && Number.isFinite(manual)) return clamp(manual, 0, q.max);
  const auto = autoScore(q, value);
  if (auto != null) return auto;
  if (!isAnswered(q, value)) return 0;
  return null;
}

function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, Math.round(n)));
}

/**
 * Compute per-worksheet and overall results.
 * Questions still awaiting a practitioner score count as 0 and are reported in `pending`.
 */
export function computeResult(worksheetIds, answers = {}, scores = {}) {
  const sheets = [];
  let pending = 0;

  for (const wid of worksheetIds) {
    const ws = WORKSHEET_BY_ID[wid];
    if (!ws) continue;
    let got = 0;
    let max = 0;
    let answered = 0;
    let total = 0;
    let wsPending = 0;

    for (const q of ws.questions) {
      if (!isScored(q)) continue;
      // Optional questions left blank are excluded rather than counted against the client.
      if (q.optional && !isAnswered(q, answers[q.id]) && typeof scores[q.id] !== 'number') continue;
      total += 1;
      if (isAnswered(q, answers[q.id])) answered += 1;
      const s = effectiveScore(q, answers[q.id], scores[q.id]);
      if (s == null) wsPending += 1;
      got += s || 0;
      max += q.max;
    }

    pending += wsPending;
    const percent = max > 0 ? Math.round((got / max) * 100) : 0;
    sheets.push({ id: ws.id, title: ws.title, score: got, max, percent, answered, total, pending: wsPending });
  }

  const overall = sheets.length ? Math.round(sheets.reduce((a, s) => a + s.percent, 0) / sheets.length) : 0;
  const band = bandFor(overall);
  return { overall, band: { key: band.key, label: band.label, message: band.message }, worksheets: sheets, pending };
}

/** Self-care questions the client flagged as "I'd like to focus on this". */
export function focusAreas(worksheetIds, answers = {}) {
  if (!worksheetIds.includes('selfcare')) return [];
  return WORKSHEET_BY_ID.selfcare.questions.filter((q) => answers[q.id]?.f).map((q) => q.prompt);
}

/** Answer sanitiser used by the API: keeps only known question ids and well-formed values. */
export function sanitizeAnswers(worksheetIds, input) {
  const out = {};
  if (!input || typeof input !== 'object') return out;
  for (const wid of worksheetIds) {
    const ws = WORKSHEET_BY_ID[wid];
    if (!ws) continue;
    for (const q of ws.questions) {
      const v = input[q.id];
      if (v == null) continue;
      if (q.type === 'list3' && Array.isArray(v)) {
        out[q.id] = [0, 1, 2].map((i) => String(v[i] ?? '').slice(0, 400));
      } else if (q.type === 'text') {
        out[q.id] = String(v).slice(0, 4000);
      } else if (q.type === 'rating' && typeof v === 'object') {
        const r = [1, 2, 3].includes(v.r) ? v.r : null;
        out[q.id] = { r, f: Boolean(v.f) };
      } else if (q.type === 'choice' && typeof v === 'object') {
        const c = q.options.some((o) => o.key === v.c) ? v.c : null;
        out[q.id] = { c, t: String(v.t ?? '').slice(0, 1000) };
      }
    }
  }
  return out;
}

/** Practitioner score sanitiser: numbers within range, or removal when null. */
export function sanitizeScores(worksheetIds, input) {
  const out = {};
  if (!input || typeof input !== 'object') return out;
  for (const wid of worksheetIds) {
    const ws = WORKSHEET_BY_ID[wid];
    if (!ws) continue;
    for (const q of ws.questions) {
      if (!isScored(q)) continue;
      const v = input[q.id];
      if (typeof v === 'number' && Number.isFinite(v)) out[q.id] = clamp(v, 0, q.max);
    }
  }
  return out;
}

export function countQuestions(worksheetIds) {
  return worksheetIds.reduce((n, id) => n + (WORKSHEET_BY_ID[id]?.questions.length || 0), 0);
}
