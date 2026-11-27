import { ArrowRight, Check, ChevronRight, ClipboardCheck, ExternalLink, FileCheck2, House, LockKeyhole, MessageSquareText, RefreshCw, ShieldCheck, Sprout, UsersRound } from 'lucide-react';
import { Button } from './ui';
import './journey.css';

const STEPS = [
  { title: 'Prepare an application', actor: 'Applicant', account: 'applicant-meadow', icon: ClipboardCheck, description: 'Use the fictional provider details, complete the sample checks and send a saved copy for review.' },
  { title: 'Review and clarify', actor: 'Ministry reviewer', account: 'reviewer-jordan', icon: MessageSquareText, description: 'Ask for a specific correction, see the revised answers and complete form review.' },
  { title: 'Record a demo decision', actor: 'Ministry reviewer', account: 'reviewer-jordan', icon: ShieldCheck, description: 'Record a separate fictional approval. It creates a linked provider workspace.' },
  { title: 'Open provider intake', actor: 'Provider', account: 'provider-meadow', icon: House, description: 'Set application availability so families can see the next step in their search.' },
  { title: 'Find care and apply', actor: 'Family', account: 'family-morgan', icon: UsersRound, description: 'Find the new provider, review the selected child’s details and choose what to share.' },
  { title: 'Respond and follow progress', actor: 'Provider & family', account: 'provider-meadow', icon: Check, description: 'Respond as the provider, then return to the family view to see the update.' },
];

const ROLES = [
  { name: 'Applicant', account: 'applicant-meadow', icon: ClipboardCheck, person: 'Alex Patel', description: 'Prepare the provider application.' },
  { name: 'Ministry reviewer', account: 'reviewer-jordan', icon: ShieldCheck, person: 'Jordan Lee', description: 'Review, request corrections and decide.' },
  { name: 'Provider', account: 'provider-meadow', icon: House, person: 'Meadow & Pine', description: 'Manage intake and family applications.' },
  { name: 'Family', account: 'family-morgan', icon: UsersRound, person: 'Morgan family', description: 'Find care and track an application.' },
];

function journeyState(overview) {
  const status = overview.licensingStatus || 'draft';
  if (['declined', 'withdrawn'].includes(status)) return { step: status === 'declined' ? 2 : 0, account: 'applicant-meadow', tab: 'licensing', label: 'View application history', closed: true };
  if (overview.responseCount > 0) return { step: 6, account: 'family-morgan', tab: 'applications', label: 'See the family’s update', finished: true };
  if (overview.applicationCount > 0) return { step: 5, account: 'provider-meadow', tab: 'applications', label: 'Respond as the provider' };
  if (overview.intakeReady) return { step: 4, account: 'family-morgan', tab: 'find', label: 'Try the family journey' };
  if (overview.providerReady) return { step: 3, account: 'provider-meadow', tab: 'provider', label: 'Set up provider intake' };
  if (status === 'reviewed') return { step: 2, account: 'reviewer-jordan', tab: 'licensing', label: 'Record the demo decision' };
  if (status === 'corrections_requested') return { step: 1, account: 'applicant-meadow', tab: 'licensing', label: 'Respond to the reviewer' };
  if (status === 'submitted' || status === 'resubmitted') return { step: 1, account: 'reviewer-jordan', tab: 'licensing', label: 'Review the application' };
  return { step: 0, account: 'applicant-meadow', tab: 'licensing', label: 'Prepare the application' };
}

