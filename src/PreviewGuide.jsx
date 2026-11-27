import {useEffect, useRef} from 'react';
import {ArrowLeft, ArrowRight, CheckCircle2, Compass, X} from 'lucide-react';
import './guide.css';

// Provider-first story: the provider's two stages are the spine, and the
// family and ministry join where they interact with the provider. Each step
// loads its own fictional scene (built server-side through real domain
// actions) and highlights the exact element the step describes.
export const STAGES = [
  {id: 'licensing', label: 'Stage 1 · Before approval'},
  {id: 'operating', label: 'Stage 2 · Operating'}
];

export const TOUR_STEPS = [
  {stage: 'licensing', group: 'provider', tab: 'licensing', scene: 'licence-draft', audience: 'Provider',
    title: 'One licence application, one next step.',
    highlight: {selector: '.license-next-step'},
    why: 'Providers see what to do next instead of piecing it together from several forms.',
    try: 'Tick the three preparation checks, then submit.'},
  {stage: 'licensing', group: 'ministry', tab: 'licensing', scene: 'licence-submitted', audience: 'Ministry',
    title: 'Ask for exactly what is missing.',
    highlight: {selector: '.license-review-actions'},
    why: 'A correction tied to one answer is faster to act on than a general email.',
    try: 'Pick an answer and add a correction request.'},
  {stage: 'licensing', group: 'provider', tab: 'licensing', scene: 'licence-correction', audience: 'Provider',
    title: 'Fix only what was asked.',
    highlight: {selector: '.license-correction-note'},
    why: 'The request sits beside the answer it is about. Earlier versions stay in the history.',
    try: 'Edit the plan or reply to the request, then resubmit.'},
  {stage: 'licensing', group: 'ministry', tab: 'licensing', scene: 'licence-approved', audience: 'Ministry',
    title: 'A person makes the decision.',
    highlight: {selector: '.license-decision-record'},
    why: 'Approval is a separate, recorded decision with a reason. Nothing is approved automatically.',
    try: 'Scroll to the history to see every submission and decision.'},
  {stage: 'operating', group: 'provider', tab: 'overview', scene: 'operating', audience: 'Provider',
    title: 'Approval opens the daily workspace.',
    highlight: {selector: '.operations-hero'},
    why: 'Show tasks when they become relevant. Licensing and daily operations stay separate.',
    try: 'Open Listing to see that the provider chose to accept applications.'},
  {stage: 'operating', group: 'family', tab: 'find', scene: 'operating', audience: 'Family',
    title: 'Families can now find and apply.',
    highlight: {selector: 'article.provider-row', text: 'Meadow & Pine'},
    why: 'Age, schedule and sources are checked up front. Unknown availability stays visibly unknown.',
    try: 'Open Meadow & Pine, review exactly what is shared, then send.'},
  {stage: 'operating', group: 'provider', tab: 'applications', scene: 'family-applied', audience: 'Provider',
    title: 'The application arrives, with consent.',
    highlight: {selector: 'article.application-row'},
    why: 'The family enters details once and chooses what this provider sees.',
    try: 'Open the application and reply to the family.'},
  {stage: 'operating', group: 'family', tab: 'applications', scene: 'provider-replied', audience: 'Family',
    title: 'The family sees the answer.',
    highlight: {selector: 'article.application-row'},
    why: 'One shared record replaces calling around and waiting for callbacks.',
    try: 'Open the application to read the full history.'},
  {stage: 'operating', group: 'ministry', tab: 'operations', scene: 'grant-submitted', audience: 'Ministry',
    title: 'Funding requests reach the right queue.',
    highlight: {selector: 'article.operations-queue-row'},
    why: 'Grants and reports arrive from the same provider record, with status both sides can see.',
    try: 'Review the request and acknowledge it or ask for changes.'},
  {stage: 'operating', group: 'ministry', tab: 'concerns', scene: 'concern-safety', audience: 'Ministry',
    title: 'Possible harm to a child comes first.',
    highlight: {selector: 'article.concern-list-row'},
    why: 'A fixed rule, not AI, stops the family before sending and flags the report. A person decides.',
    try: 'Open the report and record a referral to child protection.'}
];

