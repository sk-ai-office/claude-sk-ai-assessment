import {useCallback, useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Building2, CheckCircle2, ClipboardCheck, Compass, FileCheck2, FileText, LayoutDashboard, MessageSquare, Search, Send, ShieldCheck, Users} from 'lucide-react';
import {api} from './api';
import {Button, Modal} from './ui';
import {TOUR_STEPS, QUICK_STEPS, STAGES} from './PreviewGuide';
import DesignStory from './DesignStory';
import FamilyJourney from './FamilyJourney';
import './walkthrough.css';

const FAMILY_HEADERS = {'X-Demo-Account': 'family-morgan'};
const APPS = [
  {id: 'family', label: 'Family', screen: 'find', icon: Users, idea: 'Find care. Apply. Stay informed.', detail: 'Search providers, choose what to share and follow your applications.'},
  {id: 'provider', label: 'Provider', screen: 'overview', icon: Building2, idea: 'Prepare. Operate. Keep care moving.', detail: 'Follow licensing, manage applications and find funding and reporting resources.'},
  {id: 'ministry', label: 'Ministry', screen: 'inbox', icon: ClipboardCheck, idea: 'Review. Respond. Make the next step clear.', detail: 'Review provider submissions and family concerns in the right queues.'}
];
const FLOW_ICONS = [
  [FileText, Send, CheckCircle2], [FileCheck2, MessageSquare, ClipboardCheck], [MessageSquare, FileText, Send],
  [ClipboardCheck, ShieldCheck, FileCheck2], [CheckCircle2, LayoutDashboard, Users], [Search, CheckCircle2, Send],
  [Users, FileCheck2, MessageSquare], [MessageSquare, Users, CheckCircle2], [Send, ClipboardCheck, MessageSquare],
  [ShieldCheck, ClipboardCheck, Users]
];


const appUrl = (audience, screen, embedded = false) => `/${audience}?screen=${encodeURIComponent(screen)}${embedded ? '&embedded=1' : ''}`;

