import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import type { DB, TechPending } from '../src/domain/types';
import { setDeviceLang } from '../src/dialogue/core';
import { technicianTurn } from '../src/dialogue/technician';
import { createSeed, IDS } from '../src/store/seed';
import { CASES, type EvalCase } from './understanding.cases';
import { HELD_OUT } from './understanding.heldout';

/*
 * Scores how each line in the set is understood, end to end through the conversation engine
 * (as typed or as a speech engine's transcript): the intent, the machine, the fix, the amount,
 * and the parts said to be already checked. Internet search and WhatsApp off, a fresh demo shop
 * for every line. Writes eval/results.json and prints a table. Run: npm run eval
 */
const NOW = Date.UTC(2026, 10, 30, 10, 0, 0);

interface Seen {
  intent?: string;
  machine?: string;
  fix?: string;
  amount?: number;
  checked: string[];
}

function understand(c: EvalCase): Seen {
  setDeviceLang(c.lang);
  const before: DB = createSeed(NOW);
  before.users.find((u) => u.id === IDS.rohan)!.lang = c.lang;
  const count = before.convos[IDS.rohan].messages.length;
  const db = technicianTurn(before, { userId: IDS.rohan, text: c.text, source: 'mic', now: NOW + 1000 });
  const convo = db.convos[IDS.rohan];
  const p = convo.pending as (TechPending & Record<string, any>) | null;
  const added = convo.messages.slice(count);
  const draft = p && 'draft' in p ? (p.draft as Record<string, any>) : undefined;
  const query = p && 'query' in p ? (p.query as Record<string, any>) : undefined;
  const ruled: string[] = p && 'ruledOut' in p ? (p.ruledOut as string[]).map((k) => k.slice(k.indexOf(':') + 1)) : [];
  const checked = [...new Set([...ruled, ...((query?.checked as string[]) ?? []), ...(convo.lastDiagnosis?.ruledOut ?? []).map((k) => k.slice(k.indexOf(':') + 1))])];
  let intent: string | undefined;
  if (added.some((m) => (m as { about?: string }).about === 'past_cases')) intent = 'past';
  else if (draft) intent = draft.sendAfter?.toNumber ? 'send' : String(draft.fix ?? '').startsWith('sell:') ? 'sale' : 'job';
  else if (p && ['guide', 'diag_check', 'clarify_symptom', 'confirm_guess', 'web_lookup', 'confirm_escalate', 'ask_machine'].includes(p.kind)) intent = 'help';
  else if (!p && convo.lastDiagnosis) intent = 'help';
  return { intent, machine: draft?.machine ?? query?.machine ?? convo.lastDiagnosis?.machine, fix: draft?.fix, amount: draft?.amount, checked };
}

for (const [name, set] of [['main', CASES], ['held-out', HELD_OUT]] as const)
it(`understanding evaluation: ${name} set`, () => {
  const rows = set.map((c) => {
    const seen = understand(c);
    const ok = {
      intent: seen.intent === c.intent,
      machine: c.machine === undefined ? undefined : seen.machine === c.machine,
      fix: c.fix === undefined ? undefined : seen.fix === c.fix,
      amount: c.amount === undefined ? undefined : seen.amount === c.amount,
      checked: c.checked === undefined ? undefined : c.checked.every((part) => seen.checked.includes(part)),
    };
    const all = Object.values(ok).every((v) => v !== false);
    return { case: c, seen, ok, all };
  });
  const langs = ['en', 'hinglish', 'hi', 'gu', 'mr', 'kn'] as const;
  const fields = ['intent', 'machine', 'fix', 'amount', 'checked'] as const;
  const rate = (list: typeof rows, field?: (typeof fields)[number]) => {
    const scored = field ? list.filter((r) => r.ok[field] !== undefined) : list;
    const right = field ? scored.filter((r) => r.ok[field]).length : scored.filter((r) => r.all).length;
    return { right, total: scored.length };
  };
  const table = langs.map((lang) => {
    const list = rows.filter((r) => r.case.lang === lang);
    return { lang, all: rate(list), ...Object.fromEntries(fields.map((f) => [f, rate(list, f)])) };
  });
  const overall = { lang: 'all', all: rate(rows), ...Object.fromEntries(fields.map((f) => [f, rate(rows, f)])) };
  const fmt = (r: { right: number; total: number }) => `${r.right}/${r.total}`;
  console.log(`\n${name.toUpperCase()} SET (${rows.length} lines)`);
  console.log(['lang      fully   intent  machine fix     amount  checked', ...[...table, overall].map((t: any) => `${t.lang.padEnd(9)} ${[t.all, t.intent, t.machine, t.fix, t.amount, t.checked].map(fmt).map((s) => s.padEnd(7)).join(' ')}`)].join('\n'));
  const misses = rows.filter((r) => !r.all).map((r) => ({ lang: r.case.lang, text: r.case.text, expected: { intent: r.case.intent, machine: r.case.machine, fix: r.case.fix, amount: r.case.amount, checked: r.case.checked }, seen: r.seen }));
  for (const m of misses) console.log(`MISS [${m.lang}] ${m.text}\n   want ${JSON.stringify(m.expected)}\n   got  ${JSON.stringify(m.seen)}`);
  writeFileSync(`${process.env.EVAL_OUT ?? 'eval/results'}.${name}.json`, `${JSON.stringify({ cases: rows.length, byLanguage: table, overall, misses }, null, 2)}\n`);
  setDeviceLang(undefined);
});
