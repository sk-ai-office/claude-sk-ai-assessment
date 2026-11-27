import {useId, useState} from 'react';
import {ArrowRight, CircleHelp, Compass, RotateCcw} from 'lucide-react';
import {Modal} from './ui';
import './preview.css';

const GROUPS = [
  {id: 'family', label: 'Family'},
  {id: 'provider', label: 'Provider'},
  {id: 'ministry', label: 'Ministry'}
];

function connectionLabel(overview) {
  if (!overview) return 'Connected care example';
  if (overview.responseCount > 0) return 'Provider response received';
  if (overview.applicationCount > 0) return 'Family application shared';
  if (overview.intakeReady) return 'Provider connected · intake open';
  if (overview.providerReady) return 'Provider connected · intake pending';
  if (overview.licensingStatus === 'corrections_requested') return 'Provider updates requested';
  if (overview.licensingStatus === 'reviewed') return 'Ministry decision pending';
  if (['submitted', 'resubmitted'].includes(overview.licensingStatus)) return 'Application with Ministry';
  if (overview.licensingStatus === 'declined') return 'Provider application declined';
  if (overview.licensingStatus === 'withdrawn') return 'Provider application withdrawn';
  return 'New provider application';
}

export default function PreviewControls({group = 'family', busy = false, overview, onGroupChange, onReset, tourActive, onStartTour, onExitTour, onWhy}) {
  const [about, setAbout] = useState(false);
  const headingId = useId();

  function chooseScenario(scenario) {
    if (busy) return;
    setAbout(false);
    // The app owns the confirmation and record reset.
    onReset(scenario);
  }

  return <>
    <aside className="preview-controls" aria-label="Product preview controls">
      <div className="preview-controls-inner">
        <div className="preview-identity">
          <span className="preview-label">{tourActive ? 'Guided preview' : 'Product preview · explore freely'}</span>
          <span className="preview-disclosure">Fictional records · nothing is submitted</span>
        </div>
        <div className="preview-perspectives" role="group" aria-label="Preview perspective">
          {GROUPS.map(item => <button type="button" key={item.id} disabled={busy} aria-pressed={group === item.id} onClick={() => { if (group !== item.id) onGroupChange(item.id); }}>{item.label}</button>)}
        </div>
        <div className="preview-meta">
          <button type="button" className="preview-tour-trigger" disabled={busy} onClick={onStartTour}><Compass aria-hidden="true"/>{tourActive ? 'Return to current step' : 'Guided walkthrough'}</button>
          <button type="button" className="preview-why-trigger" onClick={onWhy}>Why this design?</button>
        </div>
        <button type="button" className="preview-about-trigger" onClick={() => setAbout(true)} aria-haspopup="dialog" aria-expanded={about}><CircleHelp aria-hidden="true"/><span>About this preview</span></button>
      </div>
    </aside>

    {about && <Modal title="About this preview" onClose={() => setAbout(false)}>
      <div className="preview-about">
        <p className="preview-about-intro">Controls above switch the preview; the screens below show the service.</p>
        <p>Explore the same fictional records as a family, a provider or a Ministry reviewer. An action in one view carries into the next.</p>
        <div className="preview-mode-options"><button className="guide-action" disabled={busy} onClick={() => {setAbout(false); onStartTour();}}><Compass/>Take the guided walkthrough</button><button className="guide-action" onClick={() => {setAbout(false); onExitTour();}}>Explore freely</button><button className="inline-link" onClick={() => {setAbout(false); onWhy();}}>Read the design rationale</button></div>
        <p className="preview-shared-example">Current example: {connectionLabel(overview)}{overview?.providerReady ? overview.operational ? ' · operational dashboard unlocked' : ' · operational setup pending' : ''}.</p>
        <p className="preview-shared-example">Shared example: Meadow &amp; Pine Family Child Care. Apply to this provider in Family, then view the same application in Provider.</p>
        <section className="preview-about-connection" aria-labelledby={headingId}>
          <h3 id={headingId}>How the views connect</h3>
          <p className="preview-flow">
            <span>Provider application</span><ArrowRight aria-hidden="true"/>
            <span>Ministry review</span><ArrowRight aria-hidden="true"/>
            <span>Approved provider</span><ArrowRight aria-hidden="true"/>
            <span>Operational setup</span><ArrowRight aria-hidden="true"/>
            <span>Management dashboard</span>
          </p>
          <p>Once operational: family applications and responses, grant requests, and regular reporting. Submitted grant requests and reports return to the Ministry for review.</p>
        </section>
        <p className="preview-about-boundary">This is an independent service concept. Use fictional details only. No real application, licence or message is sent.</p>
        <section className="preview-scenarios" aria-label="Choose a preview scenario">
          <div>
            <h3>Explore connected care</h3>
            <p>Start with an approved, operational provider. Explore family applications, grants and reporting.</p>
            <button type="button" disabled={busy} onClick={() => chooseScenario('connected')}><RotateCcw aria-hidden="true"/>Restart connected care</button>
          </div>
          <div>
            <h3>Explore the approval process</h3>
            <p>Begin with a provider’s draft and follow the Ministry review.</p>
            <button type="button" disabled={busy} onClick={() => chooseScenario('application')}>Try a new provider application<ArrowRight aria-hidden="true"/></button>
          </div>
        </section>
      </div>
    </Modal>}
  </>;
}
