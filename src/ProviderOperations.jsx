import {useEffect, useRef, useState} from 'react';
import {ArrowRight, Building2, Check, CheckCircle2, ChevronRight, ClipboardList, ExternalLink, FileText, Landmark, LockKeyhole, Send, Users} from 'lucide-react';
import {Button, Empty, Field, Modal, Notice} from './ui';
import {dateLabel} from './domain';
import {providerResearch} from './providerResearch';
import {OPERATION_STATUS, OperationDetails, OperationHistory, OperationIcon, OperationStatus, OperationsDisclosure, recordDate, recordTitle} from './operationsShared';
import './operations.css';

const ignoreDirty = () => {};
const editableStatus = ['draft', 'changes_requested'];
const sameFields = (a, b) => Object.keys(a).every(key => String(a[key]) === String(b[key])) && Object.keys(a).length === Object.keys(b).length;

export default function ProviderOperations({section = 'overview', operations, provider, applications = [], onChange, onNavigate, onDirty = ignoreDirty}) {
  if (!operations) return <Empty title="Operating workspace unavailable">This provider does not have an operating workspace connected yet.</Empty>;
  if (!operations.approved) return <Empty title="Your application comes first">Complete the provider application and receive a decision before setting up operations.</Empty>;
  if (!operations.operational) return <ActivateOperations operations={operations} onChange={onChange} onDirty={onDirty}/>;
  if (section === 'grants' || section === 'reporting') {
    const kind = section === 'grants' ? 'grant' : 'report';
    const record = operations[kind === 'grant' ? 'grants' : 'reports']?.[0];
    return <div className="operations-workspace">
      <div className="page-heading"><p className="service-eyebrow">{operations.providerName}</p><h1>{kind === 'grant' ? 'Grants & support' : 'Reporting & operating records'}</h1><p>{kind === 'grant' ? 'Prepare a request and follow its review in one place.' : 'Find required records and try a sample operating summary.'}</p></div>
      {record ? <OperatingRecord key={record.id} record={record} operations={operations} onChange={onChange} onDirty={onDirty}/> : <Empty title="No records available">New records will appear here when they are ready to prepare.</Empty>}
      <OperationsDisclosure/>
      <OperationsResources kind={kind}/>
    </div>;
  }
  return <OperationsOverview operations={operations} provider={provider} applications={applications} onNavigate={onNavigate}/>;
}

function OperationsResources({kind}) {
  const items = kind === 'grant' ? [
    {id: 'nutrition-grant', title: 'Nutrition application', description: 'For eligible licensed family and group homes. Include the program-specific information and menu requested by the official form.'},
    {id: 'equipment-grant', title: 'Equipment and Program application', description: 'For eligible licensed homes with at least one year of service. Use the itemized application and confirm entitlement with your consultant.'},
    {id: 'home-grants-page', title: 'Family child care home grants', description: 'Check the official program options, requirements and application routes before applying.'}
  ] : [
    {id: 'attendance-info', title: 'Attendance record requirements', description: 'Child-level attendance and fee records need monthly parent verification. Keep signed records and provide them to the Ministry on request.'},
    {id: 'attendance-sample', title: 'Monthly attendance sample', description: 'Use the government sample or an appropriate equivalent record. Aggregate totals do not replace the child-level record.'},
    {id: 'incident-report', title: 'Injuries / Unusual Occurrence Report', description: 'Qualifying incidents follow a separate notification and reporting process. Use the official form and required submission route.'}
  ];
  return <section className="operations-resources"><div className="operations-section-heading"><h2>{kind === 'grant' ? 'Official funding guidance and applications' : 'Official attendance and incident records'}</h2><small>Sources checked {dateLabel(providerResearch.reviewedAt)}</small></div><p>{kind === 'grant' ? 'Real funding programs use their own eligibility rules and application forms. The support request above is a representative workflow.' : 'For required records and reports, follow the official guidance below. The operating summary above is a separate concept workflow.'}</p><div className="operations-resource-grid">{items.map(item => {const source = providerResearch.sources.find(source => source.id === item.id); return source && <a key={item.id} href={source.url} target="_blank" rel="noopener noreferrer"><div><strong>{item.title}</strong><ExternalLink aria-hidden="true"/></div><span>{item.description}</span><small>Open official source</small></a>;})}</div></section>;
}

