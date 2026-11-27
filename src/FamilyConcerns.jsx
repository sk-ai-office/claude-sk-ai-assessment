import {useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, Check, CheckCircle2, FileCheck2, MessageCircle, Plus, Send, ShieldCheck} from 'lucide-react';
import {Button, Empty, Field, Modal, Notice} from './ui';
import {dateLabel} from './domain';
import {CONCERN_CATEGORIES, CONCERN_OBSERVATIONS, RISK_ANSWERS, isSafetyFlagged, needsRiskQuestion} from '../shared/concerns';
import {CONCERN_STATUS, ConcernDetails, ConcernHelp, ConcernHistory, ConcernPrivacy, ConcernStatus, SafetyStop} from './concernsShared';
import './concerns.css';

const ignoreDirty = () => {};
const newDraft = () => ({providerId: '', providerName: '', categories: [], observations: [], occurredOn: '', summary: '', shareContact: false, risk: null, safetyAcknowledged: false});

export default function FamilyConcerns({concerns = [], providers = [], profile, onCreate, onUpdate, onDirty = ignoreDirty}) {
  const [view, setView] = useState(() => concerns.length ? 'list' : 'new'), [step, setStep] = useState(1);
  const [draft, setDraft] = useState(newDraft), [consent, setConsent] = useState(false), [selectedId, setSelectedId] = useState(null), [localRecord, setLocalRecord] = useState(null);
  const [replyChoice, setReplyChoice] = useState(''), [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState(''), [discarding, setDiscarding] = useState(false);
  const dirty = useRef(false), busyRef = useRef(false), dirtyCallback = useRef(onDirty);
  dirtyCallback.current = onDirty;
  useEffect(() => () => dirtyCallback.current(false), []);
  const savedRecord = concerns.find(record => record.id === selectedId);
  const selected = localRecord?.id === selectedId && (!savedRecord || localRecord.version > savedRecord.version) ? localRecord : savedRecord;
  const reportable = providers.filter(item => item.demo);
  const provider = reportable.find(item => item.id === draft.providerId);
  const askRisk = needsRiskQuestion(draft), flagged = askRisk && isSafetyFlagged(draft);
  const prepared = {...draft, providerId: draft.providerId === '__other__' ? null : draft.providerId, providerName: provider?.name || draft.providerName.trim(), risk: askRisk ? draft.risk : null, safetyAcknowledged: flagged && draft.safetyAcknowledged};
  const contact = draft.shareContact && profile ? {name: profile.name, email: profile.email, phone: profile.phone} : null;
  function mark(value) {dirty.current = value; dirtyCallback.current(value);}
  function change(key, value) {setDraft(current => ({...current, [key]: value})); setConsent(false); mark(true); setError('');}
  function toggle(key, id) {change(key, draft[key].includes(id) ? draft[key].filter(item => item !== id) : [...draft[key], id]);}
  function open(record) {setSelectedId(record.id); setView('detail'); setReplyChoice(''); setReply(''); setError(''); setMessage(''); mark(false);}
  function start() {setDraft(newDraft()); setConsent(false); setStep(1); setError(''); setMessage(''); setView('new'); mark(false);}
  function leave() {if (busyRef.current) return; if (dirty.current) setDiscarding(true); else finishLeaving();}
  function finishLeaving() {setView('list'); setDiscarding(false); setReplyChoice(''); setReply(''); setError(''); setMessage(''); mark(false);}
  function next(event) {
    event.preventDefault();
    if (step === 1 && (!draft.providerId || !prepared.providerName)) {setError('Choose a provider or enter the name of a provider that is not listed.'); return;}
    if (step === 2 && !draft.categories.length) {setError('Choose at least one topic for the reviewer.'); return;}
    if (step === 2 && askRisk && !draft.risk) {setError('Answer whether a child could be at risk of harm.'); return;}
    setError(''); setStep(current => current + 1);
  }
  async function submit() {
    if (busyRef.current || !consent || flagged && !draft.safetyAcknowledged) return;
    busyRef.current = true; setBusy(true); setError('');
    try {
      const record = await onCreate({action: 'create', ...prepared, consent: true});
      setLocalRecord(record); setSelectedId(record.id); setView('detail'); mark(false);
      setMessage('Your report is now available to the ministry reviewer in this preview.');
    } catch (failure) {setError(failure.message);}
    finally {busyRef.current = false; setBusy(false);}
  }
  async function sendReply() {
    if (busyRef.current || !selected || !replyChoice || replyChoice === 'add_detail' && !reply.trim()) return;
    busyRef.current = true; setBusy(true); setError('');
    try {
      const updated = await onUpdate({action: 'reply', id: selected.id, version: selected.version, replyChoice, message: replyChoice === 'add_detail' ? reply : ''});
      setLocalRecord(updated); setReplyChoice(''); setReply(''); mark(false); setMessage('Your response is available to the ministry reviewer.');
    } catch (failure) {setError(failure.message);}
    finally {busyRef.current = false; setBusy(false);}
  }
  return <div className="concerns-workspace">
    {view !== 'list' && concerns.length > 0 && <Button quiet className="concern-back" onClick={leave} disabled={busy}><ArrowLeft aria-hidden="true"/>My reports</Button>}
    <div className="page-heading heading-actions"><div><p className="service-eyebrow">FAMILY WORKSPACE</p><h1>{view === 'detail' ? 'Your concern report' : view === 'new' ? 'Share a concern' : 'My concern reports'}</h1><p>{view === 'new' ? 'Choose a few details. We’ll put them into a report you can review.' : 'See what has happened and who needs to act next.'}</p></div>{view === 'list' && <Button primary onClick={start}><Plus aria-hidden="true"/>Share a concern</Button>}</div>
    <ConcernHelp/>
    {view === 'new' ? <div className="concern-create-layout"><section className="concern-panel">
      <ol className="concern-steps" aria-label="Report steps">{['Provider', 'Details', 'Review'].map((label, index) => <li key={label} className={step === index + 1 ? 'current' : step > index + 1 ? 'complete' : ''} aria-current={step === index + 1 ? 'step' : undefined}><span>{step > index + 1 ? <Check aria-hidden="true"/> : index + 1}</span>{label}</li>)}</ol>
      {error && <Notice error>{error}</Notice>}
      {step < 3 ? <form onSubmit={next}>
        {step === 1 ? <><h2>Which provider is this about?</h2><p className="concern-intro">This preview lists fictional providers only.</p><Field label="Provider"><select required value={draft.providerId} onChange={event => change('providerId', event.target.value)}><option value="">Choose a provider</option>{reportable.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}<option value="__other__">Provider not listed</option></select></Field>{draft.providerId === '__other__' && <Field label="Provider name" hint="Use a fictional name for this preview."><input required maxLength="160" value={draft.providerName} onChange={event => change('providerName', event.target.value)} placeholder="Name of the child care provider"/></Field>}</> : <>
          <h2>What would you like reviewed?</h2><p className="concern-intro">Choose up to three topics. You can make a report using selections alone.</p>
          <fieldset className="concern-choice-group"><legend>Topics <span>Choose 1–3</span></legend><div className="concern-choice-chips">{CONCERN_CATEGORIES.map(item => <label key={item.id} className={draft.categories.includes(item.id) ? 'selected' : ''}><input type="checkbox" checked={draft.categories.includes(item.id)} disabled={draft.categories.length >= 3 && !draft.categories.includes(item.id)} onChange={() => toggle('categories', item.id)}/><span>{item.label}</span></label>)}</div></fieldset>
          <fieldset className="concern-choice-group"><legend>Anything you want to point out? <span>Optional</span></legend><div className="concern-observation-list">{CONCERN_OBSERVATIONS.map(item => <label key={item.id} className={draft.observations.includes(item.id) ? 'selected' : ''}><input type="checkbox" checked={draft.observations.includes(item.id)} onChange={() => toggle('observations', item.id)}/><span>{item.label}</span></label>)}</div></fieldset>
          <details className="concern-optional"><summary>Add a date or your own words <span>Optional</span></summary><Field label="When did this happen?"><input type="date" value={draft.occurredOn} onChange={event => change('occurredOn', event.target.value)}/></Field><Field label="Anything else the reviewer should know?" hint="Up to 1,000 characters. Leave out children’s names and unnecessary personal details."><textarea rows="4" maxLength="1000" value={draft.summary} onChange={event => change('summary', event.target.value)} placeholder="Add a detail in your own words, if you want to."/></Field></details>
          {askRisk && <fieldset className="concern-choice-group concern-risk"><legend>Could a child be at risk of harm? <span>Required</span></legend><div className="concern-choice-chips">{RISK_ANSWERS.map(item => <label key={item.id} className={draft.risk === item.id ? 'selected' : ''}><input type="radio" name="risk" checked={draft.risk === item.id} onChange={() => change('risk', item.id)}/><span>{item.label}</span></label>)}</div></fieldset>}
          {profile && <label className="concern-contact-choice"><input type="checkbox" checked={draft.shareContact} onChange={event => change('shareContact', event.target.checked)}/><span>Include my saved contact details<small>Optional. You can also receive the reviewer’s response in this workspace.</small></span></label>}
        </>}
        <div className="concern-form-actions">{step > 1 && <Button type="button" onClick={() => {setStep(current => current - 1); setError('');}}><ArrowLeft aria-hidden="true"/>Back</Button>}<Button primary type="submit">{step === 1 ? 'Choose details' : 'Review my report'}<ArrowRight aria-hidden="true"/></Button></div>
      </form> : <><div className="concern-review-heading"><FileCheck2 aria-hidden="true"/><div><h2>Review your report</h2><p>Built from your selections only. Edit anything before sharing.</p></div></div>{flagged && <SafetyStop><label className="concern-consent"><input type="checkbox" disabled={busy} checked={draft.safetyAcknowledged} onChange={event => {setDraft(current => ({...current, safetyAcknowledged: event.target.checked})); mark(true);}}/><span>I have seen these routes. I understand this preview does not alert anyone.</span></label></SafetyStop>}<ConcernDetails record={prepared} contact={contact}/><ConcernPrivacy/><label className="concern-consent"><input type="checkbox" disabled={busy} checked={consent} onChange={event => {setConsent(event.target.checked); mark(true);}}/><span>I want to share this report with the ministry reviewer in this preview. It will not be shared with the provider.</span></label><div className="concern-form-actions"><Button disabled={busy} onClick={() => {setStep(2); setConsent(false);}}>Edit details</Button><Button primary disabled={!consent || busy || flagged && !draft.safetyAcknowledged} onClick={submit}>{busy ? 'Sharing…' : 'Share with ministry reviewer'}<Send aria-hidden="true"/></Button></div></>}
    </section><aside className="concern-guidance"><ShieldCheck aria-hidden="true"/><h2>You choose what to share</h2><p>Start with the provider and a topic. Dates, extra details and contact information are optional.</p><ul><li>Review every detail before sharing.</li><li>Your child’s family profile is not attached.</li><li>The provider cannot see this report.</li><li>A reviewer can ask for more information here.</li></ul><p className="concern-small">A report describes a concern. It does not establish that a provider has done something wrong.</p></aside></div> : view === 'detail' && selected ? <>
      {error && <Notice error>{error}</Notice>}{message && <Notice>{message}</Notice>}
      <div className="concern-detail-layout"><section className="concern-panel"><div className="concern-record-heading"><div><h2>{selected.providerName}</h2><p>Shared {dateLabel(selected.createdAt)}</p></div><ConcernStatus status={selected.status}/></div><ConcernDetails record={selected}/><ConcernPrivacy/></section><aside><section className="concern-next"><h2>Next action: {CONCERN_STATUS[selected.status]?.owner}</h2><p>{CONCERN_STATUS[selected.status]?.next}</p><small>Updated {dateLabel(selected.updatedAt)}</small></section><ConcernHistory record={selected}/></aside></div>
      {selected.status === 'needs_info' && <section className="concern-panel concern-reply"><h2>Respond to the reviewer</h2><p>Choose a response. You can continue even if you have no further details.</p><div className="concern-reply-choices">{[['add_detail', 'I can add a detail'], ['no_more_details', 'I have no more details']].map(([id, label]) => <button key={id} disabled={busy} className={replyChoice === id ? 'selected' : ''} aria-pressed={replyChoice === id} onClick={() => {setReplyChoice(id); mark(true);}}>{id === 'add_detail' ? <MessageCircle aria-hidden="true"/> : <CheckCircle2 aria-hidden="true"/>}{label}</button>)}</div>{replyChoice === 'add_detail' && <Field label="Your response"><textarea rows="3" maxLength="1000" disabled={busy} value={reply} onChange={event => {setReply(event.target.value); mark(true);}}/></Field>}<Button primary disabled={busy || !replyChoice || replyChoice === 'add_detail' && !reply.trim()} onClick={sendReply}>{busy ? 'Sending…' : 'Send response'}<Send aria-hidden="true"/></Button></section>}
    </> : <>
      <ConcernPrivacy/>{concerns.length ? <div className="concern-list">{concerns.map(record => <article className="concern-list-row" key={record.id}><div><ConcernStatus status={record.status}/><h2>{record.providerName}</h2><p>{record.categories.map(id => CONCERN_CATEGORIES.find(item => item.id === id)?.label || id).join(' · ')}</p><small>Updated {dateLabel(record.updatedAt)} · Next action: {CONCERN_STATUS[record.status]?.owner}</small></div><Button primary={record.status === 'needs_info'} onClick={() => open(record)}>{record.status === 'needs_info' ? 'View request' : 'View report'}<ArrowRight aria-hidden="true"/></Button></article>)}</div> : <Empty title="Your reports will appear here" action={<Button primary onClick={start}>Share a concern<ArrowRight aria-hidden="true"/></Button>}>Choose a provider and a topic to prepare a report for the ministry reviewer.</Empty>}
    </>}
    {discarding && <Modal title="Discard your unsent changes?" onClose={() => setDiscarding(false)} footer={<><Button onClick={() => setDiscarding(false)}>Keep editing</Button><Button className="danger" onClick={finishLeaving}>Discard changes</Button></>}><p>These changes have not been shared. You can keep editing or return to your reports.</p></Modal>}
  </div>;
}
