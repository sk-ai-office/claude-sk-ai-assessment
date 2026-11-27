import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight, Check, CheckCircle2, ChevronDown, ClipboardCheck,
  Clock3, ExternalLink, FileCheck2, History, Info, MessageSquareText,
  Send, ShieldCheck,
} from 'lucide-react';
import { Button, Field, Modal, Notice } from './ui';
import { dateLabel, timeLabel } from './domain';
import './licensing.css';

const COPY = {
  draft: ['Prepare your application', 'Review your details and complete the preparation checks before submitting. Your reviewer will receive a saved copy.'],
  submitted: ['Your application is with the reviewer', 'Your submitted information is saved. Any requests for clarification and your application’s status will appear here.'],
  corrections_requested: ['A few details need your attention', 'Review each highlighted request. Update the answer or add a clarification, then send the application back for review.'],
  resubmitted: ['Your revised application is with the reviewer', 'Your earlier submission is preserved. The reviewer can see exactly what changed.'],
  reviewed: ['Form review is complete', 'Your application is awaiting a separate decision. Form review alone does not activate a provider listing.'],
  approved: ['Your provider workspace is ready', 'Your application history is available below. Manage your application availability from your provider profile.'],
  declined: ['A decision has been recorded', 'Read the reviewer’s reason and application history below.'],
  withdrawn: ['This application has been withdrawn', 'No further review is underway. Your submissions and application history remain available below.'],
};

const REVIEW_COPY = {
  draft: ['The applicant is preparing their submission', 'Review can begin once the applicant submits their information.'],
  submitted: ['Review the submitted information', 'Request a correction for a specific answer, or complete form review before recording a separate decision.'],
  corrections_requested: ['Waiting for the applicant’s corrections', 'The applicant can see your requests beside the relevant answers. Their earlier submission stays in the history.'],
  resubmitted: ['A revised application is ready', 'Check the changed answers and the applicant’s response to each correction request.'],
  reviewed: ['Record the application decision', 'Form review is complete. Record a separate decision with a clear reason for the applicant.'],
  approved: ['Approval recorded', 'The provider workspace has been created. The provider can now manage their intake availability; the application history remains below.'],
  declined: ['Decision recorded', 'The applicant can see the reason and the full application history.'],
  withdrawn: ['The applicant withdrew this application', 'No licensing decision or provider setup was completed. The history is available below.'],
};

const STATUS_LABELS = {
  draft: 'Draft application', submitted: 'Submitted for review',
  corrections_requested: 'Updates requested', resubmitted: 'Resubmitted for review',
  reviewed: 'Review complete · decision pending', approved: 'Approval recorded',
  declined: 'Declined', withdrawn: 'Withdrawn',
};

const FALLBACK_FIELDS = [
  { id: 'facilityName', label: 'Facility name', type: 'text', section: 'Facility details' },
  { id: 'contactName', label: 'Contact name', type: 'text', section: 'Facility details' },
  { id: 'email', label: 'Email address', type: 'email', section: 'Facility details' },
  { id: 'address', label: 'Street address', type: 'text', section: 'Facility details' },
  { id: 'city', label: 'City', type: 'text', section: 'Facility details' },
  { id: 'postalCode', label: 'Postal code', type: 'text', section: 'Facility details' },
  { id: 'openingDate', label: 'Planned opening date', type: 'date', section: 'Care program' },
  { id: 'capacity', label: 'Proposed spaces', type: 'number', min: 1, max: 12, section: 'Care program' },
  { id: 'hours', label: 'Planned care hours', type: 'hours', section: 'Care program' },
  { id: 'programDescription', label: 'Tell us about your care program', type: 'textarea', section: 'Care program' },
  { id: 'premisesReady', label: 'The example premises information is ready', type: 'checkbox', section: 'Preparation checks' },
  { id: 'safetyPlanReady', label: 'The example safety plan is ready', type: 'checkbox', section: 'Preparation checks' },
  { id: 'referencesReady', label: 'The example references are ready', type: 'checkbox', section: 'Preparation checks' },
];