function ActivateOperations({operations, onChange, onDirty}) {
  const [confirmed, setConfirmed] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const busyRef = useRef(false), dirtyCallback = useRef(onDirty);
  dirtyCallback.current = onDirty;
  useEffect(() => () => dirtyCallback.current(false), []);
  async function activate(event) {
    event.preventDefault();
    if (!confirmed || busyRef.current) return;
    busyRef.current = true; setBusy(true); setError('');
    try { await onChange({action: 'activate', version: operations.version, confirm: true}); dirtyCallback.current(false); }
    catch (failure) { setError(failure.message); }
    finally { busyRef.current = false; setBusy(false); }
  }
  return <div className="operations-workspace">
    <div className="page-heading"><p className="service-eyebrow">PROVIDER WORKSPACE</p><h1>Set up your operations</h1><p>{operations.providerName} has an approved application. Confirm its operating status to continue.</p></div>
    <div className="operations-activation">
      <section className="operations-activation-progress" aria-label="Provider setup progress"><div className="operations-large-icon"><Building2 aria-hidden="true"/></div><h2>From approval to daily care</h2><ol>
        <li className="complete"><span><Check aria-hidden="true"/></span><div><strong>Application approved</strong><p>The application decision is recorded.</p></div></li>
        <li className="current"><span>2</span><div><strong>Activate operations</strong><p>Confirm your provider’s operating status.</p></div></li>
        <li><span>3</span><div><strong>Manage your service</strong><p>Family applications, support requests and regular reports.</p></div></li>
      </ol></section>
      <form className="operations-panel operations-activation-form" onSubmit={activate}><span className="operations-status acknowledged">Application approved</span><h2>Ready to open your workspace?</h2><p>Activation opens the management dashboard for this provider. Application approval and operating status are recorded separately.</p>
        <div className="operations-unlocks"><span><Users aria-hidden="true"/>Family application inbox</span><span><Landmark aria-hidden="true"/>Grant support requests</span><span><FileText aria-hidden="true"/>Operating summaries and reporting resources</span></div>
        {error && <Notice error>{error}</Notice>}
        <label className="operations-check"><input type="checkbox" checked={confirmed} disabled={busy} onChange={event => {setConfirmed(event.target.checked); dirtyCallback.current(event.target.checked);}} required/><span>I confirm that {operations.providerName} is ready to be marked operational.</span></label>
        <Button primary type="submit" disabled={!confirmed || busy || !operations.canActivate}>{busy ? 'Activating…' : 'Activate management workspace'}<ArrowRight aria-hidden="true"/></Button>
        <p className="operations-quiet"><LockKeyhole aria-hidden="true"/>This records an operating status; it does not verify licensing or operational compliance.</p>
      </form>
    </div>
  </div>;
}

