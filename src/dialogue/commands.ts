import type { Command, CommandPeriod, Job, Lang, ResultRow, User } from '../domain/types';
import { customerName, fixDone, machinePhrase, makeFmt, type Fmt } from '../i18n/format';
import { formatDate } from '../jobs/outputs';
import { canSetUp, ustaadQueue, verificationOf } from '../kb/kb';
import {
  isDone, jobStats, jobTime, leaderboard, pendingPayments, periodStart, technicianStats, topFaults, type Period,
} from '../kb/stats';
import { fold, tokenize, words } from '../nlu/normalize';
import type { Parsed } from '../nlu/parse';
import { nameOf, reply, yesNoChoices, type Ctx } from './core';

/**
 * Spoken commands: show, count and change the shop's records by voice.
 *
 * A fixed grammar in Hinglish, Hindi (transliterated), Gujarati and English,
 * read from the words the parser already found. Nothing is guessed: a line
 * matches a command only when it has the command's own words, and every
 * figure in a reply is counted from the records at that moment (kb/stats.ts).
 * Changes (completing a job, recording a payment) are read back and made
 * only on "yes". What a person may ask depends on their role: counts of
 * other people's work and the shop's money are for the owner and the Ustaads.
 */

const set = (...list: string[]) => new Set(list.map((w) => fold(w)));
const SHOW = set('dikhao', 'dikha', 'dikhana', 'dikhaiye', 'dikhaao', 'batao', 'bataiye', 'show', 'list', 'batavo', 'batao', 'dekhao', 'dekhado', 'kholo', 'open', 'find', 'search', 'dhundo', 'dhoondo');
const MINE = set('mera', 'mere', 'meri', 'my', 'mine', 'maru', 'mara', 'mari', 'mujhe', 'apna', 'apne', 'maine', 'mein', 'i');
const PENDING = set('pending', 'baki', 'baaki', 'khule', 'khula', 'khuli', 'adhura', 'adhure', 'remaining', 'bacha', 'bache');
const JOBS = set('job', 'jobs', 'kaam', 'kam', 'repair', 'repairs', 'case', 'cases');
const PREVIOUS = set('pichhla', 'pichla', 'pichhle', 'pichle', 'previous', 'history', 'itihas', 'purana', 'purane', 'pachhla', 'pachla', 'earlier', 'past');
const COUNT = set('kitne', 'kitna', 'kitni', 'many', 'ketla', 'ketli', 'ketlu', 'count', 'ginti', 'number');
const COMPLETED = set('complete', 'completed', 'poore', 'poora', 'pura', 'pure', 'khatam', 'done', 'finish', 'finished', 'puro', 'kiye', 'kiya');
const MARK = set('mark');
const COMPLETE_WORD = set('complete', 'completed', 'poora', 'pura', 'finish');
const THIS = set('ye', 'yeh', 'is', 'this', 'aa', 'current', 'abhi', 'wala', 'vala');
const MOST = set('sabse', 'most', 'top', 'zyada', 'jyada', 'vadhu', 'maximum');
const WHO = set('kaun', 'kisne', 'which', 'who', 'kon', 'kone', 'kis', 'kisi');
const PEOPLE = set('technician', 'technicians', 'mistri', 'karigar');
const COMMON = set('common', 'aam', 'frequent', 'often', 'baar', 'commonly');
const ISSUES = set('dikkat', 'dikkatein', 'problem', 'problems', 'issue', 'issues', 'fault', 'faults', 'kharabi', 'samasya', 'takleef', 'taklif', 'pareshani');
const PAYMENT = set('payment', 'payments', 'paisa', 'paise', 'udhaar', 'udhar', 'bakaya', 'due', 'dues');
const PAID = set('pay', 'paid', 'diya', 'diye', 'de', 'mila', 'mile', 'mil', 'received', 'aaya', 'aya', 'chukaya', 'bhara', 'bharya', 'aapya');
const UPI = set('upi', 'gpay', 'phonepe', 'paytm');
const CASH = set('cash', 'nakad', 'nagad', 'rokda', 'rokad');
const LATER = set('udhaar', 'udhar', 'later', 'baad');
const APPROVAL = set('approval', 'approvals', 'manzoori', 'manjuri', 'approve', 'approved', 'manzoor', 'pakka', 'verified', 'verify');
const FIX = set('fix', 'fixes', 'tarika', 'method', 'methods', 'solution');
const TODAY = set('aaj', 'today', 'aje');
const WEEK = set('hafte', 'hafta', 'week', 'saptah', 'athvadiye', 'athvadiyu');
const MONTH = set('mahine', 'mahina', 'month', 'mahino', 'maas', 'mahinama');

