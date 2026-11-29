import { useMemo, useState } from 'react';
import { leaveShop, login } from '../../app/actions';
import type { Role } from '../../domain/types';
import { capitalize, makeFmt } from '../../i18n/format';
import { ustaadIdFor } from '../../kb/kb';
import { tradeOf } from '../../lexicon';
import { useApp } from '../context';
import { LogoMark } from '../icons';
import { Button, Field } from '../kit';
import { UstaadPicker } from '../UstaadPicker';

const ROLES: Role[] = ['technician', 'ustaad', 'owner'];

/**
 * The login portal. A person picks their name from a list; a technician also
 * sees which Ustaad they turn to for each machine and can change it, because
 * the Ustaad varies by product. There is no password.
 */
export function LoginScreen() {
  const { db, shop, lang, t } = useApp();
  const f = makeFmt(lang, 'show');
  const [role, setRole] = useState<Role>('technician');
  const [userId, setUserId] = useState('');
  /** Only what the person changed by hand; everything else follows their saved choices and the shop's list. */
  const [changed, setChanged] = useState<Record<string, string>>({});

  const people = db.users.filter((u) => u.role === role && u.active !== false);
  const person = people.find((u) => u.id === userId);
  const machines = tradeOf(db.shop).machines;

  const ustaads = useMemo(() => {
    const filled: Record<string, string> = {};
    if (!person) return filled;
    for (const machine of machines) {
      filled[machine.id] = changed[machine.id] ?? ustaadIdFor(db, person.id, machine.id) ?? '';
    }
    return filled;
  }, [db, person, machines, changed]);

  const covers = person?.role === 'ustaad' ? machines.filter((m) => db.shop.ustaadByMachine?.[m.id] === person.id) : [];

  const pickRole = (next: Role) => {
    setRole(next);
    setUserId('');
    setChanged({});
  };

  return (
    <main className="login" data-testid="login-screen">
      <div className="login__brand">
        <LogoMark size={44} />
        <div>
          <strong>Voice Ustaad</strong>
          <span>
            {shop.name}
            {shop.city ? ` · ${shop.city}` : ''}
          </span>
        </div>
      </div>

      <h1>{t('login.title')}</h1>
      <p className="login__sub">{t('login.sub')}</p>

      <div className="segmented" role="group" aria-label={t('login.role')}>
        {ROLES.map((r) => (
          <button key={r} type="button" className={role === r ? 'on' : ''} aria-pressed={role === r} onClick={() => pickRole(r)} data-testid={`login-role-${r}`}>
            {t(`role.${r}`)}
          </button>
        ))}
      </div>

      <Field label={t(`login.name.${role}`)}>
        <select
          value={userId}
          onChange={(event) => {
            setUserId(event.target.value);
            setChanged({});
          }}
          data-testid="login-name"
        >
          <option value="">{t('login.choose')}</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </Field>

      {person && person.role !== 'ustaad' && (
        <section className="login__ustaads">
          <p className="sheet__label">{t('login.ustaads')}</p>
          <p className="login__hint">{t('login.ustaads.hint')}</p>
          <UstaadPicker
            db={db}
            value={ustaads}
            onChange={(machine, id) => setChanged((current) => ({ ...current, [machine]: id }))}
            testPrefix="login-ustaad"
          />
        </section>
      )}

      {person?.role === 'ustaad' && (
        <section className="login__ustaads">
          <p className="sheet__label">{t('login.covers')}</p>
          <p className="login__covers" data-testid="login-covers">
            {covers.length ? covers.map((m) => capitalize(f.machine(m.id))).join(', ') : t('login.covers.none')}
          </p>
        </section>
      )}

      <Button
        variant="primary"
        size="lg"
        block
        disabled={!person}
        onClick={() => person && login(person.id, person.role === 'ustaad' ? undefined : ustaads)}
        data-testid="login-start"
      >
        {t('login.start')}
      </Button>
      <p className="login__foot">{t('login.noPassword', { owner: db.users.find((u) => u.role === 'owner')?.name ?? t('role.owner') })}</p>
      <button type="button" className="why why--quiet login__switch" onClick={() => leaveShop()} data-testid="login-switch-shop">
        {t('login.switchShop')}
      </button>
    </main>
  );
}
