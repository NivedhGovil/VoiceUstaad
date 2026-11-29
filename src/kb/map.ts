import type { DB, FixKey, Job, MachineId, PartId, SymptomId } from '../domain/types';
import { splitFixKey as splitFix } from '../nlu/parse';
import { verificationOf } from './kb';

/**
 * The shop's knowledge as relationships, built from its own done jobs:
 *
 *   machine → fault → fix (an action on a part) → the jobs behind it,
 *   the technicians who did them, and who approved the fix.
 *
 * Only what the records hold: no edge exists without a job on both ends.
 * Verified and waiting jobs are counted apart, so a fix the Ustaad has not
 * approved never looks like shop knowledge.
 */

export interface Tally {
  verified: number;
  pending: number;
}

export interface FixNode extends Tally {
  fix: FixKey;
  part: PartId;
  jobIds: string[];
  technicians: string[];
  approvers: string[];
}

export interface FaultNode extends Tally {
  symptom: SymptomId;
  fixes: FixNode[];
}

export interface MachineNode extends Tally {
  machine: MachineId;
  faults: FaultNode[];
  brands: string[];
}

const add = (t: Tally, job: Job, db: DB) => {
  const v = verificationOf(db, job);
  if (v === 'verified') t.verified++;
  else if (v === 'pending') t.pending++;
};

/** Every machine the shop has done jobs on, with its faults and fixes. Rejected fixes are left out. */
export function knowledgeMap(db: DB): MachineNode[] {
  const machines = new Map<string, MachineNode>();
  for (const job of db.jobs) {
    if (job.status !== 'done' || !job.machine || !job.fix) continue;
    const v = verificationOf(db, job);
    if (v === 'rejected' || v === 'none') continue;
    const m = machines.get(job.machine) ?? { machine: job.machine, verified: 0, pending: 0, faults: [], brands: [] };
    add(m, job, db);
    if (job.brand && !m.brands.includes(job.brand)) m.brands.push(job.brand);
    for (const symptom of job.symptoms.length ? job.symptoms : ['']) {
      let fault = m.faults.find((x) => x.symptom === symptom);
      if (!fault) {
        fault = { symptom, verified: 0, pending: 0, fixes: [] };
        m.faults.push(fault);
      }
      add(fault, job, db);
      let fix = fault.fixes.find((x) => x.fix === job.fix);
      if (!fix) {
        fix = { fix: job.fix, part: splitFix(job.fix).part, verified: 0, pending: 0, jobIds: [], technicians: [], approvers: [] };
        fault.fixes.push(fix);
      }
      add(fix, job, db);
      fix.jobIds.push(job.id);
      if (!fix.technicians.includes(job.technicianId)) fix.technicians.push(job.technicianId);
      const record = db.fixes.find((r) => r.status === 'approved' && r.machine === job.machine && r.fix === job.fix && r.symptoms.some((s) => job.symptoms.includes(s)));
      if (v === 'verified' && record?.decidedBy && !fix.approvers.includes(record.decidedBy)) fix.approvers.push(record.decidedBy);
    }
    machines.set(job.machine, m);
  }
  const byWeight = <T extends Tally>(a: T, b: T) => b.verified - a.verified || b.pending - a.pending;
  return [...machines.values()]
    .map((m) => ({ ...m, faults: m.faults.map((f) => ({ ...f, fixes: [...f.fixes].sort(byWeight) })).sort(byWeight) }))
    .sort(byWeight);
}

export interface PartUse {
  part: PartId;
  verified: number;
  pending: number;
  /** Where the part was the fix: machine and fault. */
  uses: Array<{ machine: MachineId; symptom: SymptomId; verified: number; pending: number }>;
}

/** The same map read from the other end: each part, and the machines and faults it fixed. */
export function partsMap(db: DB): PartUse[] {
  const parts = new Map<string, PartUse>();
  for (const m of knowledgeMap(db)) {
    for (const f of m.faults) {
      for (const x of f.fixes) {
        const p = parts.get(x.part) ?? { part: x.part, verified: 0, pending: 0, uses: [] };
        p.verified += x.verified;
        p.pending += x.pending;
        p.uses.push({ machine: m.machine, symptom: f.symptom, verified: x.verified, pending: x.pending });
        parts.set(x.part, p);
      }
    }
  }
  return [...parts.values()].sort((a, b) => b.verified - a.verified || b.pending - a.pending);
}