function copy(value) {
  return JSON.parse(JSON.stringify(value));
}

function correctionResponses(record) {
  return Object.fromEntries((record.corrections || []).filter(item => item.status === 'open').map(item => [item.id, item.applicantResponse || '']));
}

function valueLabel(field, value) {
  if (field.type === 'checkbox') return value ? 'Example preparation confirmed' : 'Not yet confirmed';
  if (field.type === 'hours') return /^([01]\d|2[0-3]):[0-5]\d$/.test(value?.open || '') && /^([01]\d|2[0-3]):[0-5]\d$/.test(value?.close || '') ? `${timeLabel(value.open)} – ${timeLabel(value.close)}` : 'Valid opening and closing times needed';
  if (field.type === 'date') return /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(Date.parse(value)) ? dateLabel(value) : 'Valid date needed';
  return String(value ?? '').trim() || 'Not provided';
}

function statusTone(status) {
  if (status === 'approved') return 'success';
  if (status === 'corrections_requested') return 'attention';
  if (status === 'declined' || status === 'withdrawn') return 'closed';
  return 'pending';
}

function StepProgress({ status }) {
  const position = {
    draft: 0, submitted: 1, corrections_requested: 1, resubmitted: 1,
    reviewed: 2, approved: 4, declined: 2, withdrawn: 0,
  }[status] ?? 0;
  return (
    <ol className="license-steps" aria-label="Application progress">
      {['Prepare application', 'Form review', 'Decision', 'Provider setup'].map((label, index) => (
        <li key={label} className={position > index ? 'complete' : position === index ? 'current' : ''} aria-current={position === index ? 'step' : undefined}>
          <span className="license-step-number" aria-hidden="true">{position > index ? <Check /> : index + 1}</span>
          <span>{label}{position > index && <span className="sr-only"> — complete</span>}</span>
        </li>
      ))}
    </ol>
  );
}

function CorrectionNote({ correction, editable, response, onResponse }) {
  return (
    <div className={`license-correction-note ${correction.status === 'responded' ? 'responded' : ''}`}>
      <MessageSquareText aria-hidden="true" />
      <div>
        <strong>{correction.status === 'responded' ? 'Updated in the resubmission' : 'Reviewer requested a correction'}</strong>
        <p>{correction.note}</p>
        {editable && correction.status === 'open' ? (
          <label className="field license-correction-response" htmlFor={`response-${correction.id}`}>
            <span>Your response to this request</span>
            <textarea id={`response-${correction.id}`} rows={2} maxLength={1000} value={response || ''} onChange={event => onResponse(event.target.value)} placeholder="Explain the correction or clarify the existing answer." />
            <small>Update the answer above or explain it here before resubmitting.</small>
          </label>
        ) : correction.applicantResponse ? <div className="license-submitted-response"><strong>Applicant’s response</strong><p>{correction.applicantResponse}</p></div> : null}
      </div>
    </div>
  );
}