export default function JourneyHome({ overview = {}, onRoleChange, onStart, started = false, onReset, onHelp, busy = false }) {
  const progress = journeyState(overview);
  const providerName = overview.providerName || 'Meadow & Pine Family Child Care';
  const statusLabel = started ? overview.licensingStatusLabel || overview.statusLabel || 'Draft application' : 'Ready when you are';

  return (
    <div className="journey-home">
      <section className="journey-hero" aria-labelledby="journey-home-title">
        <div className="journey-hero-copy">
          <p className="journey-overline"><span aria-hidden="true" />Saskatchewan service concept</p>
          <h1 id="journey-home-title">A clearer path<br />to child care<span>.</span></h1>
          <p className="journey-lead">From a provider’s first application to a family’s next step.</p>
          <p className="journey-hero-description">Follow one fictional application across four roles. Details carry forward, corrections are clear, and every handoff has a next step. Try the complete journey in your own demo.</p>
          <div className="journey-hero-actions">
            <Button primary disabled={busy} onClick={started ? () => onRoleChange(progress.account, progress.tab) : onStart}>{busy ? 'Opening your demo…' : started ? progress.finished ? 'See the completed journey' : 'Continue journey' : 'Start guided demo'}<ArrowRight /></Button>
            {onHelp && <Button quiet disabled={busy} onClick={onHelp}>Help with the journey<ChevronRight /></Button>}
          </div>
          <div className="journey-hero-note"><LockKeyhole aria-hidden="true" /><span>Fictional information. Separate demo records for every visitor.</span></div>
        </div>

        <aside className="journey-scenario" aria-label="Your guided scenario">
          <div className="journey-scenario-top"><span className="journey-scenario-icon"><Sprout aria-hidden="true" /></span><span className={`journey-live-label ${started ? 'active' : ''}`}><span />{started ? 'Your demo is underway' : 'A connected demonstration'}</span></div>
          <p className="journey-overline">Your guided scenario</p>
          <h2>{providerName}</h2>
          <p className="journey-scenario-description">A fictional provider preparing to welcome families in Saskatchewan.</p>
          <dl className="journey-scenario-facts"><div><dt>Current stage</dt><dd>{statusLabel}</dd></div><div><dt>Connected roles</dt><dd>Applicant · Reviewer · Provider · Family</dd></div></dl>
          <div className="journey-scenario-progress"><div><span>{progress.finished ? 'Journey complete' : started ? 'Progress through the journey' : 'Six connected steps'}</span><strong>{started ? Math.min(progress.step, 6) : 0}<span> / 6</span></strong></div><div className="journey-progress" role="progressbar" aria-label="Completed journey steps" aria-valuemin={0} aria-valuemax={6} aria-valuenow={started ? progress.step : 0}><span style={{ width: `${started ? progress.step / 6 * 100 : 0}%` }} /></div></div>
          <div className="journey-scenario-next"><span className="journey-small-label">{progress.finished ? 'The handoff worked' : progress.closed ? 'Scenario closed' : 'Next up'}</span><p>{started ? progress.finished ? 'The family can see the provider’s response.' : progress.label : 'Step into the applicant’s view.'}</p></div>
        </aside>
      </section>

      <section className="journey-method" aria-label="What connects this experience">
        <div><span>01</span><p><strong>Enter details once.</strong> Carry the provider record into the next stage.</p></div>
        <div><span>02</span><p><strong>See what happens next.</strong> Follow clear requests, reviews and responses.</p></div>
        <div><span>03</span><p><strong>Share with intent.</strong> Review a child’s details before applying.</p></div>
      </section>

      <div className="journey-explore-layout">
        <section className="journey-path" aria-labelledby="journey-path-title">
          <div className="journey-section-heading"><p className="journey-overline">The complete path</p><h2 id="journey-path-title">Follow every handoff.</h2><p>One shared story, from application to response.</p></div>
          <ol className="journey-timeline">
            {STEPS.map((step, index) => {
              const completed = started && index < progress.step;
              const current = started && !progress.finished && index === progress.step;
              const locked = !started || index > progress.step || (step.account === 'provider-meadow' && !overview.providerReady);
              const Icon = step.icon;
              const targetAccount = current && overview.licensingStatus === 'corrections_requested' ? 'applicant-meadow' : step.account;
              return (
                <li key={step.title} className={`${completed ? 'complete' : ''} ${current ? 'current' : ''}`} aria-current={current ? 'step' : undefined}>
                  <span className="journey-timeline-number" aria-hidden="true">{completed ? <Check /> : String(index + 1).padStart(2, '0')}</span>
                  <div className="journey-timeline-content">
                    <div className="journey-step-heading"><h3>{step.title}</h3>{completed ? <span className="journey-step-state">Complete</span> : current ? <span className="journey-step-state current">{progress.closed ? 'Closed' : 'Current step'}</span> : null}</div>
                    <p>{step.description}</p>
                    <div className="journey-step-bottom"><span className="journey-role-label"><Icon aria-hidden="true" />{current && overview.licensingStatus === 'corrections_requested' ? 'Applicant · response needed' : step.actor}</span>{started && !locked && <button className="journey-step-open" disabled={busy} onClick={() => onRoleChange(targetAccount, index < 3 ? 'licensing' : index === 3 ? 'provider' : index === 4 ? 'find' : 'applications')} aria-label={`${completed ? 'Revisit' : 'Open'} ${step.title}`}>{completed ? 'Revisit' : current && overview.licensingStatus === 'corrections_requested' ? 'Make corrections' : 'Open step'}<ArrowRight aria-hidden="true" /></button>}{locked && started && <span className="journey-step-locked"><LockKeyhole aria-hidden="true" />Coming next</span>}</div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <aside className="journey-role-rail" aria-labelledby="journey-roles-title">
          <div className="journey-section-heading"><p className="journey-overline">Explore a perspective</p><h2 id="journey-roles-title">Four roles.<br />One connected record.</h2><p>{started ? 'Move between the example accounts at any time.' : 'Start the demo to step into each role.'}</p></div>
          <div className="journey-role-list">
            {ROLES.map(role => {
              const locked = role.account === 'provider-meadow' && !overview.providerReady;
              const Icon = role.icon;
              return (
                <button key={role.account} disabled={!started || locked || busy} onClick={() => onRoleChange(role.account, role.account === 'family-morgan' ? 'find' : role.account === 'provider-meadow' ? 'provider' : 'licensing')} className="journey-role-entry">
                  <span className="journey-role-icon"><Icon aria-hidden="true" /></span>
                  <span><strong>{role.name}</strong><small>{locked ? 'Opens after demo approval' : role.description}</small></span>
                  {locked ? <LockKeyhole aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
                </button>
              );
            })}
          </div>
          <p className="journey-role-explainer">Role switching is part of this fictional demonstration. No real applicant, government, provider or family accounts are connected.</p>
          {started && onReset && <div className="journey-restart"><p>{progress.closed ? 'Ready to try a different outcome?' : progress.finished ? 'Try the correction path or a different outcome.' : 'Want to try the journey from the beginning?'}</p><Button quiet disabled={busy} onClick={onReset}><RefreshCw />Reset this demo</Button></div>}
        </aside>
      </div>

      <section className="journey-evidence" aria-labelledby="journey-evidence-title">
        <span className="journey-evidence-icon"><FileCheck2 aria-hidden="true" /></span>
        <div><p className="journey-overline">From evidence to a service idea</p><h2 id="journey-evidence-title">Why this journey?</h2><p>The original research explored public reports of service friction. This connected demo develops one child care service idea from that work.</p></div>
        <div className="journey-evidence-links"><a href="https://assessment.zaidsoomro.me/complaints.html#SK-C007" target="_blank" rel="noreferrer">Explore the research<ExternalLink aria-hidden="true" /></a><a href="https://assessment.zaidsoomro.me/" target="_blank" rel="noreferrer">View original submission<ExternalLink aria-hidden="true" /></a></div>
      </section>

      <div className="journey-boundaries"><ShieldCheck aria-hidden="true" /><p><strong>An independent demonstration.</strong> This is not an official government service or a complete licensing process. Use fictional information only. Demo records are private to this browser and expire after seven days. No real licences, applications or messages are sent.</p></div>
    </div>
  );
}
