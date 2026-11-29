import { useMemo, useState } from 'react';
import { capitalize, fixDone, makeFmt } from '../i18n/format';
import { knowledgeMap, partsMap, type FaultNode, type FixNode, type MachineNode, type Tally } from '../kb/map';
import { JobLine } from './cards';
import { useApp } from './context';

/**
 * The Shop Knowledge Map: what the shop has learned, as a path you can walk.
 * Machine → fault → fix → the jobs, people and approvals behind it. Or start
 * from a part and see every machine and fault it has fixed. Every number is
 * counted from the shop's own done jobs; waiting fixes are shown apart.
 */
export function KnowledgeMap({ openJob }: { openJob(jobId: string): void }) {
  const { db, lang, t } = useApp();
  const f = makeFmt(lang, 'show');
  const map = useMemo(() => knowledgeMap(db), [db]);
  const parts = useMemo(() => partsMap(db), [db]);
  const [mode, setMode] = useState<'machine' | 'part'>('machine');
  const [machineId, setMachineId] = useState<string | null>(map[0]?.machine ?? null);
  const [symptom, setSymptom] = useState<string | null>(null);
  const [fixKey, setFixKey] = useState<string | null>(null);
  const [partId, setPartId] = useState<string | null>(parts[0]?.part ?? null);

  const machine: MachineNode | undefined = map.find((m) => m.machine === machineId);
  const fault: FaultNode | undefined = machine?.faults.find((x) => x.symptom === symptom) ?? machine?.faults[0];
  const fix: FixNode | undefined = fault?.fixes.find((x) => x.fix === fixKey) ?? fault?.fixes[0];
  const nameOf = (id: string) => db.users.find((u) => u.id === id)?.name ?? '';
  const faultLabel = (s: string) => (s ? capitalize(f.symptom(s)) : t('map.noFault'));

  if (!map.length) return <p className="empty" data-testid="map-empty">{t('map.empty')}</p>;

  return (
    <section className="kmap" data-testid="knowledge-map">
      <p className="setup__hint">{t('map.hint')}</p>
      <div className="segmented" role="group">
        <button type="button" className={mode === 'machine' ? 'on' : ''} aria-pressed={mode === 'machine'} onClick={() => setMode('machine')} data-testid="map-by-machine">
          {t('map.byMachine')}
        </button>
        <button type="button" className={mode === 'part' ? 'on' : ''} aria-pressed={mode === 'part'} onClick={() => setMode('part')} data-testid="map-by-part">
          {t('map.byPart')}
        </button>
      </div>

      {mode === 'machine' ? (
        <>
          {machine && fault && fix && (
            <p className="kmap__path" data-testid="map-path">
              <strong>{capitalize(f.machine(machine.machine))}</strong> → <strong>{faultLabel(fault.symptom)}</strong> → <strong>{capitalize(fixDone(f, fix.fix))}</strong> →{' '}
              {t('map.pathJobs', { v: fix.verified, p: fix.pending })}
            </p>
          )}
          <div className="kmap__cols">
            <Column title={t('map.machines')} testId="map-machines">
              {map.map((m) => (
                <Node key={m.machine} label={capitalize(f.machine(m.machine))} tally={m} max={map[0].verified + map[0].pending} on={m.machine === machine?.machine} onClick={() => (setMachineId(m.machine), setSymptom(null), setFixKey(null))} />
              ))}
            </Column>
            {machine && (
              <Column title={t('map.faults')} testId="map-faults">
                {machine.faults.map((x) => (
                  <Node key={x.symptom} label={faultLabel(x.symptom)} tally={x} max={machine.faults[0].verified + machine.faults[0].pending} on={x.symptom === fault?.symptom} onClick={() => (setSymptom(x.symptom), setFixKey(null))} />
                ))}
              </Column>
            )}
            {fault && (
              <Column title={t('map.fixes')} testId="map-fixes">
                {fault.fixes.map((x) => (
                  <Node key={x.fix} label={capitalize(fixDone(f, x.fix))} tally={x} max={fault.fixes[0].verified + fault.fixes[0].pending} on={x.fix === fix?.fix} onClick={() => setFixKey(x.fix)} />
                ))}
              </Column>
            )}
            {fix && (
              <Column title={t('map.evidence')} testId="map-evidence">
                <div className="kmap__facts">
                  <p>
                    <strong>{t('map.verifiedJobs', { n: fix.verified })}</strong>
                    {fix.pending > 0 && <span className="chip chip--warn">{t('map.waiting', { n: fix.pending })}</span>}
                  </p>
                  <p>
                    {t('map.by')}: {fix.technicians.map(nameOf).filter(Boolean).join(', ') || '—'}
                  </p>
                  <p>
                    {t('map.approvedBy')}: {fix.approvers.map(nameOf).filter(Boolean).join(', ') || t('map.notYet')}
                  </p>
                </div>
                <div className="list">
                  {fix.jobIds.slice(0, 8).map((id) => {
                    const job = db.jobs.find((j) => j.id === id);
                    return job ? <JobLine key={id} job={job} onOpen={() => openJob(id)} /> : null;
                  })}
                </div>
              </Column>
            )}
          </div>
        </>
      ) : (
        <div className="kmap__cols kmap__cols--parts">
          <Column title={t('map.parts')} testId="map-parts">
            {parts.map((p) => (
              <Node key={p.part} label={capitalize(f.part(p.part))} tally={p} max={parts[0].verified + parts[0].pending} on={p.part === partId} onClick={() => setPartId(p.part)} />
            ))}
          </Column>
          <Column title={t('map.fixedWhat')} testId="map-part-uses">
            {(parts.find((p) => p.part === partId)?.uses ?? []).map((u) => (
              <button
                key={`${u.machine}|${u.symptom}`}
                type="button"
                className="kmap__node"
                onClick={() => (setMode('machine'), setMachineId(u.machine), setSymptom(u.symptom), setFixKey(null))}
              >
                <span className="kmap__label">
                  {capitalize(f.machine(u.machine))} · {faultLabel(u.symptom)}
                </span>
                <Counts tally={u} />
              </button>
            ))}
          </Column>
        </div>
      )}
    </section>
  );
}

function Column({ title, testId, children }: { title: string; testId: string; children: React.ReactNode }) {
  return (
    <div className="kmap__col" data-testid={testId}>
      <p className="sheet__label">{title}</p>
      {children}
    </div>
  );
}

function Counts({ tally }: { tally: Tally }) {
  const { t } = useApp();
  return (
    <span className="kmap__counts">
      <span className="kmap__v" title={t('map.verifiedTitle')}>
        {tally.verified}
      </span>
      {tally.pending > 0 && (
        <span className="kmap__p" title={t('map.pendingTitle')}>
          +{tally.pending}
        </span>
      )}
    </span>
  );
}

function Node({ label, tally, max, on, onClick }: { label: string; tally: Tally; max: number; on: boolean; onClick(): void }) {
  const share = max ? (tally.verified / max) * 100 : 0;
  const waiting = max ? (tally.pending / max) * 100 : 0;
  return (
    <button type="button" className={`kmap__node${on ? ' kmap__node--on' : ''}`} aria-pressed={on} onClick={onClick}>
      <span className="kmap__label">{label}</span>
      <Counts tally={tally} />
      <span className="kmap__bar" aria-hidden="true">
        <i style={{ width: `${share}%` }} />
        <i className="kmap__bar--p" style={{ width: `${waiting}%` }} />
      </span>
    </button>
  );
}
