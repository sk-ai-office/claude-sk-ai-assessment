import {useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, CheckCircle2, ClipboardCheck, MessageSquareText} from 'lucide-react';
import {Button, Empty, Field, Modal, Notice} from './ui';
import {dateLabel} from './domain';
import {OPERATION_STATUS, OperationDetails, OperationHistory, OperationIcon, OperationStatus, OperationsDisclosure, recordDate, recordTitle} from './operationsShared';
import './operations.css';

const ignoreDirty = () => {};

export default function MinistryOperations({section = 'overview', operations, onChange, onDirty = ignoreDirty}) {
  const [filter, setFilter] = useState('review'), [selectedId, setSelectedId] = useState(null);
  const [note, setNote] = useState(''), [error, setError] = useState(''), [message, setMessage] = useState(''), [busy, setBusy] = useState(false), [discarding, setDiscarding] = useState(false);
  const dirtyCallback = useRef(onDirty), busyRef = useRef(false);
  dirtyCallback.current = onDirty;
  useEffect(() => () => dirtyCallback.current(false), []);
  const allRecords = [...(operations?.grants || []), ...(operations?.reports || [])].filter(record => record.status !== 'draft' && record.submittedAt);
  const records = allRecords.filter(record => section === 'grants' ? record.kind === 'grant' : section === 'reporting' ? record.kind === 'report' : true);
  const selected = records.find(record => record.id === selectedId);
  const waiting = records.filter(record => record.status === 'submitted');
  const visible = filter === 'review' ? waiting : records;
  const title = section === 'grants' ? 'Grant support requests' : section === 'reporting' ? 'Operating reports' : 'Provider operations';
  function open(record) {setSelectedId(record.id); setNote(''); setError(''); setMessage(''); dirtyCallback.current(false);}
  function back() {
    if (busyRef.current) return;
    if (note.length) {setDiscarding(true); return;}
    close();
  }
  function close() {setSelectedId(null); setNote(''); setError(''); setMessage(''); setDiscarding(false); dirtyCallback.current(false);}
  async function respond(action) {
    if (busyRef.current || !selected) return;
    if (action === 'request_changes' && !note.trim()) {setError('Explain which details the provider needs to update.'); return;}
    busyRef.current = true; setBusy(true); setError(''); setMessage('');
    try {
      await onChange({action, version: operations.version, kind: selected.kind, recordId: selected.id, note});
      setNote(''); dirtyCallback.current(false);
      setMessage(action === 'request_changes' ? 'Changes requested. The provider can now update and resubmit this record.' : 'Acknowledgement recorded and shared with the provider.');
    } catch (failure) {setError(failure.message);}
    finally {busyRef.current = false; setBusy(false);}
  }
  return <div className="operations-workspace">
    {selected ? <>
      <Button quiet className="operations-back" disabled={busy} onClick={back}><ArrowLeft aria-hidden="true"/>Back to submissions</Button>
      <div className="page-heading"><p className="service-eyebrow">MINISTRY WORKSPACE</p><h1>{recordTitle(selected)}</h1><p>{operations.providerName} · Submitted {dateLabel(selected.submittedAt)}</p></div>
      <div className="operations-record-layout"><section className="operations-panel operations-record-main"><div className="operations-record-heading"><span className="operations-task-icon"><OperationIcon kind={selected.kind}/></span><div><h2>Submitted details</h2><p>The provider’s latest shared submission.</p></div><OperationStatus status={selected.status}/></div>
        <OperationDetails record={selected}/>
        {selected.review && <div className={`operations-review-note ${selected.status === 'changes_requested' ? 'attention' : ''}`}><strong>{selected.status === 'changes_requested' ? 'Changes requested' : 'Acknowledgement recorded'}</strong><small>{dateLabel(selected.review.at)}</small><p>{selected.review.note || 'This submission has been reviewed and acknowledged.'}</p></div>}
        {error && <Notice error>{error}</Notice>}{message && <Notice>{message}</Notice>}
        {selected.status === 'submitted' ? <section className="operations-response"><h3>Respond to this submission</h3><Field label="Response to provider" hint="Required when requesting changes. Maximum 1,000 characters."><textarea rows="4" maxLength="1000" disabled={busy} value={note} onChange={event => {setNote(event.target.value); dirtyCallback.current(event.target.value.length > 0); setMessage('');}} placeholder="Describe what was reviewed or explain which details need updating."/></Field><div className="operations-form-actions"><Button disabled={busy || !note.trim()} onClick={() => respond('request_changes')}><MessageSquareText aria-hidden="true"/>Request changes</Button><Button primary disabled={busy} onClick={() => respond('acknowledge')}><CheckCircle2 aria-hidden="true"/>{busy ? 'Recording…' : 'Record acknowledgement'}</Button></div><p className="operations-quiet">Acknowledgement records a review. It does not approve funding, determine eligibility or issue a payment.</p></section> : <div className="operations-submission-info"><ClipboardCheck aria-hidden="true"/><div><strong>Next action: {OPERATION_STATUS[selected.status]?.owner}</strong><p>{selected.status === 'changes_requested' ? 'The provider can update its draft. Those edits stay private until the provider submits again.' : 'The review is complete for this submission.'}</p></div></div>}
      </section><aside className="operations-record-aside"><section className="operations-panel"><h3>Review context</h3><dl className="operations-context"><div><dt>Provider</dt><dd>{operations.providerName}</dd></div><div><dt>Operating status</dt><dd>{operations.operational ? 'Operational' : 'Not activated'}</dd></div><div><dt>Next action</dt><dd>{OPERATION_STATUS[selected.status]?.owner}</dd></div></dl><p className="operations-quiet">Only submitted details are available to ministry reviewers.</p></section><OperationHistory record={selected}/></aside></div>
    </> : <>
      <div className="page-heading"><p className="service-eyebrow">MINISTRY WORKSPACE</p><h1>{title}</h1><p>Review provider submissions and make the next step clear.</p></div>
      <div className="operations-metrics operations-metrics-three" aria-label="Operating submission totals"><div><ClipboardCheck aria-hidden="true"/><span>Ready for your review</span><strong>{waiting.length}</strong><small>Submitted by the provider</small></div><div><MessageSquareText aria-hidden="true"/><span>Waiting for provider</span><strong>{records.filter(record => record.status === 'changes_requested').length}</strong><small>Changes requested</small></div><div><CheckCircle2 aria-hidden="true"/><span>Acknowledged</span><strong>{records.filter(record => record.status === 'acknowledged').length}</strong><small>Review recorded</small></div></div>
      <div className="applications-toolbar"><div className="segmented" aria-label="Filter operating submissions"><button aria-pressed={filter === 'review'} onClick={() => setFilter('review')}>Needs review</button><button aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>All submissions</button></div><span className="operations-quiet">Provider drafts remain private</span></div>
      {visible.length ? <div className="operations-queue">{visible.map(record => <article className="operations-queue-row" key={record.id}><span className="operations-task-icon"><OperationIcon kind={record.kind}/></span><div className="operations-queue-detail"><OperationStatus status={record.status}/><h2>{recordTitle(record)}</h2><p>{operations.providerName}</p><small>Last response or submission {dateLabel(recordDate(record))} · Next action: {OPERATION_STATUS[record.status]?.owner}</small></div><Button primary={record.status === 'submitted'} onClick={() => open(record)}>{record.status === 'submitted' ? 'Review submission' : 'View submission'}<ArrowRight aria-hidden="true"/></Button></article>)}</div> : <Empty title={filter === 'review' ? 'You’re up to date' : 'No operating submissions yet'}>{filter === 'review' ? 'No submitted support requests or reports currently need a response. Choose All submissions to see earlier reviews.' : 'Support requests and operating reports appear here after the provider submits them.'}</Empty>}
    </>}
    <OperationsDisclosure/>
    {discarding && <Modal title="Discard your response?" onClose={() => setDiscarding(false)} footer={<><Button onClick={() => setDiscarding(false)}>Keep writing</Button><Button className="danger" onClick={close}>Discard response</Button></>}><p>Your response has not been sent to the provider. Going back will discard it.</p></Modal>}
  </div>;
}