function OperationsOverview({operations, provider, applications, onNavigate}) {
  const records = [...(operations.grants || []), ...(operations.reports || [])];
  const grantsToDo = (operations.grants || []).filter(record => editableStatus.includes(record.status));
  const reportsToDo = (operations.reports || []).filter(record => editableStatus.includes(record.status));
  const activeApplications = applications.filter(application => !['withdrawn', 'declined', 'enrolled'].includes(application.status));
  const newApplications = applications.filter(application => application.status === 'submitted');
  const confirmedPlacements = applications.filter(application => application.status === 'enrolled').length;
  const latestRecords = [...records].filter(recordDate).sort((a, b) => recordDate(b).localeCompare(recordDate(a)));
  const correction = records.find(record => record.status === 'changes_requested');
  const nextAction = correction ? {tab: correction.kind === 'grant' ? 'grants' : 'reporting', title: 'A reviewer needs an update', label: 'Review requested changes', text: recordTitle(correction)} : newApplications.length ? {tab:'applications', title: `${newApplications.length} new family ${newApplications.length === 1 ? 'application' : 'applications'}`, label:'Review family applications', text:'Give families a clear next step.'} : null;
  const intake = provider?.availability === 'accepting' ? 'Accepting applications' : provider?.availability === 'closed' ? 'Waitlist closed' : 'Intake not confirmed';
  return <div className="operations-workspace">
    <div className="page-heading"><p className="service-eyebrow">PROVIDER WORKSPACE</p><h1>Your management dashboard</h1><p>{operations.providerName}</p></div>
    <section className="operations-hero"><div className="operations-large-icon"><Building2 aria-hidden="true"/></div><div><span className="operations-status operational"><CheckCircle2 aria-hidden="true"/>Operational</span><h2>One place for your daily work</h2><p>Operations activated {dateLabel(operations.activatedAt)} · {intake}</p></div></section>
    {nextAction && <section className="next-action-card"><div><small>YOUR NEXT ACTION</small><h2>{nextAction.title}</h2><p>{nextAction.text}</p></div><Button primary onClick={() => onNavigate(nextAction.tab)}>{nextAction.label}<ArrowRight aria-hidden="true"/></Button></section>}
    <div className="operations-metrics" aria-label="Your workspace totals">
      <button onClick={() => onNavigate('applications')}><Users aria-hidden="true"/><span>Active family applications</span><strong>{activeApplications.length}</strong><small>{newApplications.length} awaiting first review<ChevronRight aria-hidden="true"/></small></button>
      <button onClick={() => onNavigate('grants')}><Landmark aria-hidden="true"/><span>Support requests to prepare</span><strong>{grantsToDo.length}</strong><small>Your next step<ChevronRight aria-hidden="true"/></small></button>
      <button onClick={() => onNavigate('reporting')}><FileText aria-hidden="true"/><span>Reports to prepare</span><strong>{reportsToDo.length}</strong><small>Your next step<ChevronRight aria-hidden="true"/></small></button>
      <div><CheckCircle2 aria-hidden="true"/><span>Confirmed placements</span><strong>{confirmedPlacements}</strong><small>From this application inbox</small></div>
    </div>
    <div className="operations-overview-grid"><section className="operations-panel"><div className="operations-section-heading"><h2>Your next actions</h2><span className="operations-quiet">Owner: provider</span></div><div className="operations-task-list">
      <button onClick={() => onNavigate('applications')}><span className="operations-task-icon"><Users aria-hidden="true"/></span><span><strong>{newApplications.length ? 'Review new family applications' : 'Open your family application inbox'}</strong><small>{newApplications.length ? `${newApplications.length} ${newApplications.length === 1 ? 'family is' : 'families are'} waiting for an initial response.` : 'Follow up with families and keep application statuses current.'}</small></span><ArrowRight aria-hidden="true"/></button>
      {[...grantsToDo, ...reportsToDo].map(record => <button key={record.id} onClick={() => onNavigate(record.kind === 'grant' ? 'grants' : 'reporting')}><span className="operations-task-icon"><OperationIcon kind={record.kind}/></span><span><strong>{record.status === 'changes_requested' ? 'Respond to requested changes' : record.kind === 'grant' ? 'Prepare your support request' : 'Prepare your operating summary'}</strong><small>{recordTitle(record)} · {OPERATION_STATUS[record.status].label}</small></span><ArrowRight aria-hidden="true"/></button>)}
    </div></section>
    <section className="operations-panel"><div className="operations-section-heading"><h2>Submission status</h2><ClipboardList aria-hidden="true"/></div>{records.length ? <div className="operations-record-summary">{records.map(record => <button key={record.id} onClick={() => onNavigate(record.kind === 'grant' ? 'grants' : 'reporting')}><div><strong>{recordTitle(record)}</strong><OperationStatus status={record.status}/></div><small>Next action: {OPERATION_STATUS[record.status]?.owner || 'Provider'}</small>{recordDate(record) && <small>Last response or submission {dateLabel(recordDate(record))}</small>}</button>)}</div> : <p className="operations-quiet">Your submissions will appear here.</p>}{latestRecords.length > 0 && <p className="operations-card-footnote">Latest recorded response or submission: {dateLabel(recordDate(latestRecords[0]))}</p>}</section></div>
    <OperationsDisclosure/>
  </div>;
}

