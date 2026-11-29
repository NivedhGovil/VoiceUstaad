import type { FixAction } from '../domain/types';

/**
 * A name in each reply language, plus optional "say" forms used for speech
 * when the written form would be read out wrongly (for example "LG" or "HV").
 */
export interface Label {
  hinglish: string;
  hi: string;
  en: string;
  /** Devanagari form for a Hindi voice. Defaults to `hi`. */
  sayHi?: string;
  /** Latin form for an English voice. Defaults to `hinglish` / `en`. */
  sayEn?: string;
}

export type Gender = 'm' | 'f';

export interface ClarifyOption {
  label: Label;
  symptoms: string[];
}

export interface MachineDef {
  id: string;
  label: Label;
  gender: Gender;
  /** Every way people say it, in any script, including common mispronunciations. */
  words: string[];
  /** The machine's safety warning. Always spoken before any guidance. */
  safety: Label;
  /** True when opening the machine needs a trained, authorised technician. */
  trainedOnly?: boolean;
  /** Symptoms offered as tap buttons for this machine. */
  symptoms: string[];
  /**
   * The either-or question asked when no symptom was named. Without one, the
   * app shows the machine's symptoms as buttons instead.
   */
  clarify?: { question: Label; options: [ClarifyOption, ClarifyOption] };
  /** Added by the shop itself, not shipped with the app. */
  custom?: boolean;
}

export interface BrandDef {
  id: string;
  name: string;
  sayHi?: string;
  sayEn?: string;
  words: string[];
  custom?: boolean;
}

export interface PartDef {
  id: string;
  label: Label;
  gender: Gender;
  words: string[];
  custom?: boolean;
}

/**
 * A symptom is recognised from concepts found in the same clause, so that
 * "garam nahi ho raha", "garam nathi thatu" and "not heating" all become one tag.
 */
export interface SymptomRule {
  /** Concepts that must all appear in the clause. */
  all: string[];
  /** true: a negation must attach to one of them. false/undefined: none may. */
  neg?: boolean;
  /** Concepts that must NOT appear in the clause. */
  none?: string[];
  /** The clause may contain no other concept at all. */
  alone?: boolean;
  /** Only for these machines. "Thanda hi rehta hai" is a fault on a microwave, not on an AC. */
  machines?: string[];
}

export interface SymptomDef {
  id: string;
  /** fault = something is wrong. observation = something still works ("light chalu hai"). */
  kind: 'fault' | 'observation';
  /** Clause form used in replies: "garam nahi ho raha". */
  label: Label;
  /** Short form for chips and buttons. */
  short: Label;
  rules: SymptomRule[];
  /** Phrases that are this symptom outright, such as English "no cooling". */
  words?: string[];
  custom?: boolean;
}

export interface ConceptDef {
  id: string;
  /** Auxiliary concepts ("aa raha", "kaam") never capture a negation on their own. */
  aux?: boolean;
  words: string[];
  /**
   * Single words that are the concept and its negation at once, as Kannada
   * says them: ತಿರುಗುತ್ತಿಲ್ಲ is "ghoom nahi raha" in one word.
   */
  negWords?: string[];
}

export interface ActionDef {
  action: FixAction | 'check';
  /** Completed ("badla") or recommended ("badal do"). */
  done: boolean;
  words: string[];
}

export interface Trade {
  id: string;
  label: Label;
  /** Spoken before any guidance on equipment the shop added itself. */
  defaultSafety?: Label;
  /** Faults offered as buttons on equipment the shop added itself. */
  defaultSymptoms?: string[];
  machines: MachineDef[];
  brands: BrandDef[];
  parts: PartDef[];
  symptoms: SymptomDef[];
  concepts: ConceptDef[];
  actions: ActionDef[];
}
