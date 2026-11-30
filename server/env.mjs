/**
 * Keys and placeholders.
 *
 * .env.example lists every setting with a placeholder ("your-anthropic-api-key-here").
 * A placeholder copied into .env unchanged is no key at all: it is cleared before any
 * feature reads it, so the feature is simply off and says "Key not set", exactly as
 * with an empty value. Nothing ever tries to call a service with a placeholder.
 */

/** The secrets the app can use. Each switches one optional feature on. */
export const SECRET_NAMES = ['INTERNET_ANSWERS_API_KEY', 'SARVAM_API_KEY', 'WHATSAPP_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'STORIES_REVIEW_KEY', 'WHATSAPP_APP_SECRET', 'WHATSAPP_VERIFY_TOKEN'];

/** Placeholder text, not a value: "your-…", "…-here", "<…>", "changeme", "xxxx". */
export function isPlaceholder(value) {
  const v = String(value ?? '').trim();
  if (!v) return true;
  return /^<.*>$/.test(v) || /^your[-_ ]/i.test(v) || /[-_]here$/i.test(v) || /^(changeme|change-me|placeholder|todo|none|null|undefined|x{3,}|\*{3,})$/i.test(v);
}

/** Clears unset or placeholder secrets from an environment, so every feature sees "no key". Returns the names that were cleared. */
export function clearPlaceholderSecrets(env) {
  const cleared = [];
  for (const name of SECRET_NAMES) {
    if (name in env && isPlaceholder(env[name])) {
      delete env[name];
      cleared.push(name);
    }
  }
  return cleared;
}

/** What a request for a feature without its key gets back: no error thrown, just "Key not set". */
export const keyNotSet = (name) => ({ status: 'error', reason: 'disabled', message: `Key not set: ${name}`, key: name });