export default function WalkthroughExperience() {
  const [index, setIndex] = useState(() => {
    const requested = Number(new URLSearchParams(window.location.search).get('step'));
    return Number.isInteger(requested) && requested >= 0 && requested < TOUR_STEPS.length ? requested : 0;
  }), [mode, setMode] = useState('guided');
  const [overview, setOverview] = useState(null), [sessionReady, setSessionReady] = useState(false), [booting, setBooting] = useState(true), [bootAttempt, setBootAttempt] = useState(0);
  const [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [frameRevision, setFrameRevision] = useState(0), [frameReady, setFrameReady] = useState(false), [frameLocked, setFrameLocked] = useState(false), [childBusy, setChildBusy] = useState(false);
  const [pending, setPending] = useState(false), [showStory, setShowStory] = useState(false), [showFamilyJourney, setShowFamilyJourney] = useState(false);
  const [reset, setReset] = useState(null), [resetBusy, setResetBusy] = useState(false), [resetError, setResetError] = useState('');
  const frame = useRef(null), pendingNavigation = useRef(null), resetLock = useRef(false), heading = useRef(null);
  const scene = TOUR_STEPS[index], quick = QUICK_STEPS[index], sceneRef = useRef(scene);
  sceneRef.current = scene;
  const controlsDisabled = booting || resetBusy || pending || childBusy;

  useEffect(() => {
    const controller = new AbortController();
    let live = true;
    setBooting(true); setError('');
    (async () => {
      try {
        let value;
        try { value = await api('/workspace', {headers: FAMILY_HEADERS, signal: controller.signal}); }
        catch (failure) {
          if (failure.status !== 401) throw failure;
          value = await api('/demo/start', {method: 'POST', body: {acknowledged: true, scenario: sceneRef.current.scene}, headers: FAMILY_HEADERS, signal: controller.signal});
        }
        if (live) {
          const scene = await api('/demo/reset', {method: 'POST', body: {confirm: true, scenario: sceneRef.current.scene}, headers: FAMILY_HEADERS, signal: controller.signal});
          if (live) {setOverview(scene.overview); setSessionReady(true);}
        }
      } catch (failure) {if (live) {setError(failure.message); setSessionReady(false);}}
      finally {if (live) setBooting(false);}
    })();
    return () => {live = false; controller.abort();};
  }, [bootAttempt]);

  useEffect(() => {
    if (!sessionReady) return;
    let live = true;
    api('/workspace', {headers: FAMILY_HEADERS}).then(value => {if (live) setOverview(value.overview);}).catch(() => {});
    return () => {live = false;};
  }, [index, sessionReady]);

  useEffect(() => {document.title = 'Guided walkthrough · Childcare Connect';}, []);
  useEffect(() => {heading.current?.focus({preventScroll: true});}, [index, mode]);

  const applyNavigation = useCallback(async intent => {
    if (frame.current) frame.current.inert = true;
    setNotice(''); setError(''); setFrameReady(false); setFrameLocked(true); setChildBusy(false);
    if (intent.kind === 'explore') {setMode('explore'); return;}
    resetLock.current = true; setResetBusy(true);
    try {
      const value = await api('/demo/reset', {method: 'POST', body: {confirm: true, scenario: TOUR_STEPS[intent.index].scene}, headers: FAMILY_HEADERS});
      setOverview(value.overview); setFrameRevision(current => current + 1);
      setMode('guided'); setIndex(intent.index);
      try { const url = new URL(window.location.href); url.searchParams.set('step', String(intent.index)); history.replaceState(null, '', url); } catch { /* ignore */ }
    } catch (failure) {
      setError(failure.message); setFrameLocked(false);
      if (frame.current) frame.current.inert = false;
    } finally {resetLock.current = false; setResetBusy(false);}
  }, []);

  const executeReset = useCallback(async scenario => {
    if (resetLock.current) return;
    resetLock.current = true;
    if (frame.current) frame.current.inert = true;
    setFrameLocked(true); setResetBusy(true); setResetError(''); setNotice('');
    try {
      const value = await api('/demo/reset', {method: 'POST', body: {confirm: true, scenario: scenario === 'step' ? sceneRef.current.scene : scenario}, headers: FAMILY_HEADERS});
      setOverview(value.overview); setSessionReady(true); setFrameReady(false); setFrameRevision(current => current + 1); setChildBusy(false);
      setMode('guided'); setError('');
      setNotice('This step’s example has been reloaded.');
    } catch (failure) {
      setError(failure.message); setFrameLocked(false);
      if (frame.current) frame.current.inert = false;
    } finally {resetLock.current = false; setResetBusy(false);}
  }, []);

  useEffect(() => {
    const receive = event => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow || !event.data || typeof event.data !== 'object') return;
      const data = event.data;
      if (data.type === 'childcare-preview:state' && data.audience === sceneRef.current.group) {
        setFrameReady(true);
        setChildBusy(data.busy === true);
        if (data.overview && typeof data.overview === 'object') setOverview(data.overview);
      }
      if (data.type === 'childcare-preview:navigation-ready' && pendingNavigation.current?.requestId === data.requestId && typeof data.ready === 'boolean') {
        const intent = pendingNavigation.current.intent;
        pendingNavigation.current = null; setPending(false);
        if (data.ready) {
          if (intent.kind === 'reset') executeReset(intent.scenario);
          else applyNavigation(intent);
        } else setNotice(intent.kind === 'reset' ? 'Restart cancelled. Your records are unchanged.' : 'You’re still on this step. Finish or keep editing in the live app.');
      }
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [applyNavigation, executeReset]);

  useEffect(() => {
    if (mode !== 'guided' || !frameReady) return;
    const target = sceneRef.current.highlight;
    if (!target) return;
    let cancelled = false, tries = 0, cleanup = null;
    const tick = () => {
      if (cancelled) return;
      const doc = frame.current?.contentDocument;
      const element = doc && [...doc.querySelectorAll(target.selector)].find(item => !target.text || item.textContent.includes(target.text));
      if (!element) { if (tries++ < 30) setTimeout(tick, 200); return; }
      if (!doc.getElementById('wt-spotlight-style')) {
        const style = doc.createElement('style');
        style.id = 'wt-spotlight-style';
        style.textContent = '.wt-spotlight{outline:3px solid #c9672b!important;outline-offset:6px;border-radius:10px;scroll-margin:96px;animation:wt-pulse 1.4s ease-out 2}@keyframes wt-pulse{0%{box-shadow:0 0 0 0 rgba(201,103,43,.5)}100%{box-shadow:0 0 0 20px rgba(201,103,43,0)}}@media (prefers-reduced-motion:reduce){.wt-spotlight{animation:none}}h1[tabindex="-1"]:focus{outline:none}';
        doc.head.appendChild(style);
      }
      element.classList.add('wt-spotlight');
      // Scroll only inside the app frame; scrollIntoView would also move the walkthrough page.
      const view = frame.current.contentWindow, box = element.getBoundingClientRect();
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const offset = window.innerWidth < 760 ? 12 : Math.max(16, (view.innerHeight - Math.min(box.height, view.innerHeight)) / 2);
      view.scrollBy({top: box.top - offset, behavior: reduce ? 'auto' : 'smooth'});
      const clear = () => element.classList.remove('wt-spotlight');
      doc.addEventListener('pointerdown', clear, {once: true});
      cleanup = () => {clear(); doc.removeEventListener('pointerdown', clear);};
    };
    const timer = setTimeout(tick, 300);
    return () => {cancelled = true; clearTimeout(timer); cleanup?.();};
  }, [frameReady, mode, index, frameRevision]);

  function navigate(intent) {
    if (controlsDisabled || pendingNavigation.current || resetLock.current) return;
    if (intent.kind === 'step' && (!Number.isInteger(intent.index) || !TOUR_STEPS[intent.index])) return;
    if (intent.kind === 'step' && mode === 'guided' && intent.index === index) return;
    if (mode !== 'guided' || !frame.current?.contentWindow) {
      if (intent.kind === 'reset') executeReset(intent.scenario);
      else applyNavigation(intent);
      return;
    }
    const requestId = crypto.randomUUID();
    pendingNavigation.current = {requestId, intent}; setPending(true); setNotice('');
    frame.current.contentWindow.postMessage({type: 'childcare-preview:prepare-navigation', requestId}, window.location.origin);
  }

  function restart() {
    if (!reset || controlsDisabled || resetLock.current || pendingNavigation.current) return;
    const scenario = reset; setReset(null);
    navigate({kind: 'reset', scenario});
  }

  function cancelNavigation() {
    const request = pendingNavigation.current;
    if (!request) return;
    frame.current?.contentWindow.postMessage({type: 'childcare-preview:cancel-navigation', requestId: request.requestId}, window.location.origin);
    pendingNavigation.current = null; setPending(false); setNotice('Navigation cancelled. Keep exploring this app.');
  }



  return <div className="walkthrough-shell">
    <a className="skip-link" href="#walkthrough-main">Skip to walkthrough</a>
    <header className="walkthrough-header"><button className="walkthrough-identity" onClick={() => navigate({kind: 'step', index: 0})} disabled={controlsDisabled}><span><Compass aria-hidden="true"/></span><div>Childcare Connect<small>Guided walkthrough</small></div></button><nav aria-label="Presentation controls"><button onClick={() => setShowStory(true)}><BookOpen aria-hidden="true"/>Explain the design</button><button className="walkthrough-explore-link" disabled={controlsDisabled} onClick={() => navigate(mode === 'guided' ? {kind: 'explore'} : {kind: 'step', index})}>{mode === 'guided' ? 'Explore the apps' : 'Return to walkthrough'}<ArrowUpRight aria-hidden="true"/></button></nav></header>
    <main id="walkthrough-main" className="walkthrough-main">
      <div className="walkthrough-context"><span>PART 02 · THE CONNECTED CHILDCARE EXAMPLE</span><p><a href="/">Back to the submission</a> · Each step loads its own fictional example.</p></div>
      {error && <div className="walkthrough-alert" role="alert"><p>{error}</p><button disabled={booting} onClick={() => setBootAttempt(current => current + 1)}>Try again<ArrowRight aria-hidden="true"/></button></div>}
      {mode === 'guided' ? <section className="walkthrough-stage" aria-label="Guided walkthrough and live application">
        <aside className="walkthrough-scene"><ol className="walkthrough-stages" aria-label="Provider journey">{STAGES.map(stage => {const steps = TOUR_STEPS.map((step, position) => ({step, position})).filter(item => item.step.stage === stage.id); return <li key={stage.id} className={scene.stage === stage.id ? 'current' : ''}><span>{stage.label}</span><div>{steps.map(({step, position}) => <button key={position} type="button" className={`aud-${step.group}${position === index ? ' current' : ''}`} aria-label={`Step ${position + 1}: ${step.audience} · ${step.title}`} aria-current={position === index ? 'step' : undefined} disabled={controlsDisabled} onClick={() => navigate({kind: 'step', index: position})}/>)}</div></li>;})}</ol><div className="walkthrough-scene-number"><span>{String(index + 1).padStart(2, '0')} / {String(TOUR_STEPS.length).padStart(2, '0')}</span><span className={`walkthrough-audience aud-${scene.group}`}>{scene.audience}</span></div><h1 ref={heading} tabIndex={-1}>{scene.title}</h1><p className="walkthrough-idea">{quick.summary}</p>
          <ol className="walkthrough-flow" aria-label="How this step connects">{quick.flow.map((label, position) => {const Icon = FLOW_ICONS[index][position]; return <li key={label}><span><Icon aria-hidden="true"/></span><strong>{label}</strong>{position < quick.flow.length - 1 && <ArrowRight className="walkthrough-flow-arrow" aria-hidden="true"/>}</li>;})}</ol>
          <details className="walkthrough-try" key={index}><summary>Try it in the app<ArrowRight aria-hidden="true"/></summary><p>{scene.try}</p><p className="walkthrough-why"><strong>Why it matters</strong>{scene.why}</p></details>
          <div className="walkthrough-navigation"><button disabled={controlsDisabled || index === 0} onClick={() => navigate({kind: 'step', index: index - 1})} aria-label="Previous walkthrough step"><ArrowLeft aria-hidden="true"/>Back</button><button className="walkthrough-next" disabled={controlsDisabled} onClick={() => navigate(index === TOUR_STEPS.length - 1 ? {kind: 'explore'} : {kind: 'step', index: index + 1})}>{index === TOUR_STEPS.length - 1 ? 'Explore the apps' : 'Next'}<ArrowRight aria-hidden="true"/></button></div>
          <label className="walkthrough-jump"><span>Jump to a step</span><select value={index} disabled={controlsDisabled} onChange={event => navigate({kind: 'step', index: Number(event.target.value)})}>{TOUR_STEPS.map((step, position) => <option key={position} value={position}>{position + 1}. {step.audience} · {step.title}</option>)}</select></label>
          {pending && <div className="walkthrough-navigation-note" role="status"><p>Check the live app to continue. Any unsaved changes need your choice there.</p><button onClick={cancelNavigation}>Cancel navigation</button></div>}{notice && <p className="walkthrough-navigation-note" role="status">{notice}</p>}
        </aside>
        <div className="walkthrough-browser"><div className="walkthrough-browser-bar"><div className="walkthrough-browser-dots" aria-hidden="true"><i/><i/><i/></div><span className="walkthrough-live-label"><span className={frameReady ? 'ready' : ''}/>{`Live ${scene.audience} app`}</span><a href={appUrl(scene.group, scene.tab)} target="_blank" rel="noopener noreferrer">Open app<ArrowUpRight aria-hidden="true"/></a></div><div className="walkthrough-browser-content">
          {sessionReady ? <iframe key={`${frameRevision}:${scene.group}:${scene.tab}`} ref={frame} src={appUrl(scene.group, scene.tab, true)} title={`Live ${scene.audience} app — ${scene.title}`} inert={frameLocked || resetBusy} onLoad={() => {if (!resetLock.current) {setFrameLocked(false); if (frame.current) frame.current.inert = false;}}}/> : <div className="walkthrough-frame-placeholder" role="status"><Compass aria-hidden="true"/><strong>{booting ? 'Preparing this step…' : 'The live app is waiting to reconnect.'}</strong><p>{booting ? 'Preparing your connected example.' : 'Use Try again above to reopen the example.'}</p></div>}
          {sessionReady && (frameLocked || resetBusy) && <div className="walkthrough-frame-shield" role="status"><Compass aria-hidden="true"/>{resetBusy ? 'Preparing this step’s example…' : 'Opening the app…'}</div>}
        </div><div className="walkthrough-browser-caption"><span>{childBusy ? 'The live app is saving your changes…' : frameReady ? 'This is the actual app. Click inside to use it.' : sessionReady ? 'Opening the live app…' : 'Your app appears here.'}</span><span>The highlighted part is what this step describes.</span></div></div>
      </section> : <section className="walkthrough-exploration"><div className="walkthrough-exploration-intro"><span className="walkthrough-section-label">FREE EXPLORATION</span><h1 ref={heading} tabIndex={-1}>Three apps.<br/>One connected journey.</h1><p>Open any perspective in its own window. Saved changes carry across.</p></div><div className="walkthrough-app-cards">{APPS.map(app => {const Icon = app.icon; return <a href={appUrl(app.id, app.screen)} key={app.id} target="_blank" rel="noopener noreferrer"><div className="walkthrough-app-card-top"><span><Icon aria-hidden="true"/></span><ArrowUpRight aria-hidden="true"/></div><small>{app.label.toUpperCase()} APP</small><h2>{app.idea}</h2><p>{app.detail}</p><strong>Open {app.label} app<ArrowRight aria-hidden="true"/></strong></a>;})}</div><div className="walkthrough-exploration-actions"><button className="walkthrough-next" disabled={controlsDisabled} onClick={() => navigate({kind: 'step', index})}><Compass aria-hidden="true"/>Return to the walkthrough</button><button onClick={() => setShowStory(true)}>Explain the design<ArrowRight aria-hidden="true"/></button></div></section>}
      <section className="walkthrough-bottom"><div className="walkthrough-evidence"><span>GO DEEPER, WHEN YOU WANT TO</span><a href="/provider?screen=resources" target="_blank" rel="noopener noreferrer">Official forms, funding & requirements<ArrowUpRight aria-hidden="true"/></a><button onClick={() => setShowFamilyJourney(true)}>How families get care<ArrowUpRight aria-hidden="true"/></button></div><details className="walkthrough-tools"><summary>Preview controls</summary><p>Changed something? Reload this step’s fictional example.</p><button disabled={controlsDisabled || !sessionReady || mode !== 'guided'} onClick={() => navigate({kind: 'reset', scenario: 'step'})}>Reload this example<ArrowRight aria-hidden="true"/></button></details></section>
    </main>
    <footer className="walkthrough-footer"><span>Independent service concept by Zaid Soomro</span><a href="https://assessment.zaidsoomro.me/" target="_blank" rel="noopener noreferrer">Original submission<ArrowUpRight aria-hidden="true"/></a></footer>
    {showStory && <DesignStory onClose={() => setShowStory(false)} onStart={() => {setShowStory(false); navigate({kind: 'step', index: 0});}}/>}
    {showFamilyJourney && <FamilyJourney onClose={() => setShowFamilyJourney(false)} onConcerns={() => {setShowFamilyJourney(false); navigate({kind: 'step', index: 9});}}/>}
  </div>;
}