function ApplicationField({ field, value, editable, onChange, corrections, responses, onResponse }) {
  const fieldId = `license-${field.id}`;
  const activeCorrections = corrections.filter(item => item.field === field.id && item.status !== 'resolved');
  const wide = ['textarea', 'hours', 'checkbox'].includes(field.type);
  const controls = { id: fieldId, value: value ?? '', disabled: !editable };
  return (
    <div className={`license-field ${wide ? 'wide' : ''} ${activeCorrections.length ? 'has-correction' : ''}`}>
      {editable ? field.type === 'checkbox' ? (
        <label className="license-check" htmlFor={fieldId}>
          <input id={fieldId} type="checkbox" checked={value === true} onChange={event => onChange(event.target.checked)} />
          <span><strong>{field.label}</strong>{field.help && <small>{field.help}</small>}</span>
        </label>
      ) : field.type === 'hours' ? (
        <fieldset className="license-hours">
          <legend>{field.label}</legend>
          <div>
            <Field label="Opening time"><input type="time" value={value?.open ?? ''} onChange={event => onChange({ ...value, open: event.target.value })} /></Field>
            <Field label="Closing time"><input type="time" value={value?.close ?? ''} onChange={event => onChange({ ...value, close: event.target.value })} /></Field>
          </div>
          {field.help && <p className="license-field-help">{field.help}</p>}
        </fieldset>
      ) : (
        <label className="field" htmlFor={fieldId}>
          <span>{field.label}</span>
          {field.type === 'textarea' ? (
            <textarea {...controls} rows={4} maxLength={field.maxLength ?? 2000} onChange={event => onChange(event.target.value)} />
          ) : (
            <input {...controls} type={['email', 'date', 'number', 'tel'].includes(field.type) ? field.type : 'text'} min={field.min} max={field.max} maxLength={field.maxLength ?? 200} onChange={event => onChange(field.type === 'number' && event.target.value !== '' ? Number(event.target.value) : event.target.value)} />
          )}
          {field.help && <small>{field.help}</small>}
        </label>
      ) : (
        <dl className="license-answer">
          <dt>{field.label}</dt>
          <dd className={field.type === 'checkbox' ? `license-check-answer ${value ? 'confirmed' : ''}` : ''}>
            {field.type === 'checkbox' && (value ? <CheckCircle2 aria-hidden="true" /> : <Clock3 aria-hidden="true" />)}
            {valueLabel(field, value)}
          </dd>
        </dl>
      )}
      {activeCorrections.map(correction => <CorrectionNote key={correction.id} correction={correction} editable={editable} response={responses[correction.id]} onResponse={value => onResponse(correction.id, value)} />)}
    </div>
  );
}

function ApplicationHistory({ record, fields }) {
  const labelFor = id => fields.find(field => field.id === id)?.label || id;
  return (
    <section className="license-history" aria-labelledby="license-history-title">
      <div className="license-section-title"><History aria-hidden="true" /><h2 id="license-history-title">Application history</h2></div>
      <p className="license-section-intro">Submissions and decisions stay recorded as the application moves forward.</p>
      {(record.revisions || []).length > 0 && (
        <div className="license-revisions">
          {[...record.revisions].reverse().map(revision => (
            <details key={revision.id} className="license-revision">
              <summary><span><FileCheck2 aria-hidden="true" />Submission {revision.number}<small>{dateLabel(revision.submittedAt)}</small></span><ChevronDown aria-hidden="true" /></summary>
              <div>
                <p className="license-revision-changes">{revision.number === 1 ? 'First submitted copy of the application.' : revision.changedFields?.length ? `Updated: ${revision.changedFields.map(labelFor).join(', ')}.` : 'Answers unchanged; correction response submitted.'}</p>
                {revision.responses?.filter(response => response.response).map(response => <div className="license-revision-response" key={response.correctionId}><strong>Response about {labelFor(response.field)}</strong><p>{response.response}</p></div>)}
                <dl className="license-snapshot">{fields.map(field => <div key={field.id}><dt>{field.label}</dt><dd>{valueLabel(field, revision.snapshot?.[field.id])}</dd></div>)}</dl>
              </div>
            </details>
          ))}
        </div>
      )}
      <ol className="license-audit">
        {[...(record.audit || [])].reverse().map(event => (
          <li key={event.id}>
            <span className="license-audit-dot" aria-hidden="true" />
            <div><strong>{event.title}</strong><p>{event.detail}</p><small>{event.actor} · {dateLabel(event.at)}</small></div>
          </li>
        ))}
        {!record.audit?.length && <li className="license-history-empty">Your first saved change will appear here.</li>}
      </ol>
    </section>
  );
}

