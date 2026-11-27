import {useCallback, useEffect, useRef, useState} from 'react';
import {UserRound, CheckCircle2, Sprout, CircleHelp, LockKeyhole} from 'lucide-react';
import {api, setApiAccount} from './api';
import {Button, Modal, Notice} from './ui';
import FindCare from './FindCare';
import FamilyProfile from './FamilyProfile';
import Applications from './Applications';
import ApplicationReview from './ApplicationReview';
import ProviderWorkspace from './ProviderWorkspace';
import LicensingWorkspace from './LicensingWorkspace';
import MinistryOverview from './MinistryOverview';
import HelpPanel from './HelpPanel';
import ProviderOperations from './ProviderOperations';
import MinistryOperations from './MinistryOperations';
import FamilyConcerns from './FamilyConcerns';
import MinistryConcerns from './MinistryConcerns';
import MinistryInbox from './MinistryInbox';
import FamilyJourney from './FamilyJourney';
import ProviderResources from './ProviderResources';
import './shell.css';

const roleLabel = {family: 'Family', provider: 'Provider', applicant: 'Provider', reviewer: 'Ministry'};
const initialTab = role => role === 'applicant' ? 'licensing' : role === 'reviewer' ? 'inbox' : role === 'provider' ? 'overview' : 'find';

const APP_SCREENS = {family: ['find', 'applications', 'profile', 'concerns'], provider: ['overview', 'applications', 'grants', 'reporting', 'provider', 'licensing', 'resources'], ministry: ['inbox', 'reviews', 'operations', 'concerns', 'licensing']};
function entryFor(audience, requested, workspace) {
  const screen = APP_SCREENS[audience].includes(requested) ? requested : audience === 'family' ? 'find' : audience === 'ministry' ? 'inbox' : 'overview';
  if (audience === 'family') return {accountId: 'family-morgan', tab: screen};
  if (audience === 'ministry') return {accountId: 'reviewer-jordan', tab: screen === 'licensing' && !workspace.overview.revisionCount ? 'reviews' : screen};
  if (screen === 'licensing' || !workspace.overview.providerReady) return {accountId: 'applicant-meadow', tab: screen === 'resources' ? 'resources' : 'licensing'};
  return {accountId: 'provider-meadow', tab: !workspace.overview.operational && !['overview', 'resources'].includes(screen) ? 'overview' : screen};
}