export const QUICK_STEPS = [
  {summary: 'The provider prepares, submits and always sees the next step.', flow: ['Prepare', 'Submit', 'Track']},
  {summary: 'The reviewer reads the same case and requests one specific fix.', flow: ['Read', 'Request', 'Record']},
  {summary: 'The request appears right next to the answer it is about.', flow: ['See request', 'Update', 'Resubmit']},
  {summary: 'The reviewer records approval, with a reason, in the case history.', flow: ['Review', 'Decide', 'Record']},
  {summary: 'Families, funding and reports now live in one dashboard.', flow: ['Approved', 'Operational', 'Accepting']},
  {summary: 'Meadow & Pine now appears as accepting applications.', flow: ['Search', 'Check fit', 'Apply']},
  {summary: 'Only this provider sees what the family chose to share.', flow: ['Family sends', 'Provider reads', 'Provider replies']},
  {summary: 'Waitlist confirmed, with a date, in the family’s own app.', flow: ['Provider replies', 'Family sees', 'Plan ahead']},
  {summary: 'The provider’s request lands in the ministry review queue.', flow: ['Provider submits', 'Ministry reviews', 'Provider hears back']},
  {summary: 'Flagged reports sit at the top. The reviewer records the referral.', flow: ['Family warned', 'Report flagged', 'Person decides']}
];

function progressNote() { return null; }

export default function PreviewGuide({index, busy, overview, onStep, onExit, onTry, onWhy}) {
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({preventScroll: true}); }, [index]);
  const step = TOUR_STEPS[index];
  const quick = QUICK_STEPS[index];
  const note = progressNote(index, overview);
  return <section className="preview-guide" aria-label="Guided walkthrough">
    <div className="preview-guide-inner">
      <div className="guide-heading-row"><span className="guide-kicker"><Compass aria-hidden="true"/>Walkthrough · {index + 1} of {TOUR_STEPS.length} · {step.audience}</span><button className="guide-exit" onClick={onExit} disabled={busy}><X aria-hidden="true"/>Explore freely</button></div>
      <div className="guide-content guide-visual"><div><h2 ref={heading} tabIndex={-1}>{step.title}</h2><p>{quick.summary}</p>{step.action && <button className="guide-action" disabled={busy || !overview?.intakeReady} onClick={() => onTry(step.action)}>{overview?.applicationCount ? 'Open my application' : step.actionLabel}<ArrowRight aria-hidden="true"/></button>}</div><ol className="guide-flow" aria-label="How this step connects">{quick.flow.map((label, position) => <li key={label}><span>{position + 1}</span><strong>{label}</strong>{position < quick.flow.length - 1 && <ArrowRight aria-hidden="true"/>}</li>)}</ol></div>
      <details className="guide-more" key={index}><summary>Why this choice · what to try</summary><div><p>{step.description}</p><p><strong>Why:</strong> {step.why}</p><p><strong>Try:</strong> {step.try}</p>{note && <p className="guide-live-note"><CheckCircle2 aria-hidden="true"/>{note}</p>}</div></details>
      <div className="guide-navigation"><button disabled={busy || index === 0} onClick={() => onStep(index - 1)}><ArrowLeft aria-hidden="true"/>Back</button><label className="guide-step-select"><span className="sr-only">Walkthrough step</span><select value={index} disabled={busy} onChange={event => onStep(Number(event.target.value))}>{TOUR_STEPS.map((item, position) => <option key={position} value={position}>{position + 1}. {item.audience} · {item.title}</option>)}</select></label><button className="guide-next" disabled={busy} onClick={() => index === TOUR_STEPS.length - 1 ? onExit() : onStep(index + 1)}>{index === TOUR_STEPS.length - 1 ? 'Explore freely' : 'Next'}<ArrowRight aria-hidden="true"/></button><button className="guide-why-link" onClick={onWhy}>Why this proposal?</button></div>
    </div>
  </section>;
}