export default function LicensingWorkspace({ user, caseRecord, onChange, onDirty }) {
  const [draft, setDraft] = useState(() => copy(caseRecord.fields));
  const [baseline, setBaseline] = useState(() => copy(caseRecord.fields));
  const [responses, setResponses] = useState(() => correctionResponses(caseRecord));
  const [responseBaseline, setResponseBaseline] = useState(() => correctionResponses(caseRecord));
  const [baseVersion, setBaseVersion] = useState(caseRecord.version);
  const [baseCreatedAt, setBaseCreatedAt] = useState(caseRecord.createdAt);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [correctionField, setCorrectionField] = useState('programDescription');
  const [correctionText, setCorrectionText] = useState('');
  const [pendingCorrections, setPendingCorrections] = useState([]);
  const [decision, setDecision] = useState(null);
  const [reason, setReason] = useState('');
  const [decisionError, setDecisionError] = useState('');
  const dirtyCallback = useRef(onDirty);
  const actionLock = useRef(false);
  const mounted = useRef(true);
  const currentUser = useRef(user.id);
  const workspaceElement = useRef(null);
  const errorElement = useRef(null);
  dirtyCallback.current = onDirty;
  currentUser.current = user.id;
  const applicant = user.role === 'applicant';
  const editable = applicant && caseRecord.allowedActions?.includes('save');
  const fields = Array.isArray(caseRecord.schema) ? caseRecord.schema : FALLBACK_FIELDS;
  const allowed = action => (caseRecord.allowedActions || []).includes(action);
  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline) || JSON.stringify(responses) !== JSON.stringify(responseBaseline);
  const reviewerDirty = !applicant && (pendingCorrections.length > 0 || correctionText.trim() || reviewNote.trim());
  const status = caseRecord.status;
  const next = (applicant ? COPY : REVIEW_COPY)[status] || COPY.draft;
  const corrections = caseRecord.corrections || [];
  const sections = [...new Set(fields.map(field => field.section || 'Application details'))];
  const checks = fields.filter(field => field.type === 'checkbox');
  const completedChecks = checks.filter(field => draft[field.id] === true).length;
  const openCorrections = corrections.filter(item => item.status === 'open');
  const addressedCorrections = openCorrections.filter(item => JSON.stringify(draft[item.field]) !== JSON.stringify(item.originalValue) || responses[item.id]?.trim()).length;
  const trackingCorrections = applicant && editable && openCorrections.length > 0;
  const progressValue = trackingCorrections ? addressedCorrections : completedChecks;
  const progressTotal = trackingCorrections ? openCorrections.length : checks.length;
  const statusLabel = STATUS_LABELS[status] || caseRecord.statusLabel || status.replaceAll('_', ' ');

  useEffect(() => {
    if ((caseRecord.version > baseVersion || caseRecord.createdAt !== baseCreatedAt) && !dirty) {
      setDraft(copy(caseRecord.fields));
      setBaseline(copy(caseRecord.fields));
      setResponses(correctionResponses(caseRecord));
      setResponseBaseline(correctionResponses(caseRecord));
      setBaseVersion(caseRecord.version);
      setBaseCreatedAt(caseRecord.createdAt);
    }
  }, [caseRecord.version, caseRecord.createdAt, caseRecord.fields, baseVersion, baseCreatedAt, dirty]);

  useEffect(() => {
    dirtyCallback.current?.(Boolean(dirty || reviewerDirty || busy));
  }, [dirty, reviewerDirty, busy]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; dirtyCallback.current?.(false); };
  }, []);

  useEffect(() => {
    if (error) {
      errorElement.current?.scrollIntoView({ block: 'center' });
      errorElement.current?.focus({ preventScroll: true });
    }
  }, [error]);

  function acceptRecord(nextRecord) {
    setDraft(copy(nextRecord.fields));
    setBaseline(copy(nextRecord.fields));
    setResponses(correctionResponses(nextRecord));
    setResponseBaseline(correctionResponses(nextRecord));
    setBaseVersion(nextRecord.version);
    setBaseCreatedAt(nextRecord.createdAt);
    return nextRecord;
  }

  async function act(input, message) {
    if (actionLock.current) return null;
    actionLock.current = true;
    const actorId = user.id;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const result = await onChange({ version: caseRecord.version, ...input });
      if (!mounted.current || currentUser.current !== actorId) return null;
      acceptRecord(result);
      setSuccess(message);
      workspaceElement.current?.scrollIntoView({ block: 'start' });
      return result;
    } catch (failure) {
      if (mounted.current && currentUser.current === actorId) setError(failure.message || 'Your change could not be saved. Please try again.');
      return null;
    } finally {
      actionLock.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function saveAndSubmit(submit = false) {
    if (actionLock.current) return;
    actionLock.current = true;
    const actorId = user.id;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      let updated = caseRecord;
      if (dirty) updated = await onChange({ action: 'save', version: baseVersion, fields: draft, responses });
      if (!mounted.current || currentUser.current !== actorId) return;
      acceptRecord(updated);
      if (submit) {
        updated = await onChange({ action: 'submit', version: updated.version });
        if (!mounted.current || currentUser.current !== actorId) return;
        acceptRecord(updated);
        setSuccess(status === 'corrections_requested' ? 'Your revised application has been sent to the reviewer.' : 'Your application has been sent for review.');
        workspaceElement.current?.scrollIntoView({ block: 'start' });
      } else {
        setSuccess('Your application details are saved.');
      }
    } catch (failure) {
      if (mounted.current && currentUser.current === actorId) setError(failure.message || 'Your change could not be saved. Please try again.');
    } finally {
      actionLock.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  function addCorrection() {
    if (actionLock.current) return;
    setError('');
    if (!correctionText.trim()) {
      setError('Describe what the applicant needs to change.');
      return;
    }
    setPendingCorrections(previous => [...previous.filter(item => item.field !== correctionField), { field: correctionField, note: correctionText.trim() }]);
    setCorrectionText('');
  }

  async function sendCorrections(event) {
    event.preventDefault();
    const items = correctionText.trim()
      ? [...pendingCorrections.filter(item => item.field !== correctionField), { field: correctionField, note: correctionText.trim() }]
      : pendingCorrections;
    if (!items.length) {
      setError('Add at least one field and correction request.');
      return;
    }
    const result = await act({ action: 'request_corrections', corrections: items }, 'Correction requests were sent to the applicant.');
    if (result) {
      setPendingCorrections([]);
      setCorrectionText('');
      setReviewNote('');
    }
  }

  async function completeReview(event) {
    event.preventDefault();
    const result = await act({ action: 'review', note: reviewNote }, 'Form review is complete. A separate decision can now be recorded.');
    if (result) {
      setReviewNote('');
      setPendingCorrections([]);
      setCorrectionText('');
    }
  }

  function openDecision(action) {
    if (actionLock.current) return;
    setDecision(action);
    setReason('');
    setDecisionError('');
  }

  async function recordDecision(event) {
    event.preventDefault();
    if (actionLock.current) return;
    if (!reason.trim()) {
      setDecisionError('Add a reason so the applicant can understand this decision.');
      return;
    }
    actionLock.current = true;
    const actorId = user.id;
    setBusy(true);
    setDecisionError('');
    setError('');
    try {
      const result = await onChange({ action: decision, version: caseRecord.version, reason: reason.trim() });
      if (!mounted.current || currentUser.current !== actorId) return;
      acceptRecord(result);
      setSuccess(decision === 'approve' ? 'Approval recorded. The provider workspace is ready.' : decision === 'withdraw' ? 'Application withdrawn. Its history is preserved.' : 'Decline recorded. The applicant can read your reason.');
      setDecision(null);
      setPendingCorrections([]);
      setReviewNote('');
      setCorrectionText('');
      workspaceElement.current?.scrollIntoView({ block: 'start' });
    } catch (failure) {
      if (mounted.current && currentUser.current === actorId) setDecisionError(failure.message || 'The decision could not be saved. Please try again.');
    } finally {
      actionLock.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return (
    <div className="license-workspace" ref={workspaceElement}>
      <div className="license-page-heading">
        <div>
          <p className="license-eyebrow">{applicant ? 'Provider application' : 'Application review'}</p>
          <h1>{caseRecord.fields.facilityName}</h1>
          <p>Family child care home · {caseRecord.fields.city || 'Saskatoon'}</p>
        </div>
        <span className={`license-status ${statusTone(status)}`}><span aria-hidden="true" />{statusLabel}</span>
      </div>

      <StepProgress status={status} />

      <section className={`license-next-step ${status === 'approved' ? 'complete' : ''}`} aria-label="Your next step">
        <div className="license-next-icon" aria-hidden="true">{status === 'approved' ? <CheckCircle2 /> : <ClipboardCheck />}</div>
        <div><p className="license-eyebrow">{['approved', 'declined', 'withdrawn'].includes(status) ? 'Application status' : 'Your next step'}</p><h2>{next[0]}</h2><p>{next[1]}</p></div>
        {applicant && editable ? (
          <Button disabled={busy} onClick={() => {
            const nextCorrection = openCorrections[0];
            const nextCheck = checks.find(field => draft[field.id] !== true);
            const target = document.getElementById(nextCorrection ? `response-${nextCorrection.id}` : nextCheck ? `license-${nextCheck.id}` : 'license-save-actions');
            target?.scrollIntoView({ block: 'center' });
            target?.focus({ preventScroll: true });
          }}>{openCorrections.length ? 'Review requested updates' : completedChecks < checks.length ? 'Complete preparation checks' : 'Review & submit'}<ArrowRight /></Button>
        ) : !applicant && status === 'reviewed' ? (
          <Button disabled={busy} onClick={() => document.getElementById('license-approval-title')?.scrollIntoView({ block: 'center' })}>Record decision<ArrowRight /></Button>
        ) : null}
      </section>

      {error && <div ref={errorElement} tabIndex={-1}><Notice error>{error}</Notice></div>}
      {success && <Notice>{success}</Notice>}
      {dirty && (caseRecord.version > baseVersion || caseRecord.createdAt !== baseCreatedAt) && <Notice error>This application changed in another view. Your unsaved answers are still here. <button className="inline-link" onClick={() => { acceptRecord(caseRecord); setError(''); }}>Load the latest saved details</button> before editing again.</Notice>}

      <div className="license-layout">
        <div className="license-main">
          {caseRecord.decision && (
            <section className={`license-decision-record ${statusTone(status)}`}>
              <ShieldCheck aria-hidden="true" />
              <div><h2>{caseRecord.decision.outcome === 'approved' ? 'Approval recorded' : 'Decline recorded'}</h2><p>{caseRecord.decision.reason}</p><small>{dateLabel(caseRecord.decision.at)} · Preview only; no actual licence issued.</small></div>
            </section>
          )}

          {caseRecord.review && (
            <div className="license-review-record"><FileCheck2 aria-hidden="true" /><div><strong>Form review completed {dateLabel(caseRecord.review.at)}</strong>{caseRecord.review.note && <p>{caseRecord.review.note}</p>}<small>Review of the submitted information is separate from the application decision.</small></div></div>
          )}

          <form onSubmit={event => { event.preventDefault(); saveAndSubmit(true); }} noValidate>
            <fieldset className="license-form-fieldset" disabled={busy}>
              {sections.map((section, index) => (
                <section className="license-form-section" key={section} aria-labelledby={`license-section-${index}`}>
                  <div className="license-section-heading"><span>{String(index + 1).padStart(2, '0')}</span><h2 id={`license-section-${index}`}>{section.replace(/^Demo /, '')}</h2></div>
                  {fields.filter(field => (field.section || 'Application details') === section).some(field => field.type === 'checkbox') && <p className="license-section-intro">These illustrative checks cover preparation only. No supporting documents are uploaded or verified, and they do not establish licensing compliance.</p>}
                  <div className="license-field-grid">
                    {fields.filter(field => (field.section || 'Application details') === section).map(field => (
                      <ApplicationField key={field.id} field={field} value={editable ? draft[field.id] : (caseRecord.submittedSnapshot || caseRecord.fields)[field.id]} editable={editable} corrections={corrections} responses={responses} onResponse={(id, value) => { setResponses(previous => ({ ...previous, [id]: value })); setSuccess(''); }} onChange={value => { setDraft(previous => ({ ...previous, [field.id]: value })); setSuccess(''); }} />
                    ))}
                  </div>
                </section>
              ))}
              {editable && (
                <div id="license-save-actions" className="license-save-bar" tabIndex={-1}>
                  <p><span className={`license-save-dot ${dirty ? 'unsaved' : ''}`} aria-hidden="true" />{dirty ? 'You have unsaved changes' : 'All changes saved'}</p>
                  <div><Button type="button" onClick={() => saveAndSubmit(false)} disabled={busy || !dirty}>{busy ? 'Saving…' : 'Save changes'}</Button>{allowed('submit') && <Button primary type="submit" disabled={busy}><Send />{busy ? 'Please wait…' : status === 'corrections_requested' ? 'Resubmit for review' : 'Submit for review'}</Button>}</div>
                </div>
              )}
            </fieldset>
          </form>

          {!applicant && allowed('request_corrections') && (
            <section className="license-review-actions" aria-labelledby="license-review-actions-title">
              <div className="license-section-title"><MessageSquareText aria-hidden="true" /><h2 id="license-review-actions-title">Send a clear correction request</h2></div>
              <p className="license-section-intro">Choose the answer that needs attention and explain what would make it complete.</p>
              <form onSubmit={sendCorrections}>
                <fieldset disabled={busy} className="license-form-fieldset">
                  <Field label="Answer to correct"><select value={correctionField} onChange={event => setCorrectionField(event.target.value)}>{fields.map(field => <option key={field.id} value={field.id}>{field.label}</option>)}</select></Field>
                  <Field label="What needs to change?" hint="Be specific. The applicant will see this note beside the selected answer."><textarea value={correctionText} maxLength={1000} rows={3} placeholder="For example, describe the outdoor play activities in your program." onChange={event => setCorrectionText(event.target.value)} /></Field>
                  <Button type="button" quiet onClick={addCorrection}>+ Add this request</Button>
                  {pendingCorrections.length > 0 && <ul className="license-pending-corrections">{pendingCorrections.map(item => <li key={item.field}><div><strong>{fields.find(field => field.id === item.field)?.label || item.field}</strong><p>{item.note}</p></div><button type="button" className="inline-link" aria-label={`Remove correction for ${fields.find(field => field.id === item.field)?.label || item.field}`} onClick={() => setPendingCorrections(previous => previous.filter(correction => correction.field !== item.field))}>Remove</button></li>)}</ul>}
                  <Button type="submit" disabled={busy || (!pendingCorrections.length && !correctionText.trim())}><Send />{busy ? 'Sending…' : 'Send correction requests'}</Button>
                </fieldset>
              </form>
            </section>
          )}

          {!applicant && allowed('review') && (
            <section className="license-complete-review" aria-labelledby="license-complete-review-title">
              <div className="license-section-title"><ClipboardCheck aria-hidden="true" /><h2 id="license-complete-review-title">Ready to complete form review?</h2></div>
              <p className="license-section-intro">Complete this step when the submitted answers are clear. It does not issue a licence or make a provider listing available.</p>
              <form onSubmit={completeReview}>
                <Field label="Review note" hint="Record a short summary for the application history."><textarea rows={3} maxLength={1000} value={reviewNote} disabled={busy} onChange={event => setReviewNote(event.target.value)} placeholder="Summarize the information reviewed and any clarification received." /></Field>
                <Button primary type="submit" disabled={busy || pendingCorrections.length > 0 || Boolean(correctionText.trim())}><FileCheck2 />{busy ? 'Saving…' : 'Complete form review'}</Button>
                {(pendingCorrections.length > 0 || correctionText.trim()) && <p className="license-action-hint">Send or remove your draft correction requests before completing review.</p>}
              </form>
            </section>
          )}

          {!applicant && allowed('approve') && (
            <section className="license-approval-panel" aria-labelledby="license-approval-title">
              <div className="license-section-title"><ShieldCheck aria-hidden="true" /><h2 id="license-approval-title">Application decision</h2></div>
              <p>Record the outcome and explain the decision. Approval creates the provider workspace, where the provider can manage intake availability.</p>
              <p className="license-action-hint">This preview abbreviates the real requirements and cannot issue an actual licence.</p>
              <Button primary disabled={busy} onClick={() => openDecision('approve')}>Record approval<ArrowRight /></Button>
            </section>
          )}

          {(allowed('withdraw') || allowed('decline')) && (
            <div className="license-alternate-action">
              <p>{applicant ? 'You can withdraw this application before an approval is recorded.' : 'A decline needs a clear reason that the applicant can read.'}</p>
              <Button quiet disabled={busy || dirty} onClick={() => openDecision(applicant ? 'withdraw' : 'decline')}>{applicant ? 'Withdraw application' : 'Record decline'}</Button>
            </div>
          )}

          <ApplicationHistory record={caseRecord} fields={fields} />
        </div>

        <aside className="license-sidebar" aria-label="Application guidance">
          <section className="license-sidebar-panel">
            <span className="license-panel-icon"><ClipboardCheck aria-hidden="true" /></span>
            <h2>{trackingCorrections ? 'Respond to the reviewer' : applicant && editable ? 'Ready for your next step' : 'One connected case'}</h2>
            {applicant && editable ? <>
              <div className="license-check-progress"><strong>{progressValue}<span>/{progressTotal}</span></strong><p>{trackingCorrections ? 'requests addressed' : 'preparation checks confirmed'}</p></div>
              <div className="license-progress-track" role="progressbar" aria-label={trackingCorrections ? 'Correction requests addressed' : 'Preparation checks confirmed'} aria-valuenow={progressValue} aria-valuemin={0} aria-valuemax={progressTotal || 1}><span style={{ width: `${progressTotal ? progressValue / progressTotal * 100 : 0}%` }} /></div>
              <p>{trackingCorrections ? 'Each request appears beside the relevant answer. Update the answer or add a response, then resubmit for review.' : 'Review the details and preparation checks before sending your application.'}</p>
            </> : <p>The applicant and reviewer see the same saved case. Each submission keeps a separate copy of the answers.</p>}
            <ul className="license-small-list"><li><Check aria-hidden="true" />A clear next action</li><li><Check aria-hidden="true" />Corrections tied to answers</li><li><Check aria-hidden="true" />A recorded decision history</li></ul>
          </section>
          <section className="license-source-panel">
            <div className="license-section-title"><Info aria-hidden="true" /><h2>Understand the process</h2></div>
            <p>Consult the official sources for the complete application requirements.</p>
            <div className="license-source-links">{(caseRecord.sources || []).map((source, index) => <a key={source.url || index} href={source.url} target="_blank" rel="noreferrer">{source.title || source.label || 'Official application guidance'}<ExternalLink aria-hidden="true" /></a>)}</div>
          </section>
        </aside>
      </div>

      {decision && (
        <Modal title={decision === 'approve' ? 'Record approval' : decision === 'decline' ? 'Record decline' : 'Withdraw this application'} onClose={() => { if (!busy) setDecision(null); }}>
          <form onSubmit={recordDecision} className="license-decision-form">
            <p>{decision === 'approve' ? 'Approval creates the provider workspace. This preview abbreviates the real requirements and does not issue an actual licence.' : decision === 'decline' ? 'The applicant will see your reason and this application will close. This preview abbreviates the real requirements and does not make an actual licensing decision.' : 'This stops the application. Its submissions and history will remain available.'}</p>
            {decisionError && <Notice error>{decisionError}</Notice>}
            <Field label={decision === 'withdraw' ? 'Reason for withdrawing' : 'Decision reason'}><textarea autoFocus rows={4} maxLength={1000} value={reason} disabled={busy} onChange={event => setReason(event.target.value)} placeholder="Explain the reason and any relevant next step." /></Field>
            <div className="license-dialog-actions"><Button type="button" onClick={() => setDecision(null)} disabled={busy}>Cancel</Button><Button type="submit" primary={decision === 'approve'} className={decision === 'approve' ? '' : 'danger'} disabled={busy || !reason.trim()}>{busy ? 'Saving…' : decision === 'approve' ? 'Approve & create workspace' : decision === 'decline' ? 'Record decline' : 'Withdraw application'}</Button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