function OperatingRecord({record, operations, onChange, onDirty}) {
  const [fields, setFields] = useState(() => ({...record.fields}));
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState(''), [reviewing, setReviewing] = useState(false);
  const draft = useRef(fields), baseline = useRef(record.fields), dirty = useRef(false), busyRef = useRef(false), dirtyCallback = useRef(onDirty);
  dirtyCallback.current = onDirty;
  useEffect(() => {
    baseline.current = record.fields;
    if (!dirty.current) {draft.current = {...record.fields}; setFields(draft.current);}
    else if (sameFields(draft.current, record.fields)) {dirty.current = false; dirtyCallback.current(false);}
  }, [record.fields]);
  useEffect(() => () => dirtyCallback.current(false), []);
  const editable = editableStatus.includes(record.status);
  function change(name, value) {
    const next = {...draft.current, [name]: value};
    draft.current = next; dirty.current = !sameFields(next, baseline.current);
    setFields(next); dirtyCallback.current(dirty.current); setMessage('');
  }
  function clean(savedRecord) {
    baseline.current = savedRecord.fields; draft.current = {...savedRecord.fields}; dirty.current = false;
    setFields(draft.current); dirtyCallback.current(false);
  }
  function payload() {
    const next = {...draft.current};
    for (const key of record.kind === 'grant' ? ['amount'] : ['childrenEnrolled', 'daysOpen', 'staffCount']) {
      if (next[key] === '') throw new Error('Enter a whole number in each numeric field. Use 0 when there is nothing to report.');
      next[key] = Number(next[key]);
    }
    return next;
  }
  async function persist(submit = false) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError(''); setMessage('');
    try {
      let updated = operations;
      if (dirty.current) {
        updated = await onChange({action: 'save', version: updated.version, kind: record.kind, recordId: record.id, fields: payload()});
        clean(updated[record.kind === 'grant' ? 'grants' : 'reports'].find(item => item.id === record.id));
      }
      if (submit) {
        updated = await onChange({action: 'submit', version: updated.version, kind: record.kind, recordId: record.id});
        clean(updated[record.kind === 'grant' ? 'grants' : 'reports'].find(item => item.id === record.id));
        setReviewing(false); setMessage('Submitted. The ministry can now review these details.');
      } else setMessage('Draft saved. The ministry sees these details only after you submit.');
    } catch (failure) { setError(failure.message); }
    finally { busyRef.current = false; setBusy(false); }
  }
  return <div className="operations-record-layout"><section className="operations-panel operations-record-main">
    <div className="operations-record-heading"><span className="operations-task-icon"><OperationIcon kind={record.kind}/></span><div><h2>{recordTitle(record)}</h2><p>{record.kind === 'grant' ? 'Describe the support you are requesting.' : 'Use aggregate totals only. Leave out names and personal information.'}</p></div><OperationStatus status={record.status}/></div>
    {error && !reviewing && <Notice error>{error}</Notice>}{message && <Notice>{message}</Notice>}
    {record.review && <div className={`operations-review-note ${record.status === 'changes_requested' ? 'attention' : ''}`}><strong>{record.status === 'changes_requested' ? 'Updates requested by the ministry' : 'Ministry acknowledgement'}</strong><small>{dateLabel(record.review.at)}</small><p>{record.review.note || 'Your submission has been reviewed and acknowledged.'}</p></div>}
    {editable ? <form onSubmit={event => {event.preventDefault(); setError(''); setReviewing(true);}}>
      <fieldset disabled={busy} className="operations-fields">{record.kind === 'grant' ? <>
        <Field label="Requested amount (CAD)" hint="Whole dollars, up to $100,000. This is a sample request amount."><input type="number" inputMode="numeric" min="1" max="100000" step="1" required value={fields.amount} onChange={event => change('amount', event.target.value)}/></Field>
        <Field label="Purpose of request" hint="Explain what the support would be used for. Maximum 1,000 characters."><textarea rows="5" maxLength="1000" required value={fields.purpose} onChange={event => change('purpose', event.target.value)} placeholder="For example, equipment and learning materials for the care space"/></Field>
      </> : <><Field label="Reporting month"><input type="month" required value={fields.period} onChange={event => change('period', event.target.value)}/></Field><div className="operations-form-grid">
        <Field label="Children enrolled" hint="Total for this reporting month."><input type="number" inputMode="numeric" min="0" max="10000" step="1" required value={fields.childrenEnrolled} onChange={event => change('childrenEnrolled', event.target.value)}/></Field>
        <Field label="Days open" hint="Days the service operated this month."><input type="number" inputMode="numeric" min="0" max="31" step="1" required value={fields.daysOpen} onChange={event => change('daysOpen', event.target.value)}/></Field>
        <Field label="Staff members" hint="Total staff for this reporting month."><input type="number" inputMode="numeric" min="0" max="1000" step="1" required value={fields.staffCount} onChange={event => change('staffCount', event.target.value)}/></Field>
      </div></>}</fieldset>
      <div className="operations-form-actions"><Button type="button" disabled={busy || !dirty.current} onClick={() => persist()}>{busy ? 'Saving…' : 'Save draft'}</Button><Button primary type="submit" disabled={busy}>Review & submit<ArrowRight aria-hidden="true"/></Button></div>
      <p className="operations-quiet">{dirty.current ? 'You have unsaved changes.' : record.status === 'changes_requested' ? 'Your edits stay private until you submit again.' : 'Drafts are private until submitted.'}</p>
    </form> : <><OperationDetails record={record}/><div className="operations-submission-info"><Send aria-hidden="true"/><div><strong>Submitted {dateLabel(record.submittedAt)}</strong><p>{OPERATION_STATUS[record.status]?.next}</p>{record.kind === 'grant' && record.status === 'acknowledged' && <p>Acknowledgement is not a funding award or eligibility decision.</p>}</div></div></>}
  </section><aside className="operations-record-aside"><section className="operations-panel"><h3>What happens next</h3><p className="operations-owner">Next action: <strong>{OPERATION_STATUS[record.status]?.owner}</strong></p><p>{OPERATION_STATUS[record.status]?.next}</p>{editable && <p>Review the details before sharing. A ministry reviewer may acknowledge the submission or ask you to update it.</p>}<p className="operations-quiet">Status comes from the saved submission record.</p></section><OperationHistory record={record}/></aside>
    {reviewing && <Modal title={record.kind === 'grant' ? 'Review your support request' : 'Review your monthly summary'} onClose={() => {if (!busy) setReviewing(false);}} footer={<><Button disabled={busy} onClick={() => setReviewing(false)}>Keep editing</Button><Button primary disabled={busy} onClick={() => persist(true)}>{busy ? 'Submitting…' : 'Submit to ministry'}<Send aria-hidden="true"/></Button></>}>
      <p className="detail-intro">The ministry will receive the details below. After submission, you can edit them if a reviewer requests changes.</p><OperationDetails record={record} fields={fields}/>{error && <Notice error>{error}</Notice>}<p className="operations-quiet">{record.kind === 'grant' ? 'Submitting a request does not establish eligibility or award funding.' : 'This report contains aggregate counts; do not include personal information.'}</p>
    </Modal>}
  </div>;
}
