import { PhoneInput } from '../PhoneInput';
import { useState } from 'react';
import { Face } from '../faces';
import {
  addCatalogItem, deleteShop, enterDemo, goScreen, leaveShop, removeCatalogItem, removePerson, resetDemoData, saveShop, setEquipment,
  setMachineUstaad, switchShop, type CatalogKind, type RemoveResult,
} from '../../app/actions';
import { openSheet, requestRecords, showToast } from '../../app/uiState';
import type { CurrencyCode, Lang, User } from '../../domain/types';
import { capitalize, CURRENCIES, makeFmt, labelText } from '../../i18n/format';
import type { UiKey } from '../../i18n/ui';
import { activeUstaads } from '../../kb/kb';
import { ALL_MACHINES, packOf, SHOP_TYPES, tradeOf } from '../../lexicon';
import { isValidUpiId } from '../../store/config';
import { activeShopId, useShops } from '../../store/db';
import { useApp } from '../context';
import { BookIcon, CheckIcon, CrossIcon, HardHatIcon, KeyIcon, PlusIcon, StoreIcon, ToolboxIcon, UserIcon, UsersIcon, WrenchIcon } from '../icons';
import { missingSetup, type SetupGap } from '../../store/newShop';
import { shopKeyOf, storageOn, useSyncState } from '../../store/sync';
import { Button, Field } from '../kit';
import { UstaadPicker } from '../UstaadPicker';

const REMOVE_ERRORS: Record<Exclude<RemoveResult, 'ok'>, UiKey> = {
  'last-ustaad': 'setup.remove.lastUstaad',
  'last-technician': 'setup.remove.lastTechnician',
  owner: 'setup.remove.owner',
};
const LANGS: Lang[] = ['hinglish', 'hi', 'en', 'gu', 'mr', 'kn'];
const KINDS: CatalogKind[] = ['machines', 'parts', 'brands', 'faults'];

/**
 * The owner's Settings: the shop's details, its team and who covers which
 * machine, the equipment and words the app listens for, the demo data, and
 * the shops kept on this device. A change here shows everywhere at once,
 * because every screen reads names from the shop, never from examples.
 */
export function SetupScreen() {
  const { db, t } = useApp();
  return (
    <main className="screen" data-testid="screen-setup">
      <header className="setup__head">
        <h1>{t('set.title')}</h1>
        <p>{t('set.sub')}</p>
      </header>
      <SetupTodo />
      <ShopDetails key={`${db.shop.id}-${db.shop.trade}`} />
      <Team />
      <section className="setup__section">
        <h2>
          <span className="h2icon" aria-hidden="true">
            <WrenchIcon size={18} />
          </span>
          {t('setup.byMachine')}
        </h2>
        <p className="setup__hint">{t('setup.byMachine.hint')}</p>
        <UstaadPicker
          db={db}
          value={Object.fromEntries(tradeOf(db.shop).machines.map((m) => [m.id, db.shop.ustaadByMachine?.[m.id] ?? activeUstaads(db)[0]?.id ?? '']))}
          onChange={setMachineUstaad}
          testPrefix="setup-ustaad"
        />
      </section>
      <Equipment />
      <section className="setup__section" data-testid="setup-dictionary">
        <h2>
          <span className="h2icon" aria-hidden="true">
            <BookIcon size={18} />
          </span>
          {t('set.dictionary')}
        </h2>
        <p className="setup__hint">{t('rec.shopWords')} · {db.words.length}</p>
        <Button variant="plain" size="md" onClick={() => {
            requestRecords('dictionary');
            goScreen('records');
          }} data-testid="setup-open-dictionary">
          {t('set.dictionary.open')}
        </Button>
      </section>
      <ShopKey />
      <DemoData />
      <Shops />
    </main>
  );
}