export default function App({audience = 'family'}) {
  const embedded = new URLSearchParams(window.location.search).get('embedded') === '1' && window.parent !== window;
  const [workspace, setWorkspace] = useState(null);
  const [tab, setTab] = useState('find');
  const [booting, setBooting] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [help, setHelp] = useState(false);
  const [applying, setApplying] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [pendingNav, setPendingNav] = useState(null);
  const [viewRevision, setViewRevision] = useState(0);
  const [showFamilyJourney, setShowFamilyJourney] = useState(false);
  const activeAccount = useRef(null);
  const busyRef = useRef(false);
  const dirtyRef = useRef(false);
  const applyingRef = useRef(null);
  applyingRef.current = applying;
  const generation = useRef(0);
  const refreshNumber = useRef(0);
  const mainContent = useRef(null);
  const user = workspace?.user;
  const isProvider = user?.role === 'provider';
  const isFamily = user?.role === 'family';
  const group = !user ? audience : user?.role === 'reviewer' ? 'ministry' : ['provider', 'applicant'].includes(user?.role) ? 'provider' : 'family';
  const markDirty = useCallback(value => {
    dirtyRef.current = value;
    setDirty(value);
  }, []);
  const acceptWorkspace = useCallback(value => {
    generation.current += 1;
    activeAccount.current = value.user.id;
    setApiAccount(value.user.id);
    setWorkspace(value);
  }, []);
  const refresh = useCallback(async () => {
    const expected = activeAccount.current;
    if (!expected || busyRef.current || dirtyRef.current) return false;
    const expectedGeneration = generation.current;
    const requestNumber = ++refreshNumber.current;
    const current = () => activeAccount.current === expected && generation.current === expectedGeneration
      && refreshNumber.current === requestNumber && !busyRef.current && !dirtyRef.current;
    try {
      const value = await api('/workspace', {headers: {'X-Demo-Account': expected}});
      if (!current()) return false;
      setWorkspace(value);
      return true;
    } catch (err) {
      if (!current()) return false;
      throw err;
    }
  }, []);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const initial = await api('/demo/start', {method: 'POST', body: {acknowledged: true, scenario: 'connected'}, headers: {'X-Demo-Account': 'family-morgan'}});
        const destination = entryFor(audience, new URLSearchParams(window.location.search).get('screen'), initial);
        const value = destination.accountId === 'family-morgan' ? initial : await api('/demo/session', {method: 'POST', body: {accountId: destination.accountId}, headers: {'X-Demo-Account': 'family-morgan'}});
        if (live) { acceptWorkspace(value); setTab(destination.tab); }
      } catch (err) { if (live) setError(err.message); }
      finally { if (live) setBooting(false); }
    })();
    return () => { live = false; };
  }, [acceptWorkspace, audience]);
  useEffect(() => {
    if (!workspace || dirty || busy) return;
    const update = () => {
      if (!document.hidden) refresh().catch(err => {
        if (err.status === 401 || err.status === 403) {
          generation.current += 1;
          activeAccount.current = null; setWorkspace(null); setTab('find');
          setApplying(null); setPendingNav(null);
          setError('Your example session ended or was reset in another tab. Reopen this workspace to continue.');
        }
      });
    };
    update();
    const timer = setInterval(update, 30000);
    document.addEventListener('visibilitychange', update);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', update); };
  }, [Boolean(workspace), dirty, busy, refresh]);
  useEffect(() => { if (toast) { const timer = setTimeout(() => setToast(''), 6000); return () => clearTimeout(timer); } }, [toast]);
  useEffect(() => {
    const stop = event => { if (dirtyRef.current || applyingRef.current) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', stop);
    return () => window.removeEventListener('beforeunload', stop);
  }, []);
  useEffect(() => {
    if (!workspace || booting) return;
    const url = new URL(window.location.href);
    url.searchParams.set('screen', tab);
    window.history.replaceState(null, '', url);
  }, [tab, workspace, booting]);
  useEffect(() => { document.title = `${roleLabel[user?.role] || ({family: 'Family', provider: 'Provider', ministry: 'Ministry'}[audience])} · Childcare Connect`; }, [tab, user?.role]);
  useEffect(() => {
    if (!booting && workspace) {
      const heading = mainContent.current?.querySelector('h1');
      if (heading) { heading.tabIndex = -1; heading.focus({preventScroll: true}); }
    }
  }, [tab, booting, Boolean(workspace)]);

  function answerWalkthrough(requestId, ready) {
    if (embedded) window.parent.postMessage({type: 'childcare-preview:navigation-ready', requestId, ready}, window.location.origin);
  }
  function cancelPendingNavigation() {
    if (pendingNav?.walkthroughRequestId) answerWalkthrough(pendingNav.walkthroughRequestId, false);
    setPendingNav(null);
  }
  useEffect(() => {
    if (!embedded) return;
    const receive = event => {
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      const data = event.data;
      if (data?.type === 'childcare-preview:cancel-navigation') {
        setPendingNav(current => current?.walkthroughRequestId === data.requestId ? null : current);
        return;
      }
      if (data?.type !== 'childcare-preview:prepare-navigation' || typeof data.requestId !== 'string' || data.requestId.length > 100) return;
      if (busyRef.current || !activeAccount.current) { answerWalkthrough(data.requestId, false); return; }
      if (dirtyRef.current || applyingRef.current) setPendingNav({walkthroughRequestId: data.requestId});
      else answerWalkthrough(data.requestId, true);
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [embedded]);
  useEffect(() => {
    if (embedded && workspace && !booting) window.parent.postMessage({type: 'childcare-preview:state', audience, tab, overview: workspace.overview, busy}, window.location.origin);
  }, [embedded, audience, tab, workspace, booting, busy]);

  function navigate(next) {
    if (busyRef.current || next === tab) return;
    if (group === 'provider' && workspace?.overview.providerReady) {
      if (next === 'licensing' && user.role === 'provider') return switchAccount('applicant-meadow', false, next);
      if (next !== 'licensing' && user.role === 'applicant') return switchAccount('provider-meadow', false, next);
    }
    if (dirtyRef.current) { setPendingNav({tab: next}); return; }
    setTab(next); setError(''); window.scrollTo({top: 0, behavior: 'instant'});
  }
  function beginWork() {
    if (busyRef.current) return false;
    busyRef.current = true;
    generation.current += 1;
    setBusy(true); setError('');
    return true;
  }
  function finishWork() {
    busyRef.current = false;
    setBusy(false);
  }
  async function mutate(path, options, onSuccess) {
    const expected = activeAccount.current;
    if (!expected) throw new Error('Start a demo before making changes.');
    if (!beginWork()) throw new Error('Please wait for the current update to finish.');
    const expectedGeneration = generation.current;
    const current = () => activeAccount.current === expected && generation.current === expectedGeneration;
    let data;
    try {
      data = await api(path, {...options, headers: {...options.headers, 'X-Demo-Account': expected}});
      if (current()) {
        const updateWorkspace = update => setWorkspace(old => old?.user.id === expected ? update(old) : old);
        onSuccess?.(data, updateWorkspace);
      }
    } finally {
      finishWork();
    }
    if (current()) refresh().catch(() => {});
    return data;
  }
  function start() { window.location.reload(); }
  async function switchAccount(accountId, force = false, nextTab) {
    if (busyRef.current) return;
    if (accountId === activeAccount.current) {
      navigate(nextTab || initialTab(user.role));
      return;
    }
    if (dirtyRef.current && !force) { setPendingNav({accountId, nextTab}); return; }
    if (!beginWork()) return;
    const expected = activeAccount.current;
    try {
      const value = await api('/demo/session', {method: 'POST', body: {accountId}, headers: {'X-Demo-Account': expected}});
      acceptWorkspace(value); setTab(nextTab || initialTab(value.user.role)); setApplying(null); setHelp(false); setToast(''); markDirty(false);
      window.scrollTo({top: 0, behavior: 'instant'});
      return value;
    } catch (err) { setError(err.message); return null; } finally { finishWork(); }
  }
  async function saveProvider(id, on) {
    try { await mutate('/saved', {method: 'PUT', body: {providerId: id, saved: on}}, (saved, update) => update(old => ({...old, saved}))); }
    catch (err) { setError(err.message); }
  }
  function changeConcern(input) {
    return mutate('/concerns', {method: 'POST', body: input}, (record, update) => {
      update(old => ({...old, concerns: old.concerns.some(item => item.id === record.id) ? old.concerns.map(item => item.id === record.id ? record : item) : [record, ...old.concerns]}));
      markDirty(false);
    });
  }
  const currentProvider = isProvider ? workspace.providers.find(p => p.id === user.providerId) : null;
  const providerReady = workspace?.overview.providerReady;
  const operational = workspace?.overview.operational;
  const tabs = !user ? [] : isFamily
    ? [['find', 'Find care'], ['applications', 'My applications'], ['profile', 'Family profile'], ['concerns', 'Concerns & feedback']]
    : group === 'provider'
      ? !providerReady ? [['licensing', 'Licence application'], ['resources', 'Requirements & forms']]
        : !operational ? [['overview', 'Operational setup'], ['licensing', 'Licence application'], ['resources', 'Requirements & forms']]
          : [['overview', 'Overview'], ['applications', 'Family applications'], ['grants', 'Grants'], ['reporting', 'Reporting'], ['provider', 'Listing'], ['licensing', 'Licence'], ['resources', 'Requirements & forms']]
      : [['inbox', 'Overview'], ['reviews', 'Provider applications'], ['operations', 'Grants & reporting'], ['concerns', 'Family concerns']];
  const homeTab = audience === 'family' ? 'find' : audience === 'ministry' ? 'inbox' : providerReady ? 'overview' : 'licensing';
  const accountName = isFamily ? 'Morgan family' : group === 'provider' ? 'Alex Patel' : 'Jordan Lee';

  return <>
    <a href="#main" className="skip-link">Skip to main content</a>
    {!embedded && <div className="service-preview-notice">Independent service preview · Fictional records · No real submissions</div>}
    <div className="product-shell" aria-label={`${roleLabel[user?.role] || 'Family'} service experience`}>
      <header className="topbar journey-topbar">
        <button className="brand journey-brand" disabled={busy} onClick={() => navigate(homeTab)}><Sprout aria-hidden="true"/><span>Childcare Connect<small>SASKATCHEWAN</small></span></button>
        {workspace && <nav aria-label="Service navigation">{tabs.map(([key, label, unavailable]) => <button key={key} disabled={busy || unavailable} title={unavailable ? 'Available after licence approval' : undefined} className={tab === key || (key === 'reviews' && tab === 'licensing') ? 'active' : ''} aria-current={tab === key || (key === 'reviews' && tab === 'licensing') ? 'page' : undefined} onClick={() => navigate(key)}>{label}</button>)}</nav>}
        <div className="shell-tools">
          <Button quiet className="help-trigger" disabled={busy || booting || !workspace} onClick={() => setHelp(true)} aria-label="Open guidance"><CircleHelp/><span>Help</span></Button>
          {workspace && <span className="service-account"><UserRound aria-hidden="true"/><span>{accountName}<small>{roleLabel[user.role]}</small></span></span>}
        </div>
      </header>
      <main id="main" ref={mainContent} className="main-shell" aria-busy={busy}>
        {error && <Notice error>{error} <button className="inline-link" onClick={() => setError('')}>Dismiss</button></Notice>}
        {booting ? <div className="boot" role="status"><Sprout/><strong>Opening the {audience} workspace…</strong></div> : !workspace ? <div className="boot"><h1>Open your workspace</h1><p>Reconnect to the {audience} experience to continue.</p><Button primary onClick={start} disabled={busy}>Reopen workspace</Button></div> : <>
          {user.role === 'reviewer' && tab === 'inbox' && <MinistryInbox licensing={workspace.licensing} operations={workspace.operations} concerns={workspace.concerns} onNavigate={navigate}/>}
          {user.role === 'reviewer' && tab === 'reviews' && <MinistryOverview record={workspace.licensing} onOpen={() => navigate('licensing')}/>}
          {user.role === 'reviewer' && tab === 'operations' && <MinistryOperations key={viewRevision} operations={workspace.operations} onDirty={markDirty} onChange={input => mutate('/operations', {method: 'POST', body: input}, (operations, update) => { update(old => ({...old, operations})); markDirty(false); })}/>}
          {user.role === 'reviewer' && tab === 'concerns' && <MinistryConcerns key={viewRevision} concerns={workspace.concerns} onDirty={markDirty} onUpdate={changeConcern}/>}
          {isFamily && tab === 'concerns' && <FamilyConcerns key={viewRevision} concerns={workspace.concerns} providers={workspace.providers.filter(provider => !provider.demo || provider.id === 'demo-meadow')} profile={workspace.profile} onDirty={markDirty} onCreate={changeConcern} onUpdate={changeConcern}/>}
          {isFamily && tab === 'find' && <Button quiet className="family-route-link" onClick={() => setShowFamilyJourney(true)}><CircleHelp/>How families get care</Button>}
          {group === 'provider' && tab === 'resources' && <ProviderResources/>}
          {isProvider && ['overview', 'grants', 'reporting'].includes(tab) && <ProviderOperations key={`${tab}:${viewRevision}`} section={tab} operations={workspace.operations} provider={currentProvider} applications={workspace.applications} onNavigate={navigate} onDirty={markDirty} onChange={input => mutate('/operations', {method: 'POST', body: input}, (operations, update) => { update(old => ({...old, operations, overview: {...old.overview, operational: operations.operational}})); markDirty(false); })}/>}
          {tab === 'licensing' && workspace.licensing && <>
            {user.role === 'reviewer' && <Button quiet className="back-to-cases" onClick={() => navigate('reviews')}>← All applications</Button>}
            {group === 'provider' && <section className="provider-lifecycle-note" aria-label="Provider lifecycle"><h2>{operational ? 'Your operations dashboard is available' : 'Your workspace grows with your service'}</h2><p>Once your application is approved and operational setup is complete, your dashboard brings together family applications, grants, regular reporting and your provider listing.</p><ol><li className={providerReady ? 'complete' : ''}>{providerReady ? <CheckCircle2/> : <LockKeyhole/>}Ministry approval</li><li className={operational ? 'complete' : ''}>{operational ? <CheckCircle2/> : <LockKeyhole/>}Operational setup</li><li className={operational ? 'complete' : ''}>{operational ? <CheckCircle2/> : <LockKeyhole/>}Management dashboard</li></ol>{providerReady && <Button quiet onClick={() => navigate('overview')}>{operational ? 'Open operations dashboard' : 'Complete operational setup'} →</Button>}</section>}
            <LicensingWorkspace key={`${user.id}:${viewRevision}`} user={user} caseRecord={workspace.licensing} onDirty={markDirty} onChange={input => mutate('/licensing', {method: 'POST', body: input}, (licensing, update) => {
              update(old => ({...old, licensing})); markDirty(false);
            })}/>
          </>}
          {isFamily && tab === 'find' && <FindCare providers={workspace.providers.filter(provider => !provider.demo || provider.id === 'demo-meadow')} profile={workspace.profile} saved={workspace.saved} applications={workspace.applications} onSave={saveProvider} onEditProfile={() => navigate('profile')} onApply={(provider, childId) => { if (!busyRef.current) setApplying({provider, childId}); }} onApplications={() => navigate('applications')}/>}
          {tab === 'applications' && (isFamily || isProvider && operational) && <Applications key={`${user.id}:${viewRevision}`} onDirty={markDirty} applications={workspace.applications} profile={workspace.profile} isProvider={isProvider} providerName={currentProvider?.name} onFind={() => navigate('find')} onRefresh={async () => { try { if (await refresh()) setToast('Applications are up to date.'); } catch (err) { setError(err.message); } }} onUpdate={(id, body) => mutate('/applications/' + id, {method: 'PATCH', body}, (application, update) => {
            update(old => ({...old, applications: old.applications.map(item => item.id === id ? application : item)}));
          })} onShare={(id, body) => mutate('/applications/' + id + '/share', {method: 'POST', body}, (application, update) => {
            update(old => ({...old, applications: old.applications.map(item => item.id === id ? application : item)})); setToast('Updated profile shared with this provider.');
          })}/>}
          {isFamily && tab === 'profile' && <FamilyProfile key={`${user.id}:${viewRevision}`} profile={workspace.profile} onDirty={markDirty} onApplications={() => navigate('applications')} onSave={(draft, version) => mutate('/profile', {method: 'PUT', body: {profile: draft, version}}, (profile, update) => {
            update(old => ({...old, profile})); markDirty(false);
          })}/>}
          {isProvider && operational && tab === 'provider' && currentProvider && <ProviderWorkspace key={`${currentProvider.id}:${viewRevision}`} provider={currentProvider} onDirty={markDirty} onSave={availability => mutate('/provider/availability', {method: 'PUT', body: {availability}}, (provider, update) => {
            update(old => ({...old, providers: old.providers.map(item => item.id === provider.id ? provider : item)}));
          })}/>}
        </>}
        {busy && <div className="busy-status" role="status">Saving changes…</div>}
      </main>
      <footer className="service-footer"><span>Childcare Connect · Saskatchewan</span>{!embedded && <a href="/walkthrough">Return to the walkthrough</a>}<span>Independent service concept · Fictional preview</span></footer>
    </div>
    {applying && workspace && <ApplicationReview provider={applying.provider} profile={workspace.profile} initialChildId={applying.childId} onClose={() => { if (!busyRef.current) setApplying(null); }} onSubmit={body => mutate('/applications', {method: 'POST', body}, (application, update) => {
      update(old => ({...old, applications: [application, ...old.applications]})); setApplying(null); setTab('applications'); window.scrollTo(0, 0);
      setToast('Application sent. You can follow its progress in My applications.');
    })}/>}
    {pendingNav && <Modal title="Keep your unsaved changes?" onClose={cancelPendingNavigation} footer={<><Button primary onClick={cancelPendingNavigation}>Keep editing</Button><Button onClick={() => {
      if (busyRef.current) return;
      const destination = pendingNav; markDirty(false); applyingRef.current = null; setApplying(null); setPendingNav(null); setViewRevision(value => value + 1);
      if (destination.walkthroughRequestId) answerWalkthrough(destination.walkthroughRequestId, true);
      else if (destination.accountId) switchAccount(destination.accountId, true, destination.nextTab); else setTab(destination.tab);
    }}>Discard changes</Button></>}><p>Your edits have not been saved. Stay on this page to save them, or discard them before leaving.</p></Modal>}
    {help && <HelpPanel role={user?.role || 'family'} onClose={() => setHelp(false)}/>}
    {showFamilyJourney && <FamilyJourney onClose={() => setShowFamilyJourney(false)} onConcerns={() => { setShowFamilyJourney(false); navigate('concerns'); }}/>}
    {toast && <div className="toast" role="status"><CheckCircle2/>{toast}</div>}
  </>;
}