const has = (folds: Set<string>, list: Set<string>): boolean => [...folds].some((w) => list.has(w));

function periodOf(folds: Set<string>): CommandPeriod {
  if (has(folds, TODAY)) return 'today';
  if (has(folds, WEEK)) return 'week';
  if (has(folds, MONTH)) return 'month';
  return 'all';
}

/** Everyone who is not a technician may ask about the shop as a whole. */
const seesShop = (ctx: Ctx): boolean => ctx.user.role !== 'technician' || canSetUp(ctx.db, ctx.user);

/** A person of the shop named in the line, by any part of their name. */
function personNamed(ctx: Ctx, folds: Set<string>): User | undefined {
  return ctx.db.users.find(
    (u) => u.active !== false && words(tokenize(u.name)).some((t) => t.norm.length > 1 && folds.has(t.fold)),
  );
}

/** The open job this technician is on now: the one they last touched. */
function currentOpenJob(ctx: Ctx): Job | undefined {
  return ctx.db.jobs
    .filter((j) => j.status === 'open' && j.technicianId === ctx.user.id)
    .sort((a, b) => b.openedAt - a.openedAt)[0];
}

/** The job a payment most likely belongs to: their latest done job whose payment is not yet recorded or still due. */
function jobAwaitingPayment(ctx: Ctx): Job | undefined {
  return ctx.db.jobs
    .filter((j) => isDone(j) && j.technicianId === ctx.user.id && typeof j.amount === 'number' && (j.payment === undefined || j.payment === 'due'))
    .sort((a, b) => jobTime(b) - jobTime(a))[0];
}

/**
 * The command in this line, if it is one. Lines that describe a repair, a
 * fault or a bill are never commands: those keep their own flows.
 */