/** Where the shop is kept, and the key that opens it on another phone or after the browser is cleared. */
function ShopKey() {
  const { db, t } = useApp();
  const sync = useSyncState();
  if (db.shop.demo || !db.shop.id) return null;
  if (!storageOn()) {
    return (
      <section className="setup__section" data-testid="setup-key">
        <h2>
          <span className="h2icon" aria-hidden="true">
            <KeyIcon size={18} />
          </span>
          {t('key.title')}
        </h2>
        <p className="setup__hint" data-testid="setup-key-off">{t('key.off')}</p>
      </section>
    );
  }
  const key = shopKeyOf(db.shop.id);
  const status = sync.state === 'off' ? 'saving' : sync.state;
  return (
    <section className="setup__section" data-testid="setup-key">
      <h2>
          <span className="h2icon" aria-hidden="true">
            <KeyIcon size={18} />
          </span>
          {t('key.title')}
        </h2>
      <p className="setup__hint">{t('key.body')}</p>
      <code className="shopkey" data-testid="setup-key-value">{key}</code>
      <div className="shopkey__row">
        <Button
          variant="plain"
          size="md"
          onClick={() => {
            void navigator.clipboard?.writeText(key).then(() => showToast(t('key.copied')));
          }}
          data-testid="setup-key-copy"
        >
          {t('key.copy')}
        </Button>
        <span className={`shopkey__status shopkey__status--${status}`} data-testid="sync-status" data-state={status}>
          {t(`sync.${status}`)}
        </span>
      </div>
    </section>
  );
}

