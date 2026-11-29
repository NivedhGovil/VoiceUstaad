import { useState } from 'react';
import { removePerson, setMachineUstaad, type RemoveResult } from '../../app/actions';
import { openSheet, showToast } from '../../app/uiState';
import type { User } from '../../domain/types';
import { capitalize, makeFmt } from '../../i18n/format';
import type { UiKey } from '../../i18n/ui';
import { activeUstaads } from '../../kb/kb';
import { getTrade } from '../../lexicon';
import { useApp } from '../context';
import { PlusIcon } from '../icons';
import { Button } from '../kit';
import { UstaadPicker } from '../UstaadPicker';

const REMOVE_ERRORS: Record<Exclude<RemoveResult, 'ok'>, UiKey> = {
  'last-ustaad': 'setup.remove.lastUstaad',
  'last-technician': 'setup.remove.lastTechnician',
  owner: 'setup.remove.owner',
};

/**
 * The owner's page. Hasmukhbhai adds newly empanelled technicians and Ustaads
 * here, and says which Ustaad covers which machine. Technicians see that list
 * at login and can choose differently for themselves.
 */
export function SetupScreen() {
  const { db, lang, t } = useApp();
  const f = makeFmt(lang, 'show');
  const [confirming, setConfirming] = useState('');
  const machines = getTrade(db.shop.trade).machines;
  const technicians = db.users.filter((u) => u.role === 'technician' && u.active !== false);
  const ustaads = activeUstaads(db);
  const shopList: Record<string, string> = Object.fromEntries(machines.map((m) => [m.id, db.shop.ustaadByMachine?.[m.id] ?? ustaads[0]?.id ?? '']));
  const coveredBy = (ustaad: User): string =>
    machines
      .filter((m) => shopList[m.id] === ustaad.id)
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

  const row = (person: User, detail: string) => (
    <div key={person.id} className="list__item list__item--stack" data-testid={`setup-person-${person.id}`}>
      <div className="setup__person">
        <span className={`avatar avatar--${person.role}`}>{person.name.charAt(0).toUpperCase()}</span>
        <span className="person__text">
          <strong>{person.name}</strong>
          <span>{detail}</span>
        </span>
      </div>
      <div className="list__actions">
        <button type="button" className="why why--quiet" onClick={() => openSheet({ type: 'person', userId: person.id })} data-testid={`setup-edit-${person.id}`}>
          {t('who.edit')}
        </button>
        <button type="button" className={`why why--quiet${confirming === person.id ? ' why--danger' : ''}`} onClick={() => remove(person)} data-testid={`setup-remove-${person.id}`}>
          {confirming === person.id ? t('setup.remove.confirm') : t('setup.remove')}
        </button>
      </div>
    </div>
  );

  return (
    <main className="screen" data-testid="screen-setup">
      <header className="setup__head">
        <h1>{t('setup.title')}</h1>
        <p>{t('setup.sub')}</p>
      </header>

      <section className="setup__section">
        <h2>
          {t('setup.technicians')} <span className="count">{technicians.length}</span>
        </h2>
        <div className="list" data-testid="setup-technicians">
          {technicians.map((person) => row(person, t(`lang.${person.lang}`)))}
        </div>
        <Button variant="plain" size="lg" block icon={<PlusIcon size={18} />} onClick={() => openSheet({ type: 'person', role: 'technician' })} data-testid="setup-add-technician">
          {t('setup.addTechnician')}
        </Button>
      </section>

      <section className="setup__section">
        <h2>
          {t('setup.ustaads')} <span className="count">{ustaads.length}</span>
        </h2>
        <div className="list" data-testid="setup-ustaads">
          {ustaads.map((person) => row(person, coveredBy(person) || t('login.covers.none')))}
        </div>
        <Button variant="plain" size="lg" block icon={<PlusIcon size={18} />} onClick={() => openSheet({ type: 'person', role: 'ustaad' })} data-testid="setup-add-ustaad">
          {t('setup.addUstaad')}
        </Button>
      </section>

      <section className="setup__section">
        <h2>{t('setup.byMachine')}</h2>
        <p className="setup__hint">{t('setup.byMachine.hint')}</p>
        <UstaadPicker db={db} value={shopList} onChange={setMachineUstaad} testPrefix="setup-ustaad" />
      </section>
    </main>
  );
}
