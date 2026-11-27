import React, {lazy, Suspense} from 'react';
import {createRoot} from 'react-dom/client';
const App = lazy(() => import('./App'));
const WalkthroughExperience = lazy(() => import('./WalkthroughExperience'));
const SubmissionStory = lazy(() => import('./SubmissionStory'));
import './styles.css';
class AppBoundary extends React.Component{constructor(props){super(props);this.state={error:false};}static getDerivedStateFromError(){return {error:true};}render(){return this.state.error?<main className="boot"><h1>Something interrupted the dashboard</h1><p>Your saved information is still in the demo workspace.</p><button className="button" onClick={()=>location.reload()}>Reload dashboard</button></main>:this.props.children;}}
const audience = window.location.pathname.match(/^\/(family|provider|ministry)\/?$/)?.[1];
const route = window.location.pathname.replace(/\/$/, '') || '/';
createRoot(document.getElementById('root')).render(<AppBoundary><Suspense fallback={<div className="boot" role="status">Opening the submission…</div>}>{audience ? <App audience={audience}/> : route === '/discovery' ? (window.location.replace('/problem-discovery/'), null) : route === '/walkthrough' ? <WalkthroughExperience/> : <SubmissionStory/>}</Suspense></AppBoundary>);