export function detectCommand(ctx: Ctx, parsed: Parsed): Command | 'not_allowed' | 'no_open_job' | 'no_payment_job' | null {
  const toks = words(parsed.tokens);
  if (!toks.length) return null;
  const folds = new Set(toks.map((t) => t.fold));
  const describesRepair = !!parsed.fix || parsed.partStatus.length > 0;
  const role = ctx.user.role;

  // "Shah ji ne UPI se pay kiya" / "paisa cash mein mila" / "udhaar rakha".
  const mode = has(folds, UPI) ? 'upi' : has(folds, CASH) ? 'cash' : has(folds, LATER) && has(folds, PAYMENT) ? 'due' : null;
  if (mode && (has(folds, PAID) || has(folds, PAYMENT)) && !describesRepair && role !== 'ustaad') {
    const job = jobAwaitingPayment(ctx);
    return job ? { kind: 'record_payment', jobId: job.id, mode } : 'no_payment_job';
  }
  if (describesRepair || parsed.amount !== undefined || parsed.newWord) return null;

  // "Is job ko complete mark karo" / "mark this job as completed".
  if ((has(folds, MARK) || has(folds, COMPLETE_WORD)) && (has(folds, JOBS) || has(folds, THIS)) && !has(folds, COUNT) && role !== 'ustaad') {
    const job = currentOpenJob(ctx);
    return job ? { kind: 'complete_job', jobId: job.id } : 'no_open_job';
  }

  // "Is mahine kitne job poore hue?" / "Nish ne is mahine kitne job kiye?"
  if (has(folds, COUNT) && (has(folds, JOBS) || has(folds, COMPLETED))) {
    const period = periodOf(folds);
    const person = personNamed(ctx, folds);
    if (person && person.id !== ctx.user.id && !seesShop(ctx)) return 'not_allowed';
    if (!person && has(folds, MINE)) return { kind: 'count_jobs', period, userId: ctx.user.id };
    if (!person && !seesShop(ctx)) return { kind: 'count_jobs', period, userId: ctx.user.id };
    return { kind: 'count_jobs', period, userId: person?.id };
  }

  // "Sabse zyada job kis technician ne kiye?"
  if (has(folds, MOST) && (has(folds, WHO) || has(folds, PEOPLE)) && !has(folds, ISSUES)) {
    return seesShop(ctx) ? { kind: 'top_technician', period: periodOf(folds) } : 'not_allowed';
  }

  // "LG microwave mein sabse common dikkat kya hai?"
  if (has(folds, ISSUES) && (has(folds, COMMON) || has(folds, MOST))) {
    return { kind: 'common_fault', machine: parsed.machine, brand: parsed.brand };
  }

  // "Baaki payment dikhao" / "pending payments".
  if (has(folds, PAYMENT) && (has(folds, PENDING) || has(folds, SHOW))) {
    return seesShop(ctx) ? { kind: 'pending_payments' } : 'not_allowed';
  }

  // "Manzoori ke liye kaun se fix baaki hain?" (Ustaad) / "mera fix approve hua?" (technician)
  if (has(folds, APPROVAL) || (has(folds, FIX) && has(folds, PENDING))) {
    if (role === 'ustaad') {
      if (has(folds, SHOW) || has(folds, PENDING) || has(folds, FIX)) return { kind: 'pending_approvals' };
    } else if (has(folds, FIX) || has(folds, THIS) || has(folds, MINE)) return { kind: 'fix_status' };
  }

  // "Mere khule job dikhao" / "show my pending jobs".
  if (has(folds, JOBS) && has(folds, PENDING) && (has(folds, SHOW) || has(folds, MINE))) return { kind: 'my_open_jobs' };

  // "Pichhla LG microwave repair dikhao" / "shop ki repair history".
  // A line that describes a fault ("pichhle hafte se garam nahi ho raha") is a question about it, not a request for history.
  if (has(folds, PREVIOUS) && (has(folds, SHOW) || has(folds, JOBS)) && !(parsed.symptoms.length && !has(folds, SHOW))) {
    return { kind: 'previous_repairs', machine: parsed.machine, brand: parsed.brand, symptoms: [...parsed.symptoms] };
  }
  if (has(folds, SHOW) && has(folds, JOBS) && !parsed.symptoms.length) {
    return { kind: 'previous_repairs', machine: parsed.machine, brand: parsed.brand, symptoms: [] };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Replies                                                             */
/* ------------------------------------------------------------------ */

type T<P> = Record<Lang, (f: Fmt, p: P) => string>;

const PERIOD: Record<CommandPeriod, Record<Lang, string>> = {
  today: { hinglish: 'Aaj', hi: 'आज', en: 'Today' },
  week: { hinglish: 'Is hafte', hi: 'इस हफ़्ते', en: 'This week' },
  month: { hinglish: 'Is mahine', hi: 'इस महीने', en: 'This month' },
  all: { hinglish: 'Ab tak', hi: 'अब तक', en: 'So far' },
};
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

const M = {
  notAllowed: {
    hinglish: () => 'Ye jaankari malik aur Ustaad ke liye hai. Apne job ke baare mein poochho.',
    hi: () => 'यह जानकारी मालिक और उस्ताद के लिए है। अपने जॉब के बारे में पूछें।',
    en: () => 'That is for the owner and the Ustaads. You can ask about your own jobs.',
  } as T<void>,
  noOpenJob: {
    hinglish: () => 'Aapka koi khula job nahi hai. Kaam ho gaya toh ek line mein bolo: machine, kya badla, kitna paisa.',
    hi: () => 'आपका कोई खुला जॉब नहीं है। काम हो गया तो एक लाइन में बोलें: मशीन, क्या बदला, कितना पैसा।',
    en: () => 'You have no open job. If you finished a repair, say it in one line: the machine, what you replaced, and the amount.',
  } as T<void>,
  noPaymentJob: {
    hinglish: () => 'Aapka koi bill nahi jiska paisa baaki ho. Pehle job poora karo.',
    hi: () => 'आपका कोई बिल नहीं जिसका पैसा बाक़ी हो। पहले जॉब पूरा करें।',
    en: () => 'You have no bill waiting for payment. Finish the job first.',
  } as T<void>,
  myOpenJobs: {
    hinglish: (_f, p) => (p.n ? `Aapke ${p.n} khule job. Sabse naya: ${p.first}.` : 'Aapka koi khula job nahi hai.'),
    hi: (_f, p) => (p.n ? `आपके ${p.n} खुले जॉब। सबसे नया: ${p.first}।` : 'आपका कोई खुला जॉब नहीं है।'),
    en: (_f, p) => (p.n ? `You have ${p.n} open ${p.n === 1 ? 'job' : 'jobs'}. Newest: ${p.first}.` : 'You have no open jobs.'),
  } as T<{ n: number; first: string }>,
  previous: {
    hinglish: (_f, p) => (p.n ? `${p.what}: ${p.n} poore job. Sabse naya ${p.date}: ${p.last}.` : `${p.what}: shop mein abhi koi poora job nahi.`),
    hi: (_f, p) => (p.n ? `${p.what}: ${p.n} पूरे जॉब। सबसे नया ${p.date}: ${p.last}।` : `${p.what}: दुकान में अभी कोई पूरा जॉब नहीं।`),
    en: (_f, p) => (p.n ? `${p.what}: ${p.n} completed ${p.n === 1 ? 'job' : 'jobs'}. Most recent, ${p.date}: ${p.last}.` : `${p.what}: no completed jobs in the shop yet.`),
  } as T<{ what: string; n: number; date: string; last: string }>,
  commonFault: {
    hinglish: (_f, p) => (p.n ? `${p.what} mein sabse aam dikkat: ${p.fault}, ${p.n} job mein. Unmein ${p.v} verified.` : `${p.what}: abhi itne job nahi ki koi aam dikkat bata sakun.`),
    hi: (_f, p) => (p.n ? `${p.what} में सबसे आम दिक्कत: ${p.fault}, ${p.n} जॉब में। उनमें ${p.v} वेरिफ़ाइड।` : `${p.what}: अभी इतने जॉब नहीं कि कोई आम दिक्कत बता सकूँ।`),
    en: (_f, p) => (p.n ? `Most common fault on ${p.what}: ${p.fault}, in ${p.n} jobs, ${p.v} of them verified.` : `${p.what}: not enough jobs yet to name a common fault.`),
  } as T<{ what: string; fault: string; n: number; v: number }>,
  countShop: {
    hinglish: (_f, p) => `${p.period} ${p.n} job poore hue, ${p.v} verified. ${p.open} khule hain.`,
    hi: (_f, p) => `${p.period} ${p.n} जॉब पूरे हुए, ${p.v} वेरिफ़ाइड। ${p.open} खुले हैं।`,
    en: (_f, p) => `${p.period}, ${p.n} ${p.n === 1 ? 'job was' : 'jobs were'} completed, ${p.v} verified. ${p.open} still open.`,
  } as T<{ period: string; n: number; v: number; open: number }>,
  countPerson: {
    hinglish: (_f, p) => `${p.name} ne ${lower(p.period)} ${p.n} job poore kiye, ${p.v} verified.`,
    hi: (_f, p) => `${p.name} ने ${p.period} ${p.n} जॉब पूरे किए, ${p.v} वेरिफ़ाइड।`,
    en: (_f, p) => `${p.period}, ${p.name} completed ${p.n} ${p.n === 1 ? 'job' : 'jobs'}, ${p.v} verified.`,
  } as T<{ name: string; period: string; n: number; v: number }>,
  top: {
    hinglish: (_f, p) => (p.n ? `${p.period} sabse zyada job: ${p.name}, ${p.n} poore, ${p.v} verified.` : `${p.period} koi job poora nahi hua.`),
    hi: (_f, p) => (p.n ? `${p.period} सबसे ज़्यादा जॉब: ${p.name}, ${p.n} पूरे, ${p.v} वेरिफ़ाइड।` : `${p.period} कोई जॉब पूरा नहीं हुआ।`),
    en: (_f, p) => (p.n ? `${p.period}, the most jobs: ${p.name}, ${p.n} completed, ${p.v} verified.` : `${p.period}, no jobs were completed.`),
  } as T<{ period: string; name: string; n: number; v: number }>,
  payments: {
    hinglish: (f, p) => (p.n ? `${p.n} bill ka paisa baaki hai, kul ${f.rs(p.total)}.` : 'Koi paisa baaki nahi likha hai.'),
    hi: (f, p) => (p.n ? `${p.n} बिल का पैसा बाक़ी है, कुल ${f.rs(p.total)}।` : 'कोई पैसा बाक़ी नहीं लिखा है।'),
    en: (f, p) => (p.n ? `${p.n} ${p.n === 1 ? 'bill is' : 'bills are'} unpaid, ${f.rs(p.total)} in all.` : 'No payment is recorded as due.'),
  } as T<{ n: number; total: number }>,
  approvals: {
    hinglish: (_f, p) => (p.fixes || p.questions ? `Aapke paas ${p.fixes} naye fix aur ${p.questions} sawaal baaki.` : 'Abhi kuch baaki nahi.'),
    hi: (_f, p) => (p.fixes || p.questions ? `आपके पास ${p.fixes} नए फ़िक्स और ${p.questions} सवाल बाक़ी।` : 'अभी कुछ बाक़ी नहीं।'),
    en: (_f, p) => (p.fixes || p.questions ? `You have ${p.fixes} new ${p.fixes === 1 ? 'fix' : 'fixes'} and ${p.questions} ${p.questions === 1 ? 'question' : 'questions'} waiting.` : 'Nothing is waiting.'),
  } as T<{ fixes: number; questions: number }>,
  fixStatus: {
    hinglish: (_f, p) =>
      p.state === 'none' ? 'Aapka koi fix manzoori ke liye nahi gaya.'
      : p.state === 'pending' ? `Aapka fix, ${p.what}, abhi ${p.ustaad} ke paas hai. Manzoori baaki.`
      : p.state === 'verified' ? `Aapka fix, ${p.what}, pakka hai.`
      : `Aapka fix, ${p.what}, ${p.ustaad} ne reject kiya. Ye record mein nahi gaya.`,
    hi: (_f, p) =>
      p.state === 'none' ? 'आपका कोई फ़िक्स मंज़ूरी के लिए नहीं गया।'
      : p.state === 'pending' ? `आपका फ़िक्स, ${p.what}, अभी ${p.ustaad} के पास है। मंज़ूरी बाक़ी।`
      : p.state === 'verified' ? `आपका फ़िक्स, ${p.what}, पक्का है।`
      : `आपका फ़िक्स, ${p.what}, ${p.ustaad} ने रिजेक्ट किया। यह रिकॉर्ड में नहीं गया।`,
    en: (_f, p) =>
      p.state === 'none' ? 'None of your fixes is waiting for approval.'
      : p.state === 'pending' ? `Your fix, ${p.what}, is with ${p.ustaad}, waiting for approval.`
      : p.state === 'verified' ? `Your fix, ${p.what}, is approved.`
      : `Your fix, ${p.what}, was rejected by ${p.ustaad}. It is not in the record.`,
  } as T<{ state: 'none' | 'pending' | 'verified' | 'rejected'; what: string; ustaad: string }>,
  confirmComplete: {
    hinglish: (_f, p) => `${p.what} ka kaam poora mark karun? Yes ya no?`,
    hi: (_f, p) => `${p.what} का काम पूरा मार्क करूँ? हाँ या ना?`,
    en: (_f, p) => `Mark ${p.what} as completed? Yes or no?`,
  } as T<{ what: string }>,
  confirmPayment: {
    hinglish: (f, p) => `${p.what}, ${f.rs(p.amount)}: ${p.mode === 'due' ? 'paisa baaki' : `${p.modeLabel} se mila`}, likh doon? Yes ya no?`,
    hi: (f, p) => `${p.what}, ${f.rs(p.amount)}: ${p.mode === 'due' ? 'पैसा बाक़ी' : `${p.modeLabel} से मिला`}, लिख दूँ? हाँ या ना?`,
    en: (f, p) => `${p.what}, ${f.rs(p.amount)}: ${p.mode === 'due' ? 'payment still due' : `paid by ${p.modeLabel}`}. Record it? Yes or no?`,
  } as T<{ what: string; amount: number; mode: 'cash' | 'upi' | 'due'; modeLabel: string }>,
};

/** "Shah ji ka LG microwave". */
function jobLabel(ctx: Ctx, f: Fmt, job: Job): string {
  const machine = machinePhrase(f, job.machine, job.brand);
  const who = customerName(ctx.lang, job.customer);
  if (!who) return machine;
  return ctx.lang === 'en' ? `${who}'s ${machine}` : ctx.lang === 'hi' ? `${who} का ${machine}` : `${who} ka ${machine}`;
}

/** Names and labels put into a reply are written in the person's language. */
const fmtOf = (ctx: Ctx): Fmt => makeFmt(ctx.lang, 'show');

const PERIOD_OF: Record<CommandPeriod, Period> = { today: 'today', week: 'week', month: 'month', all: 'all' };

/** Answer a command that only shows or counts. Changes go through `askToConfirm`. */
export function answerCommand(ctx: Ctx, command: Command): void {
  const { db, lang } = ctx;
  const f = fmtOf(ctx);
  const rows = (list: ResultRow[]) => list.slice(0, 8);
  switch (command.kind) {
    case 'my_open_jobs': {
      const open = db.jobs.filter((j) => j.status === 'open' && j.technicianId === ctx.user.id).sort((a, b) => b.openedAt - a.openedAt);
      reply(ctx, M.myOpenJobs, { n: open.length, first: open[0] ? jobLabel(ctx, f, open[0]) : '' }, {
        tone: 'info',
        card: { type: 'results', rows: rows(open.map((j) => ({ kind: 'job', jobId: j.id }))), open: { section: 'jobs' } },
      });
      return;
    }
    case 'previous_repairs': {
      const done = db.jobs
        .filter((j) => isDone(j) && (!command.machine || j.machine === command.machine) && (!command.brand || j.brand === command.brand))
        .filter((j) => !command.symptoms.length || command.symptoms.some((s) => j.symptoms.includes(s)))
        .sort((a, b) => jobTime(b) - jobTime(a));
      const what = command.machine ? machinePhrase(f, command.machine, command.brand) : { hinglish: 'Shop ka repair record', hi: 'दुकान का रिपेयर रिकॉर्ड', en: "The shop's repair history" }[lang];
      const last = done[0];
      reply(
        ctx,
        M.previous,
        { what, n: done.length, date: last ? formatDate(jobTime(last), lang) : '', last: last ? [jobLabel(ctx, f, last), last.fix ? fixDone(f, last.fix) : ''].filter(Boolean).join(', ') : '' },
        { tone: 'info', card: { type: 'results', rows: rows(done.map((j) => ({ kind: 'job', jobId: j.id }))), open: { section: 'jobs', query: command.machine ? what : undefined } } },
      );
      return;
    }
    case 'common_fault': {
      const all = topFaults(db, 50).filter((x) => !command.machine || x.machine === command.machine);
      const scoped = command.brand
        ? all.map((x) => {
            const jobs = db.jobs.filter((j) => isDone(j) && j.machine === x.machine && j.brand === command.brand && j.symptoms.includes(x.symptom));
            return { ...x, count: jobs.length, verified: jobs.filter((j) => verificationOf(db, j) === 'verified').length };
          }).filter((x) => x.count > 0).sort((a, b) => b.count - a.count)
        : all;
      const top = scoped[0];
      const what = command.machine ? machinePhrase(f, command.machine, command.brand) : { hinglish: 'Shop', hi: 'दुकान', en: 'the shop' }[lang];
      reply(ctx, M.commonFault, { what, fault: top ? f.symptom(top.symptom) : '', n: top?.count ?? 0, v: top?.verified ?? 0 }, {
        tone: 'info',
        card: { type: 'results', rows: rows(scoped.slice(0, 5).map((x) => ({ kind: 'fault', machine: x.machine, symptom: x.symptom, count: x.count, verified: x.verified }))), open: { section: 'knowledge' } },
      });
      return;
    }
    case 'count_jobs': {
      const since = periodStart(PERIOD_OF[command.period], ctx.now);
      const period = PERIOD[command.period][lang];
      if (command.userId) {
        const person = db.users.find((u) => u.id === command.userId) as User;
        const s = technicianStats(db, person, since);
        const name = person.id === ctx.user.id ? { hinglish: 'Aap', hi: 'आप', en: 'You' }[lang] : person.name;
        reply(ctx, M.countPerson, { name, period, n: s.done, v: s.verified }, {
          tone: 'info',
          card: { type: 'results', rows: [{ kind: 'person', userId: person.id, done: s.done, verified: s.verified }], open: { section: 'technicians' } },
        });
        return;
      }
      const inPeriod = db.jobs.filter((j) => jobTime(j) >= since);
      const s = jobStats(db, inPeriod);
      reply(ctx, M.countShop, { period, n: s.done, v: s.verified, open: jobStats(db).open }, {
        tone: 'info',
        card: { type: 'results', rows: rows(leaderboard(db, since).filter((x) => x.done).map((x) => ({ kind: 'person', userId: x.user.id, done: x.done, verified: x.verified }))), open: { section: 'jobs' } },
      });
      return;
    }
    case 'top_technician': {
      const since = periodStart(PERIOD_OF[command.period], ctx.now);
      const board = leaderboard(db, since).filter((x) => x.done);
      const top = board[0];
      reply(ctx, M.top, { period: PERIOD[command.period][lang], name: top?.user.name ?? '', n: top?.done ?? 0, v: top?.verified ?? 0 }, {
        tone: 'info',
        card: { type: 'results', rows: rows(board.map((x) => ({ kind: 'person', userId: x.user.id, done: x.done, verified: x.verified }))), open: { section: 'technicians' } },
      });
      return;
    }
    case 'pending_payments': {
      const due = pendingPayments(db);
      reply(ctx, M.payments, { n: due.length, total: due.reduce((sum, j) => sum + (j.amount ?? 0), 0) }, {
        tone: 'info',
        card: { type: 'results', rows: rows(due.map((j) => ({ kind: 'job', jobId: j.id }))), open: { section: 'finance' } },
      });
      return;
    }
    case 'pending_approvals': {
      // Exactly what is waiting for this Ustaad: the same queue the review screen uses.
      const queue = ustaadQueue(db, ctx.user.id);
      const fixes = queue.filter((item) => item.kind === 'fix');
      const questions = queue.filter((item) => item.kind === 'question');
      reply(ctx, M.approvals, { fixes: fixes.length, questions: questions.length }, {
        tone: 'info',
        card: {
          type: 'results',
          rows: rows(
            queue.map((item): ResultRow => (item.kind === 'fix' ? { kind: 'fix', fixRecordId: item.record.id } : { kind: 'question', questionId: item.question.id })),
          ),
          open: { section: 'approvals' },
        },
      });
      return;
    }
    case 'fix_status': {
      const job = db.jobs
        .filter((j) => isDone(j) && j.technicianId === ctx.user.id && !!j.fix && j.source !== 'seed')
        .sort((a, b) => jobTime(b) - jobTime(a))[0];
      const state = job ? verificationOf(db, job) : 'none';
      const record = job ? db.fixes.find((x) => x.machine === job.machine && x.fix === job.fix && x.symptoms.some((s) => job.symptoms.includes(s))) : undefined;
      const ustaad = nameOf(db, record?.decidedBy) || nameOf(db, db.users.find((u) => u.role === 'ustaad')?.id);
      reply(
        ctx,
        M.fixStatus,
        { state: state === 'none' || !job ? 'none' : state, what: job ? [machinePhrase(f, job.machine, job.brand), job.fix ? fixDone(f, job.fix) : ''].join(', ') : '', ustaad },
        { tone: 'info', card: job ? { type: 'results', rows: [{ kind: 'job', jobId: job.id }], open: { section: 'approvals' } } : undefined },
      );
      return;
    }
    default:
      return;
  }
}

/** A change asked for by voice: read it back, and wait for "yes". */
export function askToConfirm(ctx: Ctx, command: Extract<Command, { kind: 'complete_job' | 'record_payment' }>): void {
  const f = fmtOf(ctx);
  const job = ctx.db.jobs.find((j) => j.id === command.jobId) as Job;
  ctx.convo.pending = { kind: 'confirm_command', command };
  if (command.kind === 'complete_job') {
    reply(ctx, M.confirmComplete, { what: jobLabel(ctx, f, job) }, { tone: 'question', choices: yesNoChoices(), card: { type: 'results', rows: [{ kind: 'job', jobId: job.id }] } });
    return;
  }
  const modeLabel = command.mode === 'upi' ? 'UPI' : { hinglish: 'cash', hi: 'नक़द', en: 'cash' }[ctx.lang];
  reply(ctx, M.confirmPayment, { what: jobLabel(ctx, f, job), amount: job.amount ?? 0, mode: command.mode, modeLabel }, {
    tone: 'question',
    choices: yesNoChoices(),
    card: { type: 'results', rows: [{ kind: 'job', jobId: job.id }] },
  });
}

const DONE = {
  cancelled: {
    hinglish: () => 'Theek hai, kuch nahi badla.',
    hi: () => 'ठीक है, कुछ नहीं बदला।',
    en: () => 'Okay, nothing was changed.',
  } as T<void>,
  paid: {
    hinglish: (f, p) => `Likh diya: ${p.what}, ${f.rs(p.amount)}, ${p.mode}.`,
    hi: (f, p) => `लिख दिया: ${p.what}, ${f.rs(p.amount)}, ${p.mode}।`,
    en: (f, p) => `Recorded: ${p.what}, ${f.rs(p.amount)}, ${p.mode}.`,
  } as T<{ what: string; amount: number; mode: string }>,
};

export function commandCancelled(ctx: Ctx): void {
  reply(ctx, DONE.cancelled, undefined, { tone: 'info' });
}

export function paymentSaved(ctx: Ctx, job: Job): void {
  const mode = job.payment === 'upi' ? 'UPI' : job.payment === 'cash' ? { hinglish: 'cash', hi: 'नक़द', en: 'cash' }[ctx.lang] : { hinglish: 'paisa baaki', hi: 'पैसा बाक़ी', en: 'payment due' }[ctx.lang];
  reply(ctx, DONE.paid, { what: jobLabel(ctx, fmtOf(ctx), job), amount: job.amount ?? 0, mode }, { tone: 'success', card: { type: 'job_done', jobId: job.id } });
}

/** Replies for commands that cannot run. */
export function refuseCommand(ctx: Ctx, why: 'not_allowed' | 'no_open_job' | 'no_payment_job'): void {
  const tpl = why === 'not_allowed' ? M.notAllowed : why === 'no_open_job' ? M.noOpenJob : M.noPaymentJob;
  reply(ctx, tpl, undefined, { tone: 'info' });
}
