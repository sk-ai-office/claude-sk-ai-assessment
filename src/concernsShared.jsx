import {AlertTriangle, Clock3, ExternalLink, LifeBuoy, ShieldCheck} from 'lucide-react';
import {CONCERN_CATEGORIES, CONCERN_OBSERVATIONS, RISK_ANSWERS, isSafetyFlagged} from '../shared/concerns';
import {familyResearch} from './familyResearch';
import {dateLabel} from './domain';

export const CONCERN_STATUS = {
  received: {label: 'Received', next: 'Waiting for a ministry reviewer.', owner: 'Ministry'},
  in_review: {label: 'In review', next: 'A ministry reviewer is reviewing the report.', owner: 'Ministry'},
  needs_info: {label: 'More details requested', next: 'Read the reviewer’s question and choose how to respond.', owner: 'Family'},
  closed: {label: 'Closed', next: 'Read the ministry reviewer’s closing response below.', owner: 'No action needed'},
  referred: {label: 'Referred to child protection', next: 'A reviewer recorded a referral.', owner: 'Ministry'}
};

export function ConcernStatus({status}) {
  return <span className={`concern-status ${status}`}>{CONCERN_STATUS[status]?.label || status}</span>;
}

export function ConcernPrivacy() {
  return <div className="concern-privacy"><ShieldCheck aria-hidden="true"/><p>Shared with the ministry reviewer, not the provider. Reports in this preview stay inside this workspace and are not delivered to a real ministry office.</p></div>;
}

function GuidanceLinks({item}) {
  return item.sourceIds.map(id => {const source = familyResearch.sources.find(source => source.id === id); return source && <a key={id} href={source.url} target="_blank" rel="noopener noreferrer">{source.title}<ExternalLink aria-hidden="true"/></a>;});
}

export function SafetyStop({children}) {
  return <section className="concern-safety-stop" role="alert" aria-labelledby="safety-stop-title"><AlertTriangle aria-hidden="true"/><div><h2 id="safety-stop-title">If a child could be at risk, report it directly now</h2><p>This report goes to a child care reviewer. It is not a child-protection report and does not alert anyone right away.</p><ul>{familyResearch.concerns.urgentGuidance.map((item, index) => <li key={index}>{item.text} <GuidanceLinks item={item}/></li>)}</ul>{children}</div></section>;
}

export function SafetyFlag() {
  return <span className="concern-safety-flag"><AlertTriangle aria-hidden="true"/>Possible child safety</span>;
}

export function ConcernHelp() {
  const guidance = [...familyResearch.concerns.urgentGuidance, familyResearch.concerns.officialRoute];
  return <details className="concern-help"><summary><LifeBuoy aria-hidden="true"/>Urgent help and official reporting routes</summary><div>
    {guidance.map((item, index) => <p key={index}>{item.text}{item.sourceIds.map(id => {const source = familyResearch.sources.find(source => source.id === id); return source && <a key={id} href={source.url} target="_blank" rel="noopener noreferrer">{source.title}<ExternalLink aria-hidden="true"/></a>;})}</p>)}
  </div></details>;
}

export function ConcernDetails({record, contact}) {
  const sharedContact = contact === undefined ? record.contact : contact;
  return <dl className="concern-details">
    <div><dt>Provider</dt><dd>{record.providerName}</dd></div>
    {record.risk && <div><dt>Could a child be at risk?</dt><dd className={isSafetyFlagged(record) ? 'concern-risk-answer flagged' : 'concern-risk-answer'}>{RISK_ANSWERS.find(item => item.id === record.risk)?.label}</dd></div>}
    {record.referral && <div><dt>Referral recorded</dt><dd>{dateLabel(record.referral.at)} · {record.referral.note}</dd></div>}
    <div><dt>Topics selected</dt><dd><div className="concern-tags">{(record.categories || []).map(id => <span key={id}>{CONCERN_CATEGORIES.find(item => item.id === id)?.label || id}</span>)}</div></dd></div>
    {(record.observations || []).length > 0 && <div><dt>Details selected by the family</dt><dd><ul>{record.observations.map(id => <li key={id}>{CONCERN_OBSERVATIONS.find(item => item.id === id)?.label || id}</li>)}</ul></dd></div>}
    {record.occurredOn && <div><dt>Date provided</dt><dd>{dateLabel(record.occurredOn)}</dd></div>}
    {record.summary && <div><dt>Family’s own words</dt><dd className="concern-own-words">{record.summary}</dd></div>}
    <div><dt>Contact details shared</dt><dd>{sharedContact ? <>{sharedContact.name}{sharedContact.email && <span>{sharedContact.email}</span>}{sharedContact.phone && <span>{sharedContact.phone}</span>}</> : 'None — respond in this workspace'}</dd></div>
  </dl>;
}

export function ConcernHistory({record}) {
  return <section className="concern-history"><h2><Clock3 aria-hidden="true"/>Report history</h2><ol>{[...(record.events || [])].reverse().map((event, index) => <li key={`${event.at}-${index}`}><div><strong>{event.actor === 'Family' && index !== record.events.length - 1 ? 'Family response' : CONCERN_STATUS[event.status]?.label || 'Update'}</strong><small>{event.actor} · {dateLabel(event.at)}</small></div>{event.message && <p>{event.message}</p>}</li>)}</ol></section>;
}
