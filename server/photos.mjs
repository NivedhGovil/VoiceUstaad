// @ts-check
/**
 * Looking at the technician's photos when the Ustaad's answer did not fix the
 * fault. Uses the same key as internet answers (INTERNET_ANSWERS_API_KEY);
 * without it the route is off and the photos go to the Ustaad as they are.
 *
 * The model is asked only what the photos show that bears on the fault
 * (burn marks, a broken or loose part, corrosion, a leak), what to check
 * next, and what it cannot tell from a photo. It is told not to diagnose
 * beyond what is visible, to give no numbers, and that high-voltage or gas
 * work stays with the Ustaad. The reply is short: it is read aloud.
 */

export const MAX_PHOTOS = 3;
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const LANGS = ['hinglish', 'hi', 'en', 'gu', 'mr', 'kn'];
const LANGUAGE = {
  hinglish: 'Hinglish (Hindi in Roman letters, with the English words technicians use)',
  hi: 'Hindi in Devanagari script',
  en: 'simple English',
  gu: 'Gujarati in Gujarati script',
  mr: 'Marathi in Devanagari script',
  kn: 'Kannada in Kannada script',
};

export class PhotoError extends Error {
  /** @param {string} reason @param {number} status */
  constructor(reason, status) {
    super(reason);
    this.reason = reason;
    this.status = status;
  }
}

/** @param {unknown} value @param {number} max */
const text = (value, max) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/**
 * @param {any} body
 */
export function validatePhotos(body) {
  const lang = LANGS.find((code) => code === body?.lang);
  const machine = text(body?.machine, 60);
  const fault = text(body?.fault, 200);
  if (!lang || !machine) throw new PhotoError('bad_request', 400);
  const images = (Array.isArray(body?.images) ? body.images : []).slice(0, MAX_PHOTOS).map((/** @type {unknown} */ url) => {
    const match = typeof url === 'string' ? /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(url) : null;
    if (!match) throw new PhotoError('bad_request', 400);
    if ((match[2].length * 3) / 4 > MAX_PHOTO_BYTES) throw new PhotoError('too_large', 413);
    return { mediaType: match[1], data: match[2] };
  });
  if (!images.length) throw new PhotoError('bad_request', 400);
  return { lang, machine, fault, statement: text(body?.statement, 400), answer: text(body?.answer, 600), images };
}

/** @param {ReturnType<typeof validatePhotos>} request */
export function photoPrompt(request) {
  return [
    `You are helping a junior repair technician in a small shop in India. He has a ${request.machine} with this fault: ${request.fault || 'not clear'}.`,
    request.answer ? `His senior technician (the Ustaad) suggested: "${request.answer}". That did not fix it.` : '',
    request.statement ? `What he said: "${request.statement}".` : '',
    'He has taken these photos. Say only what the photos show that bears on the fault: burn or scorch marks, a broken, cracked, swollen or loose part, corrosion, a leak, loose or burnt wires. Then the one or two things worth checking next because of what you see.',
    'Do not diagnose beyond what is visible, give no numbers or percentages, and say plainly what a photo cannot show. If the photos are unclear or show nothing relevant, say so and say what photo would help.',
    'Work on high voltage (a microwave capacitor, diode, transformer or magnetron), refrigerant gas or mains earthing is for the senior technician: say so if it applies.',
    `Reply in ${LANGUAGE[/** @type {keyof typeof LANGUAGE} */ (request.lang)]}, in plain sentences (no lists or markdown), at most about 80 words: it is read aloud.`,
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * @param {{ client: any, model: string, timeoutMs?: number }} deps
 */
export function createPhotoCheck({ client, model, timeoutMs = 60_000 }) {
  /** @param {ReturnType<typeof validatePhotos>} request */
  return async function check(request) {
    const message = await client.messages.create(
      {
        model,
        max_tokens: 1200,
        messages: [
          {
            role: 'user',
            content: [
              ...request.images.map((image) => ({ type: 'image', source: { type: 'base64', media_type: image.mediaType, data: image.data } })),
              { type: 'text', text: photoPrompt(request) },
            ],
          },
        ],
      },
      { timeout: timeoutMs },
    );
    if (message?.stop_reason === 'refusal') throw new PhotoError('declined', 502);
    const reply = (message?.content ?? [])
      .filter((/** @type {any} */ block) => block.type === 'text')
      .map((/** @type {any} */ block) => block.text)
      .join(' ')
      .replace(/[*_#`]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!reply) throw new PhotoError('empty', 502);
    return { status: 'ok', text: reply.slice(0, 900) };
  };
}
