import {useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, CheckCircle2, ClipboardList, MessageCircle, Send} from 'lucide-react';
import {Button, Empty, Field, Modal, Notice} from './ui';
import {dateLabel} from './domain';
import {CONCERN_CATEGORIES, isSafetyFlagged} from '../shared/concerns';
import {CONCERN_STATUS, ConcernDetails, ConcernHistory, ConcernStatus, SafetyFlag} from './concernsShared';

const bySafety = list => [...list].sort((a, b) => Number(isSafetyFlagged(b) && !b.referral) - Number(isSafetyFlagged(a) && !a.referral));
import './concerns.css';

const ignoreDirty = () => {};

export default function MinistryConcerns({concerns = [], onUpdate, onDirty = ignoreDirty}) {
  const [filter, setFilter] = useState('review'), [selectedId, setSelectedId] = useState(null), [localRecord, setLocalRecord] = useState(null);
  const [status, setStatus] = useState(''), [note, setNote] = useState(''), [error, setError] = useState(''), [message, setMessage] = useState(''), [busy, setBusy] = useState(false), [discarding, setDiscarding] = useState(false);
  const busyRef = useRef(false), dirtyCallback = useRef(onDirty);
  dirtyCallback.current = onDirty;
  useEffect(() => () => dirtyCallback.current(false), []);
  const savedRecord = concerns.find(record => record.id === selectedId);
  const selected = localRecord?.id === selectedId && (!savedRecord || localRecord.version > savedRecord.version) ? localRecord : savedRecord;
  const awaitingReview = concerns.filter(record => ['received', 'in_review'].includes(record.status));
  const visible = bySafety(filter === 'review' ? awaitingReview : filter === 'waiting' ? concerns.filter(record => record.status === 'needs_info') : concerns);
  function open(record) {setSelectedId(record.id); setStatus(''); setNote(''); setError(''); setMessage(''); dirtyCallback.current(false);}
  function back() {if (busyRef.current) return; if (status || note) setDiscarding(true); else close();}
  function close() {setSelectedId(null); setStatus(''); setNote(''); setDiscarding(false); setError(''); setMessage(''); dirtyCallback.current(false);}
  function updateStatus(value) {setStatus(value); dirtyCallback.current(!!value || !!note); setMessage('');}
  function updateNote(value) {setNote(value); dirtyCallback.current(!!value || !!status); setMessage('');}
  async function respond(event) {
    event.preventDefault();
    if (busyRef.current || !selected || !status) return;
    if (['needs_info', 'referred', 'closed'].includes(status) && !note.trim()) {setError('Write a clear response for the family before recording this next step.'); return;}
    busyRef.current = true; setBusy(true); setError(''); setMessage('');
    try {
      const updated = await onUpdate({action: 'review', id: selected.id, version: selected.version, status, message: note});
      setLocalRecord(updated); setStatus(''); setNote(''); dirtyCallback.current(false); setMessage('The status and response are now visible to the reporting family.');
    } catch (failure) {setError(failure.message);}
    finally {busyRef.current = false; setBusy(false);}
  }
  return <div className="concerns-workspace">
    {selected && <Button quiet className="concern-back" onClick={back} disabled={busy}><ArrowLeft aria-hidden="true"/>All family reports</Button>}
    <div className="page-heading"><p className="service-eyebrow">MINISTRY WORKSPACE</p><h1>{selected ? 'Review a family concern' : 'Family concerns'}</h1><p>{selected ? 'Read the family’s report and make the next step clear.' : 'Receive reports, ask for details and keep families informed.'}</p></div>
    {selected ? <>
      {error && <Notice error>{error}</Notice>}{message && <Notice>{message}</Notice>}
      <div className="concern-detail-layout"><section className="concern-panel"><div className="concern-record-heading"><div><h2>{selected.providerName}</h2><p>Received {dateLabel(selected.createdAt)}</p></div><ConcernStatus status={selected.status}/></div>{isSafetyFlagged(selected) && !selected.referral && <div className="concern-safety-banner" role="note"><SafetyFlag/><p>The family said a child could be at risk. Contact child protection or police if the report suggests abuse or neglect, then record the referral.</p></div>}<ConcernDetails record={selected}/><p className="concern-small">These are details reported by the family, not verified findings. The provider has no access to this report.</p>
        {selected.status !== 'closed' && <form className="concern-ministry-response" onSubmit={respond}><h2>Record the next step</h2><Field label="Next step"><select required disabled={busy} value={status} onChange={event => updateStatus(event.target.value)}><option value="">Choose a next step</option><option value="in_review">{selected.status === 'received' ? 'Start review' : 'Continue review'}</option>{isSafetyFlagged(selected) && !selected.referral && <option value="referred">Record a referral to child protection or police</option>}<option value="needs_info">Ask the family for more details</option><option value="closed">Close this report</option></select></Field><Field label="Response to the family" hint={status === 'referred' ? 'Who you contacted and when. This is recorded in the report history.' : status === 'needs_info' ? 'Explain which details would help. The family can respond without writing if it has nothing more to add.' : status === 'closed' ? 'Explain the recorded outcome and any next step for the family.' : 'Optional when starting or continuing a review. Up to 1,000 characters.'}><textarea rows="4" maxLength="1000" required={['needs_info', 'referred', 'closed'].includes(status)} disabled={busy} value={note} onChange={event => updateNote(event.target.value)} placeholder="Write a clear, neutral response for the family."/></Field><Button primary type="submit" disabled={busy || !status || ['needs_info', 'referred', 'closed'].includes(status) && !note.trim()}>{busy ? 'Recording…' : 'Record response'}<Send aria-hidden="true"/></Button><p className="concern-small">Recording a status does not determine wrongdoing or trigger enforcement. Replies stay inside this preview.</p></form>}
      </section><aside><section className="concern-next"><h2>Next action: {CONCERN_STATUS[selected.status]?.owner}</h2><p>{CONCERN_STATUS[selected.status]?.next}</p><small>Updated {dateLabel(selected.updatedAt)}</small></section><ConcernHistory record={selected}/></aside></div>
    </> : <>
      <div className="concern-metrics" aria-label="Family report totals"><div><ClipboardList aria-hidden="true"/><span>Ready for review</span><strong>{awaitingReview.length}</strong><small>New or in review</small></div><div><MessageCircle aria-hidden="true"/><span>Waiting for family</span><strong>{concerns.filter(record => record.status === 'needs_info').length}</strong><small>More details requested</small></div><div><CheckCircle2 aria-hidden="true"/><span>Closed</span><strong>{concerns.filter(record => record.status === 'closed').length}</strong><small>Closing response recorded</small></div></div>
      <div className="applications-toolbar"><div className="segmented" aria-label="Filter family reports">{[['review', 'Needs review'], ['waiting', 'Waiting for family'], ['all', 'All reports']].map(([id, label]) => <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}</div></div>
      {visible.length ? <div className="concern-list">{visible.map(record => <article className="concern-list-row" key={record.id}><div><ConcernStatus status={record.status}/>{isSafetyFlagged(record) && !record.referral && <SafetyFlag/>}<h2>{record.providerName}</h2><p>{record.categories.map(id => CONCERN_CATEGORIES.find(item => item.id === id)?.label || id).join(' · ')}</p><small>Updated {dateLabel(record.updatedAt)} · Next action: {CONCERN_STATUS[record.status]?.owner}</small></div><Button primary={['received', 'in_review'].includes(record.status)} onClick={() => open(record)}>{['received', 'in_review'].includes(record.status) ? 'Review report' : 'View report'}<ArrowRight aria-hidden="true"/></Button></article>)}</div> : <Empty title={filter === 'review' ? 'No reports need review' : filter === 'waiting' ? 'No family responses pending' : 'No family reports yet'}>{filter === 'all' ? 'Reports appear here when a family chooses to share them.' : 'Choose All reports to see the complete report history.'}</Empty>}
      <p className="concern-module-note">Only reports explicitly shared by a family appear here. A report does not establish wrongdoing; providers cannot access these reports.</p>
    </>}
    {discarding && <Modal title="Discard your unsent response?" onClose={() => setDiscarding(false)} footer={<><Button onClick={() => setDiscarding(false)}>Keep writing</Button><Button className="danger" onClick={close}>Discard response</Button></>}><p>Your changes have not been recorded or shared with the family.</p></Modal>}
  </div>;
}
