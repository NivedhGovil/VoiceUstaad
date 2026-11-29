import { useEffect, useMemo, useState } from 'react';
import { enterDemo, setUpShop, switchShop } from '../../app/actions';
import type { CurrencyCode, Lang } from '../../domain/types';
import { capitalize, CURRENCIES, makeFmt, labelText } from '../../i18n/format';
import { tr, type UiKey } from '../../i18n/ui';
import { HowItWorks } from '../HowItWorks';
import { ALL_MACHINES, packOf, SHOP_TYPES, tradeName } from '../../lexicon';
import { runtimeConfig } from '../../store/config';
import { useShops } from '../../store/db';
import type { PersonDraft, ShopProfile } from '../../store/newShop';
import { ChevronRight, CrossIcon, LogoMark, PlusIcon, ShieldIcon } from '../icons';
import { Button, Field } from '../kit';

/**
 * The first thing anyone sees on a device with no shop open: set up your own
 * shop, or look round the demo shop. The demo is a separate shop with sample
 * records; it never becomes anyone's real shop.
 */

const LANGS: Lang[] = ['hinglish', 'hi', 'en', 'gu', 'mr', 'kn'];
const LANG_LABEL: Record<Lang, string> = { hinglish: 'Hinglish', hi: 'हिन्दी', en: 'English', gu: 'ગુજરાતી', mr: 'मराठी', kn: 'ಕನ್ನಡ' };
const ROLES = ['junior', 'senior', 'apprentice', 'custom'] as const;
const EXPERIENCE = ['', 'lt1', '1to3', '3to5', '5plus'] as const;
type TechRole = (typeof ROLES)[number];
type Experience = (typeof EXPERIENCE)[number];

const firstLang = (): Lang => {
  if (typeof navigator === 'undefined') return 'hinglish';
  const lang = navigator.language?.toLowerCase() ?? '';
  return lang.startsWith('hi') ? 'hi' : 'hinglish';
};

function LangPicker({ value, onChange, lang, testPrefix }: { value: Lang; onChange(lang: Lang): void; lang: Lang; testPrefix: string }) {
  return (
    <div className="segmented" role="group" aria-label={tr('welcome.lang', lang)}>
      {LANGS.map((code) => (
        <button key={code} type="button" className={value === code ? 'on' : ''} aria-pressed={value === code} onClick={() => onChange(code)} data-testid={`${testPrefix}-${code}`}>
          {LANG_LABEL[code]}
        </button>
      ))}
    </div>
  );
}