/** What a shop started early still lacks, each with the place to fill it in. */
function SetupTodo() {
  const { db, t } = useApp();
  const gaps = missingSetup(db);
  if (!db.shop.setupIncomplete || !gaps.length) return null;
  const toShop = () => document.querySelector('[data-testid="setup-shop"]')?.scrollIntoView({ behavior: 'smooth' });
  const open: Record<SetupGap, () => void> = {
    name: toShop,
    city: toShop,
    trade: toShop,
    ustaad: () => openSheet({ type: 'person', role: 'ustaad' }),
    tech: () => openSheet({ type: 'person', role: 'technician' }),
  };
  return (
    <section className="setup__section setup__todo" data-testid="setup-todo">
      <h2>
          <span className="h2icon" aria-hidden="true">
            <CheckIcon size={18} />
          </span>
          {t('setup.todo.title')}
        </h2>
      <p className="setup__hint">{t('setup.todo.body')}</p>
      <ul className="list">
        {gaps.map((gap) => (
          <li key={gap} className="list__item" data-testid={`setup-todo-${gap}`}>
            <span>{t(`setup.todo.${gap}`)}</span>
            <button type="button" className="why" onClick={open[gap]}>
              {t('setup.todo.add')}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ShopDetails() {
  const { db, lang, t } = useApp();
  const shop = db.shop;
  const [form, setForm] = useState({
    name: shop.name,
    city: shop.city,
    location: shop.location ?? '',
    trade: shop.trade,
    tradeName: shop.tradeName ?? '',
    services: shop.services ?? '',
    phone: shop.phone ?? '',
    lang: shop.lang ?? 'hinglish',
    currency: shop.currency ?? 'INR',
    upiId: shop.upiId ?? '',
    upiName: shop.upiName ?? '',
  });
  const [error, setError] = useState<Record<string, string>>({});
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));

  const save = () => {
    const errors: Record<string, string> = {};
    // A shop started early may save its details one at a time.
    if (!shop.setupIncomplete && !form.name.trim()) errors.name = t('ob.required');
    if (!shop.setupIncomplete && !form.city.trim()) errors.city = t('ob.required');
    if (form.upiId.trim() && !isValidUpiId(form.upiId)) errors.upiId = t('shop.upi.bad');
    setError(errors);
    if (Object.keys(errors).length) return;
    saveShop(form);
    showToast(t('set.shop.saved'));
  };

  return (
    <section className="setup__section" data-testid="setup-shop">
      <h2>
          <span className="h2icon" aria-hidden="true">
            <StoreIcon size={18} />
          </span>
          {t('set.shop')}
        </h2>
      <Field label={t('ob.shopName')} error={error.name}>
        <input value={form.name} onChange={(e) => set({ name: e.target.value })} data-testid="set-shop-name" />
      </Field>
      <div className="formgrid formgrid--2">
        <Field label={t('ob.city')} error={error.city}>
          <input value={form.city} onChange={(e) => set({ city: e.target.value })} data-testid="set-shop-city" />
        </Field>
        <Field label={`${t('ob.location')} (${t('ob.optional')})`}>
          <input value={form.location} onChange={(e) => set({ location: e.target.value })} data-testid="set-shop-location" />
        </Field>
      </div>
      <Field label={t('ob.type')}>
        <select value={form.trade} onChange={(e) => set({ trade: e.target.value })} data-testid="set-shop-type">
          {SHOP_TYPES.map((type) => (
            <option key={type.id} value={type.id}>
              {labelText(type.label, lang)}
            </option>
          ))}
        </select>
      </Field>
      {form.trade === 'other' && (
        <Field label={t('ob.tradeName')}>
          <input value={form.tradeName} onChange={(e) => set({ tradeName: e.target.value })} data-testid="set-shop-trade-name" />
        </Field>
      )}
      <Field label={`${t('ob.services')} (${t('ob.optional')})`}>
        <textarea value={form.services} rows={2} onChange={(e) => set({ services: e.target.value })} data-testid="set-shop-services" />
      </Field>
      <div className="formgrid formgrid--2">
        <Field label={`${t('ob.phone')} (${t('ob.optional')})`}>
          <PhoneInput value={form.phone} onChange={(phone) => set({ phone })} testId="set-shop-phone" />
        </Field>
        <Field label={t('ob.currency')}>
          <select value={form.currency} onChange={(e) => set({ currency: e.target.value as CurrencyCode })} data-testid="set-shop-currency">
            {Object.values(CURRENCIES).map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} {c.symbol.trim()}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <p className="sheet__label">{t('ob.lang')}</p>
      <div className="segmented" role="group">
        {LANGS.map((code) => (
          <button key={code} type="button" className={form.lang === code ? 'on' : ''} aria-pressed={form.lang === code} onClick={() => set({ lang: code })} data-testid={`set-shop-lang-${code}`}>
            {t(`lang.${code}`)}
          </button>
        ))}
      </div>
      {form.currency === 'INR' && (
        <div className="formgrid formgrid--2">
          <Field label={t('shop.upi')} hint={t('shop.upi.hint')} error={error.upiId}>
            <input value={form.upiId} onChange={(e) => set({ upiId: e.target.value })} autoCapitalize="none" data-testid="set-shop-upi" />
          </Field>
          <Field label={t('shop.upiName')}>
            <input value={form.upiName} onChange={(e) => set({ upiName: e.target.value })} data-testid="set-shop-upi-name" />
          </Field>
        </div>
      )}
      <Button variant="dark" size="lg" onClick={save} data-testid="set-shop-save">
        {t('set.shop.save')}
      </Button>
    </section>
  );
}

function Team() {
  const { db, t } = useApp();
  const [confirming, setConfirming] = useState('');
  const f = makeFmt(useApp().lang, 'show');
  const machines = tradeOf(db.shop).machines;
  const technicians = db.users.filter((u) => u.role === 'technician' && u.active !== false);
  const ustaads = activeUstaads(db);
  const owner = db.users.find((u) => u.role === 'owner');
  const coveredBy = (ustaad: User): string =>
    machines
      .filter((m) => (db.shop.ustaadByMachine?.[m.id] ?? ustaads[0]?.id) === ustaad.id)
      .map((m) => capitalize(f.machine(m.id)))
      .join(', ');

  const remove = (person: User) => {
    if (confirming !== person.id) {
      setConfirming(person.id);
      return;
    }
    setConfirming('');
    const result = removePerson(person.id);
    showToast(result === 'ok' ? t('setup.removed', { name: person.name }) : t(REMOVE_ERRORS[result]));
  };

  const row = (person: User, detail: string, removable = true) => (
    <div key={person.id} className="list__item list__item--stack" data-testid={`setup-person-${person.id}`}>
      <div className="setup__person">
        <Face person={person} />
        <span className="person__text">
          <strong>{person.name}</strong>
          <span>{detail}</span>
        </span>
      </div>
      <div className="list__actions">
        <button type="button" className="why why--quiet" onClick={() => openSheet({ type: 'person', userId: person.id })} data-testid={`setup-edit-${person.id}`}>
          {t('who.edit')}
        </button>
        {removable && (
          <button type="button" className={`why why--quiet${confirming === person.id ? ' why--danger' : ''}`} onClick={() => remove(person)} data-testid={`setup-remove-${person.id}`}>
            {confirming === person.id ? t('setup.remove.confirm') : t('setup.remove')}
          </button>
        )}
      </div>
    </div>
  );
  const about = (person: User, extra?: string) => [person.designation, person.experience, t(`lang.${person.lang}`), extra].filter(Boolean).join(' · ');

  return (
    <>
      {owner && (
        <section className="setup__section">
          <h2>
          <span className="h2icon" aria-hidden="true">
            <UserIcon size={18} />
          </span>
          {t('role.owner')}
        </h2>
          <div className="list">{row(owner, about(owner, owner.phone), false)}</div>
        </section>
      )}
      <section className="setup__section">
        <h2>
          <span className="h2icon" aria-hidden="true">
            <HardHatIcon size={18} />
          </span>
          {t('setup.ustaads')} <span className="count">{ustaads.length}</span>
        </h2>
        <div className="list" data-testid="setup-ustaads">
          {ustaads.map((person) => row(person, about(person, coveredBy(person) || t('login.covers.none'))))}
        </div>
        <Button variant="plain" size="lg" block icon={<PlusIcon size={18} />} onClick={() => openSheet({ type: 'person', role: 'ustaad' })} data-testid="setup-add-ustaad">
          {t('setup.addUstaad')}
        </Button>
      </section>
      <section className="setup__section">
        <h2>
          <span className="h2icon" aria-hidden="true">
            <UsersIcon size={18} />
          </span>
          {t('setup.technicians')} <span className="count">{technicians.length}</span>
        </h2>
        <div className="list" data-testid="setup-technicians">
          {technicians.map((person) => row(person, about(person)))}
        </div>
        <Button variant="plain" size="lg" block icon={<PlusIcon size={18} />} onClick={() => openSheet({ type: 'person', role: 'technician' })} data-testid="setup-add-technician">
          {t('setup.addTechnician')}
        </Button>
      </section>
    </>
  );
}

function Equipment() {
  const { db, lang, t } = useApp();
  const f = makeFmt(lang, 'show');
  const pack = packOf(db.shop.trade);
  const chosen = db.shop.equipment ?? pack.machines;
  const offered = pack.id === 'other' ? ALL_MACHINES().map((m) => m.id) : [...new Set([...pack.machines, ...chosen])];
  const [kind, setKind] = useState<CatalogKind>('machines');
  const [name, setName] = useState('');
  const [words, setWords] = useState('');
  const [error, setError] = useState('');

  const add = () => {
    const result = addCatalogItem(
      kind,
      name,
      words.split(',').map((w) => w.trim()).filter(Boolean),
    );
    if (result === 'ok') {
      showToast(t('set.add.done', { name: name.trim() }));
      setName('');
      setWords('');
      setError('');
    } else setError(t(result === 'empty' ? 'ob.required' : 'set.add.known'));
  };

  return (
    <section className="setup__section" data-testid="setup-equipment">
      <h2>
          <span className="h2icon" aria-hidden="true">
            <ToolboxIcon size={18} />
          </span>
          {t('set.equipment')}
        </h2>
      <p className="setup__hint">{t('set.equipment.hint')}</p>
      <p className="sheet__label">{t('set.builtin')}</p>
      <div className="chipgrid">
        {offered.map((id) => {
          const on = chosen.includes(id);
          return (
            <button
              key={id}
              type="button"
              className={`chipbtn${on ? ' on' : ''}`}
              aria-pressed={on}
              onClick={() => setEquipment(on ? chosen.filter((m) => m !== id) : [...chosen, id])}
              data-testid={`set-equip-${id}`}
            >
              {capitalize(f.machine(id))}
            </button>
          );
        })}
      </div>
      {KINDS.some((k) => db.shop.catalog?.[k]?.length) && (
        <>
          <p className="sheet__label">{t('set.added')}</p>
          <div className="chipgrid" data-testid="set-added">
            {KINDS.flatMap((k) =>
              (db.shop.catalog?.[k] ?? []).map((item) => (
                <span key={item.id} className="chipbtn chipbtn--static" data-testid="set-added-item">
                  <small>{t(`set.kind.${k}`)}</small> {item.name}
                  {item.words.length ? <small> ({item.words.join(', ')})</small> : null}
                  <button type="button" aria-label={t('delete')} onClick={() => removeCatalogItem(k, item.id)} data-testid={`set-added-remove-${item.id}`}>
                    <CrossIcon size={14} />
                  </button>
                </span>
              )),
            )}
          </div>
        </>
      )}
      <div className="segmented" role="group">
        {KINDS.map((k) => (
          <button key={k} type="button" className={kind === k ? 'on' : ''} aria-pressed={kind === k} onClick={() => setKind(k)} data-testid={`set-kind-${k}`}>
            {t(`set.kind.${k}`)}
          </button>
        ))}
      </div>
      <div className="formgrid formgrid--2">
        <Field label={t('set.add.name')} error={error}>
          <input value={name} onChange={(e) => setName(e.target.value)} data-testid="set-add-name" />
        </Field>
        <Field label={`${t('set.add.words')} (${t('ob.optional')})`}>
          <input value={words} onChange={(e) => setWords(e.target.value)} data-testid="set-add-words" />
        </Field>
      </div>
      <Button variant="dark" size="md" icon={<PlusIcon size={16} />} onClick={add} data-testid="set-add-go">
        {t('set.add.go')}
      </Button>
    </section>
  );
}

function DemoData() {
  const { db, t } = useApp();
  return (
    <section className="setup__section" data-testid="setup-demo">
      <h2>{t('set.demo')}</h2>
      <p className="setup__hint">{t('set.demo.body')}</p>
      <div className="list__actions">
        {!db.shop.demo && (
          <Button variant="plain" size="md" onClick={() => enterDemo()} data-testid="set-demo-open">
            {t('set.demo.open')}
          </Button>
        )}
        <Button
          variant="plain"
          size="md"
          onClick={() => {
            resetDemoData();
            showToast(t('set.demo.done'));
          }}
          data-testid="set-demo-reset"
        >
          {t('set.demo.reset')}
        </Button>
      </div>
    </section>
  );
}

function Shops() {
  const { t } = useApp();
  const shops = useShops().filter((s) => !s.demo);
  const current = activeShopId();
  const [confirming, setConfirming] = useState('');
  return (
    <section className="setup__section" data-testid="setup-shops">
      <h2>{t('set.shops')}</h2>
      <p className="setup__hint">{t('set.shops.hint')}</p>
      <div className="list">
        {shops.map((shop) => (
          <div key={shop.id} className="list__item list__item--stack" data-testid={`setup-shop-${shop.id}`}>
            <strong>{shop.name}</strong>
            <div className="list__actions">
              {shop.id === current ? (
                <span className="chip chip--ok">{t('set.shops.current')}</span>
              ) : (
                <button type="button" className="why" onClick={() => switchShop(shop.id)}>
                  {t('set.shops.switch')}
                </button>
              )}
              <button
                type="button"
                className={`why why--quiet${confirming === shop.id ? ' why--danger' : ''}`}
                onClick={() => {
                  if (confirming !== shop.id) return setConfirming(shop.id);
                  setConfirming('');
                  void deleteShop(shop.id).then((result) => {
                    if (result === 'failed') showToast(t('shop.delete.failed'));
                  });
                }}
                data-testid={`setup-shop-delete-${shop.id}`}
              >
                {confirming === shop.id ? t('shop.delete.confirm') : t('shop.delete')}
              </button>
            </div>
          </div>
        ))}
      </div>
      <Button variant="plain" size="lg" block icon={<PlusIcon size={18} />} onClick={() => leaveShop()} data-testid="setup-new-shop">
        {t('set.shops.new')}
      </Button>
    </section>
  );
}
