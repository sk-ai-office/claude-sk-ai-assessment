import {Clock3, FileText, Landmark} from 'lucide-react';
import {dateLabel} from './domain';

export const OPERATION_STATUS = {
  draft: {label: 'Draft', owner: 'Provider', next: 'Complete the details, then submit for review.'},
  submitted: {label: 'Submitted', owner: 'Ministry', next: 'Waiting for a ministry reviewer to respond.'},
  changes_requested: {label: 'Changes requested', owner: 'Provider', next: 'Update the requested details and submit again.'},
  acknowledged: {label: 'Acknowledged', owner: 'No action needed', next: 'The ministry reviewer has acknowledged this submission.'}
};

export function recordTitle(record) {
  return record.kind === 'grant' ? 'Grant support request' : 'Monthly operating summary';
}

export function recordDate(record) {
  return record.review?.at || record.submittedAt || null;
}

export function monthLabel(value) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value || '')) return 'Month not selected';
  return new Intl.DateTimeFormat('en-CA', {month: 'long', year: 'numeric', timeZone: 'UTC'}).format(new Date(`${value}-01T12:00:00Z`));
}

export function OperationStatus({status}) {
  return <span className={`operations-status ${status}`}>{OPERATION_STATUS[status]?.label || status}</span>;
}

export function OperationsDisclosure() {
  return <p className="operations-disclosure">Representative operational funding and reporting workflows with fictional records. The operating summary does not replace official attendance records or incident forms. Actual funding programs may also support applicants before opening; check official program rules. No real eligibility, awards or payments are determined here.</p>;
}

export function OperationDetails({record, fields = record.fields}) {
  return record.kind === 'grant' ? <dl className="operations-facts">
    <div><dt>Requested amount</dt><dd>{new Intl.NumberFormat('en-CA', {style: 'currency', currency: 'CAD', maximumFractionDigits: 0}).format(fields.amount || 0)} <small>CAD</small></dd></div>
    <div className="operations-fact-wide"><dt>Purpose of request</dt><dd>{fields.purpose || 'Not entered'}</dd></div>
  </dl> : <dl className="operations-facts">
    <div><dt>Reporting month</dt><dd>{monthLabel(fields.period)}</dd></div>
    <div><dt>Children enrolled</dt><dd>{fields.childrenEnrolled}</dd></div>
    <div><dt>Days open</dt><dd>{fields.daysOpen}</dd></div>
    <div><dt>Staff members</dt><dd>{fields.staffCount}</dd></div>
  </dl>;
}

export function OperationHistory({record}) {
  if (!record.history?.length) return null;
  const labels = {submitted: 'Submitted for review', request_changes: 'Changes requested', acknowledge: 'Submission acknowledged'};
  return <section className="operations-history"><h3><Clock3 aria-hidden="true"/>Submission history</h3><ol>
    {[...record.history].reverse().map((event, index) => <li key={`${event.at}-${index}`}><div><strong>{labels[event.action] || event.action}</strong><small>{event.actor} · {dateLabel(event.at)}</small></div>{event.note && event.action !== 'submitted' && <p>{event.note}</p>}</li>)}
  </ol></section>;
}

export function OperationIcon({kind}) {
  return kind === 'grant' ? <Landmark aria-hidden="true"/> : <FileText aria-hidden="true"/>;
}