export function Welcome() {
  const [lang, setLang] = useState<Lang>(firstLang);
  const [setting, setSetting] = useState(false);
  const shops = useShops();
  const t = (key: UiKey, vars?: Record<string, string | number>) => tr(key, lang, vars);

  if (setting) return <Onboarding lang={lang} setLang={setLang} onCancel={() => setSetting(false)} />;

  return (
    <main className="welcome" data-testid="welcome">
      <div className="login__brand">
        <LogoMark size={44} />
        <div>
          <strong>Voice Ustaad</strong>
        </div>
      </div>
      <LangPicker value={lang} onChange={setLang} lang={lang} testPrefix="welcome-lang" />
      <h1>{t('welcome.title')}</h1>
      <p className="login__sub">{t('welcome.sub')}</p>
      <ul className="welcome__points" data-testid="welcome-points">
        <li>
          <strong>{t('welcome.who')}</strong> {t('welcome.who.body')}
        </li>
        <li>
          <strong>{t('welcome.voice')}</strong> {t('welcome.voice.body')}
        </li>
        <li>
          <strong>{t('welcome.verified')}</strong> {t('welcome.verified.body')}
        </li>
      </ul>

      <button type="button" className="welcome__choice welcome__choice--main" onClick={() => setSetting(true)} data-testid="welcome-setup">
        <span>
          <strong>{shops.some((s) => !s.demo) ? t('welcome.another') : t('welcome.setup')}</strong>
          <span>{t('welcome.setup.hint')}</span>
        </span>
        <ChevronRight size={22} />
      </button>
      <button type="button" className="welcome__choice" onClick={() => enterDemo()} data-testid="welcome-demo">
        <span>
          <strong>
            {t('welcome.demo')} <span className="chip chip--warn">{t('welcome.sample')}</span>
          </strong>
          <span>{t('welcome.demo.hint')}</span>
        </span>
        <ChevronRight size={22} />
      </button>

      {shops.some((s) => !s.demo) && (
        <section className="welcome__shops">
          <p className="sheet__label">{t('welcome.shops')}</p>
          <div className="list">
            {shops
              .filter((s) => !s.demo)
              .map((shop) => (
                <button key={shop.id} type="button" className="list__item list__item--button" onClick={() => switchShop(shop.id)} data-testid={`welcome-shop-${shop.id}`}>
                  <strong>{shop.name}</strong>
                  <ChevronRight size={18} />
                </button>
              ))}
          </div>
        </section>
      )}
      <p className="hero__source">
        <ShieldIcon size={16} /> {tr('hero.source', lang)}
      </p>
      <details className="welcome__how">
        <summary data-testid="welcome-how">{t('how.title')}</summary>
        <HowItWorks lang={lang} />
      </details>
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* Onboarding                                                          */
/* ------------------------------------------------------------------ */

interface TechDraft {
  key: number;
  name: string;
  lang: Lang;
  role: TechRole;
  customRole: string;
  experience: Experience;
}

interface Draft {
  name: string;
  ownerName: string;
  city: string;
  location: string;
  trade: string;
  tradeName: string;
  services: string;
  phone: string;
  lang: Lang;
  currency: CurrencyCode;
  equipment: string[];
  own: string[];
  ustaad: { name: string; designation: string; lang: Lang; phone: string };
  techs: TechDraft[];
}

const DRAFT_KEY = 'voice-ustaad:onboarding-draft';

function loadDraft(lang: Lang): Draft {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (raw) return JSON.parse(raw) as Draft;
  } catch {
    /* a fresh draft below */
  }
  return {
    name: runtimeConfig().shopName ?? '',
    ownerName: '',
    city: '',
    location: '',
    trade: '',
    tradeName: '',
    services: '',
    phone: '',
    lang,
    currency: 'INR',
    equipment: [],
    own: [],
    ustaad: { name: '', designation: tr('ob.designation.default', lang), lang, phone: '' },
    techs: [{ key: 1, name: '', lang, role: 'junior', customRole: '', experience: '' }],
  };
}

const STEPS = ['ob.s1', 'ob.s2', 'ob.s3', 'ob.s4'] as const;

function Onboarding({ lang, setLang, onCancel }: { lang: Lang; setLang(lang: Lang): void; onCancel(): void }) {
  const [draft, setDraft] = useState<Draft>(() => loadDraft(lang));
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [newMachine, setNewMachine] = useState('');
  const t = (key: UiKey, vars?: Record<string, string | number>) => tr(key, lang, vars);
  const f = makeFmt(lang, 'show');

  // A half-finished setup survives a refresh.
  useEffect(() => {
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      /* not kept */
    }
  }, [draft]);

  // A field's error goes as soon as it is filled in.
  const clear = (...fields: string[]) =>
    setErrors((current) => (fields.some((field) => field in current) ? Object.fromEntries(Object.entries(current).filter(([key]) => !fields.includes(key))) : current));
  const set = (patch: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    clear(...Object.keys(patch), ...('own' in patch ? ['equipment'] : []));
  };
  const setUstaad = (patch: Partial<Draft['ustaad']>) => {
    setDraft((current) => ({ ...current, ustaad: { ...current.ustaad, ...patch } }));
    if ('name' in patch) clear('ustaadName');
  };
  const setTech = (key: number, patch: Partial<TechDraft>) => {
    setDraft((current) => ({ ...current, techs: current.techs.map((tech) => (tech.key === key ? { ...tech, ...patch } : tech)) }));
    if ('name' in patch) clear('techs');
  };

  const pack = draft.trade ? packOf(draft.trade) : null;
  // "Other" offers the whole catalogue to choose from; a shop type offers its own list.
  const offered = useMemo(() => (pack ? (pack.id === 'other' ? ALL_MACHINES().map((m) => m.id) : pack.machines) : []), [pack]);

  const chooseTrade = (id: string) => {
    const chosen = packOf(id);
    set({ trade: id, equipment: [...chosen.machines] });
  };

  const validate = (index: number): boolean => {
    const next: Record<string, string> = {};
    const need = (value: string, field: string) => {
      if (!value.trim()) next[field] = t('ob.required');
    };
    if (index === 0) {
      need(draft.name, 'name');
      need(draft.ownerName, 'ownerName');
      need(draft.city, 'city');
      if (!draft.trade) next.trade = t('ob.required');
      if (draft.trade === 'other') need(draft.tradeName, 'tradeName');
      if (draft.trade && !draft.equipment.length && !draft.own.length) next.equipment = t('ob.equipment.none');
    }
    if (index === 1) need(draft.ustaad.name, 'ustaadName');
    if (index === 2 && !draft.techs.some((tech) => tech.name.trim())) next.techs = t('ob.needTech');
    setErrors(next);
    return !Object.keys(next).length;
  };

  const go = (to: number) => {
    if (to > step) {
      for (let i = step; i < to; i++) {
        if (!validate(i)) {
          setStep(i);
          return;
        }
      }
    } else setErrors({});
    setStep(to);
    window.scrollTo?.(0, 0);
  };

  const roleText = (tech: TechDraft): string => (tech.role === 'custom' ? tech.customRole.trim() : t(`trole.${tech.role}`));

  const finish = () => {
    for (let i = 0; i < 3; i++) {
      if (!validate(i)) {
        setStep(i);
        return;
      }
    }
    const sameAsType = pack && pack.id !== 'other' && draft.equipment.length === pack.machines.length && pack.machines.every((id) => draft.equipment.includes(id));
    const profile: ShopProfile = {
      name: draft.name,
      ownerName: draft.ownerName,
      city: draft.city,
      location: draft.location,
      trade: draft.trade,
      tradeName: draft.tradeName,
      services: draft.services,
      phone: draft.phone,
      lang: draft.lang,
      currency: draft.currency,
      equipment: sameAsType ? undefined : draft.equipment,
      ownEquipment: draft.own,
    };
    const ustaad: PersonDraft = { name: draft.ustaad.name, lang: draft.ustaad.lang, designation: draft.ustaad.designation, phone: draft.ustaad.phone };
    const techs: PersonDraft[] = draft.techs
      .filter((tech) => tech.name.trim())
      .map((tech) => ({ name: tech.name, lang: tech.lang, designation: roleText(tech), experience: tech.experience ? t(`exp.${tech.experience}`) : undefined }));
    try {
      window.localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* nothing to clear */
    }
    setUpShop(profile, ustaad, techs);
  };

  const addOwn = () => {
    const name = newMachine.trim();
    if (!name || draft.own.some((own) => own.toLowerCase() === name.toLowerCase())) return;
    set({ own: [...draft.own, name] });
    setNewMachine('');
  };

  return (
    <main className="welcome onboard" data-testid="onboarding">
      <header className="onboard__head">
        <div className="login__brand">
          <LogoMark size={36} />
          <strong>Voice Ustaad</strong>
        </div>
        <button type="button" className="why why--quiet" onClick={onCancel} data-testid="ob-cancel">
          {t('ob.cancel')}
        </button>
      </header>
      <div className="onboard__progress" data-testid="ob-progress">
        <span>{t('ob.step', { n: step + 1, total: STEPS.length })}</span>
        <ol>
          {STEPS.map((key, index) => (
            <li key={key} className={index === step ? 'on' : index < step ? 'done' : ''}>
              <span />
              {t(key)}
            </li>
          ))}
        </ol>
      </div>

      {step === 0 && (
        <section className="onboard__step" data-testid="ob-step-1">
          <h1>{t('ob.s1.title')}</h1>
          <p className="login__sub">{t('ob.s1.why')}</p>
          <LangPicker value={lang} onChange={(code) => { setLang(code); set({ lang: code }); }} lang={lang} testPrefix="ob-ui-lang" />
          <Field label={t('ob.shopName')} hint={t('ob.shopName.hint')} error={errors.name}>
            <input value={draft.name} onChange={(e) => set({ name: e.target.value })} autoComplete="organization" data-testid="ob-shop-name" />
          </Field>
          <Field label={t('ob.owner')} hint={t('ob.owner.hint')} error={errors.ownerName}>
            <input value={draft.ownerName} onChange={(e) => set({ ownerName: e.target.value })} autoComplete="name" data-testid="ob-owner" />
          </Field>
          <div className="formgrid formgrid--2">
            <Field label={t('ob.city')} error={errors.city}>
              <input value={draft.city} onChange={(e) => set({ city: e.target.value })} autoComplete="address-level2" data-testid="ob-city" />
            </Field>
            <Field label={`${t('ob.location')} (${t('ob.optional')})`} hint={t('ob.location.hint')}>
              <input value={draft.location} onChange={(e) => set({ location: e.target.value })} data-testid="ob-location" />
            </Field>
          </div>

          <p className="sheet__label">{t('ob.type')}</p>
          {errors.trade && <p className="field__error">{errors.trade}</p>}
          <div className="typegrid" role="radiogroup" aria-label={t('ob.type')}>
            {SHOP_TYPES.map((type) => (
              <button
                key={type.id}
                type="button"
                role="radio"
                aria-checked={draft.trade === type.id}
                className={`typecard${draft.trade === type.id ? ' on' : ''}`}
                onClick={() => chooseTrade(type.id)}
                data-testid={`ob-type-${type.id}`}
              >
                <strong>{labelText(type.label, lang)}</strong>
                <span>{labelText(type.hint, lang)}</span>
              </button>
            ))}
          </div>
          {draft.trade === 'other' && (
            <Field label={t('ob.tradeName')} hint={t('ob.tradeName.hint')} error={errors.tradeName}>
              <input value={draft.tradeName} onChange={(e) => set({ tradeName: e.target.value })} data-testid="ob-trade-name" />
            </Field>
          )}

          {pack && (
            <>
              <p className="sheet__label">{t('ob.equipment')}</p>
              <p className="login__hint">{t('ob.equipment.hint')}</p>
              <div className="chipgrid" data-testid="ob-equipment">
                {offered.map((id) => {
                  const on = draft.equipment.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`chipbtn${on ? ' on' : ''}`}
                      aria-pressed={on}
                      onClick={() => set({ equipment: on ? draft.equipment.filter((m) => m !== id) : [...draft.equipment, id] })}
                      data-testid={`ob-equip-${id}`}
                    >
                      {capitalize(f.machine(id))}
                    </button>
                  );
                })}
                {draft.own.map((name) => (
                  <button key={name} type="button" className="chipbtn on" onClick={() => set({ own: draft.own.filter((own) => own !== name) })} data-testid="ob-equip-own">
                    {name} <CrossIcon size={14} />
                  </button>
                ))}
              </div>
              <div className="inlineadd">
                <input
                  value={newMachine}
                  onChange={(e) => setNewMachine(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') addOwn();
                  }}
                  placeholder={t('ob.equipment.placeholder')}
                  aria-label={t('ob.equipment.placeholder')}
                  data-testid="ob-equip-new"
                />
                <Button variant="dark" size="md" icon={<PlusIcon size={16} />} onClick={addOwn} data-testid="ob-equip-add">
                  {t('ob.equipment.add')}
                </Button>
              </div>
              {errors.equipment && <p className="field__error">{errors.equipment}</p>}
            </>
          )}

          <Field label={`${t('ob.services')} (${t('ob.optional')})`} hint={t('ob.services.hint')}>
            <textarea value={draft.services} onChange={(e) => set({ services: e.target.value })} rows={2} data-testid="ob-services" />
          </Field>
          <div className="formgrid formgrid--2">
            <Field label={`${t('ob.phone')} (${t('ob.optional')})`} hint={t('ob.phone.hint')}>
              <input value={draft.phone} onChange={(e) => set({ phone: e.target.value })} inputMode="tel" autoComplete="tel" data-testid="ob-phone" />
            </Field>
            <Field label={t('ob.currency')} hint={t('ob.currency.hint')}>
              <select value={draft.currency} onChange={(e) => set({ currency: e.target.value as CurrencyCode })} data-testid="ob-currency">
                {Object.values(CURRENCIES).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} {c.symbol.trim()}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <p className="sheet__label">{t('ob.lang')}</p>
          <p className="login__hint">{t('ob.lang.hint')}</p>
          <LangPicker value={draft.lang} onChange={(code) => set({ lang: code })} lang={lang} testPrefix="ob-lang" />
        </section>
      )}

      {step === 1 && (
        <section className="onboard__step" data-testid="ob-step-2">
          <h1>{t('ob.s2.title')}</h1>
          <p className="login__sub">{t('ob.s2.why')}</p>
          <Field label={t('ob.ustaadName')} hint={t('ob.ustaadName.hint')} error={errors.ustaadName}>
            <input value={draft.ustaad.name} onChange={(e) => setUstaad({ name: e.target.value })} data-testid="ob-ustaad-name" />
          </Field>
          <Field label={t('ob.designation')} hint={t('ob.designation.hint')}>
            <input value={draft.ustaad.designation} onChange={(e) => setUstaad({ designation: e.target.value })} data-testid="ob-ustaad-designation" />
          </Field>
          <p className="sheet__label">{t('ob.personLang')}</p>
          <LangPicker value={draft.ustaad.lang} onChange={(code) => setUstaad({ lang: code })} lang={lang} testPrefix="ob-ustaad-lang" />
          <Field label={`${t('ob.contact')} (${t('ob.optional')})`}>
            <input value={draft.ustaad.phone} onChange={(e) => setUstaad({ phone: e.target.value })} inputMode="tel" data-testid="ob-ustaad-phone" />
          </Field>
        </section>
      )}

      {step === 2 && (
        <section className="onboard__step" data-testid="ob-step-3">
          <h1>{t('ob.s3.title')}</h1>
          <p className="login__sub">{t('ob.s3.why')}</p>
          {errors.techs && <p className="field__error">{errors.techs}</p>}
          {draft.techs.map((tech, index) => (
            <div key={tech.key} className="techcard" data-testid={`ob-tech-${index}`}>
              <header>
                <strong>{t('ob.techN', { n: index + 1 })}</strong>
                {draft.techs.length > 1 && (
                  <button
                    type="button"
                    className="why why--quiet"
                    onClick={() => set({ techs: draft.techs.filter((other) => other.key !== tech.key) })}
                    data-testid={`ob-tech-remove-${index}`}
                  >
                    {t('ob.removeTech')}
                  </button>
                )}
              </header>
              <Field label={t('ob.techName')}>
                <input value={tech.name} onChange={(e) => setTech(tech.key, { name: e.target.value })} data-testid={`ob-tech-name-${index}`} />
              </Field>
              <div className="formgrid formgrid--2">
                <Field label={t('ob.techRole')}>
                  <select value={tech.role} onChange={(e) => setTech(tech.key, { role: e.target.value as TechRole })} data-testid={`ob-tech-role-${index}`}>
                    {ROLES.map((role) => (
                      <option key={role} value={role}>
                        {role === 'custom' ? t('ob.techRole.custom') : t(`trole.${role}`)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={`${t('ob.experience')} (${t('ob.optional')})`}>
                  <select value={tech.experience} onChange={(e) => setTech(tech.key, { experience: e.target.value as Experience })} data-testid={`ob-tech-exp-${index}`}>
                    {EXPERIENCE.map((value) => (
                      <option key={value} value={value}>
                        {t(value ? `exp.${value}` : 'exp.none')}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              {tech.role === 'custom' && (
                <Field label={t('ob.techRole.custom')}>
                  <input value={tech.customRole} onChange={(e) => setTech(tech.key, { customRole: e.target.value })} data-testid={`ob-tech-custom-${index}`} />
                </Field>
              )}
              <LangPicker value={tech.lang} onChange={(code) => setTech(tech.key, { lang: code })} lang={lang} testPrefix={`ob-tech-lang-${index}`} />
            </div>
          ))}
          <Button
            variant="plain"
            size="lg"
            block
            icon={<PlusIcon size={18} />}
            onClick={() =>
              set({ techs: [...draft.techs, { key: Math.max(0, ...draft.techs.map((tech) => tech.key)) + 1, name: '', lang: draft.lang, role: 'junior', customRole: '', experience: '' }] })
            }
            data-testid="ob-tech-add"
          >
            {t('ob.addTech')}
          </Button>
        </section>
      )}

      {step === 3 && (
        <section className="onboard__step" data-testid="ob-summary">
          <h1>{t('ob.s4.title')}</h1>
          <p className="login__sub">{t('ob.s4.why')}</p>
          <SummaryCard title={t('ob.sum.shop')} edit={t('ob.edit')} onEdit={() => go(0)} testId="ob-edit-1">
            <p>
              <strong data-testid="ob-sum-shop">{draft.name}</strong>
            </p>
            <p>{[draft.ownerName, [draft.location, draft.city].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}</p>
            <p>{tradeName(draft.trade, draft.tradeName, lang)} · {LANG_LABEL[draft.lang]} · {draft.currency}</p>
            {draft.services && <p className="muted">{draft.services}</p>}
            {draft.phone && <p className="muted">{draft.phone}</p>}
            <p className="muted">
              {t('ob.sum.equipment')}: {[...draft.equipment.map((id) => capitalize(f.machine(id))), ...draft.own].join(', ')}
            </p>
          </SummaryCard>
          <SummaryCard title={t('ob.sum.ustaad')} edit={t('ob.edit')} onEdit={() => go(1)} testId="ob-edit-2">
            <p>
              <strong data-testid="ob-sum-ustaad">{draft.ustaad.name}</strong>
              {draft.ustaad.designation ? ` · ${draft.ustaad.designation}` : ''}
            </p>
            <p className="muted">
              {LANG_LABEL[draft.ustaad.lang]}
              {draft.ustaad.phone ? ` · ${draft.ustaad.phone}` : ''}
            </p>
          </SummaryCard>
          <SummaryCard title={t('ob.sum.team')} edit={t('ob.edit')} onEdit={() => go(2)} testId="ob-edit-3">
            <ul className="onboard__team" data-testid="ob-sum-team">
              {draft.techs
                .filter((tech) => tech.name.trim())
                .map((tech) => (
                  <li key={tech.key}>
                    <strong>{tech.name.trim()}</strong> · {roleText(tech) || t('trole.junior')}
                    {tech.experience ? ` · ${t(`exp.${tech.experience}`)}` : ''} · {LANG_LABEL[tech.lang]}
                  </li>
                ))}
            </ul>
          </SummaryCard>
          <p className="login__hint">
            <ShieldIcon size={14} /> {t('ob.sum.empty')}
          </p>
        </section>
      )}

      <footer className="onboard__foot">
        {step > 0 && (
          <Button variant="plain" size="lg" onClick={() => go(step - 1)} data-testid="ob-back">
            {t('ob.back')}
          </Button>
        )}
        {step < 3 ? (
          <Button variant="primary" size="lg" block onClick={() => go(step + 1)} data-testid="ob-next">
            {t('ob.next')}
          </Button>
        ) : (
          <Button variant="primary" size="lg" block onClick={finish} data-testid="ob-finish">
            {t('ob.finish')}
          </Button>
        )}
      </footer>
    </main>
  );
}

function SummaryCard({ title, edit, onEdit, testId, children }: { title: string; edit: string; onEdit(): void; testId: string; children: React.ReactNode }) {
  return (
    <section className="sumcard">
      <header>
        <span className="sheet__label">{title}</span>
        <button type="button" className="why" onClick={onEdit} data-testid={testId}>
          {edit}
        </button>
      </header>
      {children}
    </section>
  );
}
