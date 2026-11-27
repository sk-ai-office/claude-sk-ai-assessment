import {ArrowUpRight, Sparkles} from 'lucide-react';
import {Modal} from './ui';
import {designIntro, designDecisions, designSources, aiOpportunities, prototypeComparison, designReviewedAt} from './designRationale.js';
import './guide.css';

export default function DesignRationale({onClose, onStart}) {
  return <Modal title="Why this proposal?" wide onClose={onClose}>
    <div className="design-story">
      <p className="design-story-kicker">THE DESIGN ARGUMENT</p><h3>{designIntro.headline}</h3><p className="design-lead">{designIntro.problem}</p><p>{designIntro.proposal}</p>
      <p className="design-baseline">{designIntro.baseline} Sources checked {designReviewedAt}.</p>
      <div className="design-decisions">{designDecisions.map(item => <article key={item.id}><span className="design-decision-number">{String(designDecisions.indexOf(item) + 1).padStart(2, '0')}</span><h4>{item.title}</h4><dl><div><dt>Current public journey</dt><dd>{item.current}</dd></div><div><dt>Our design choice</dt><dd>{item.proposal}</dd></div><div className="design-benefit"><dt>Expected benefit</dt><dd>{item.benefit}</dd></div></dl>{item.validation && <p className="design-validation"><strong>How we would test it:</strong> {item.validation}</p>}<div className="design-evidence">{(item.sourceIds || []).map(id => {const source = designSources.find(value => value.id === id);return source && <a key={id} href={source.url} target="_blank" rel="noreferrer">{source.title}<ArrowUpRight aria-hidden="true"/></a>;})}</div></article>)}</div>
      <section className="design-ai"><h4><Sparkles aria-hidden="true"/>AI where it earns its place</h4><p>Accurate information and clear workflows come first. These are opportunities to test, not claims that AI has already improved outcomes.</p><div>{aiOpportunities.map(item => <article key={item.title}><strong>{item.title}</strong><p>{item.description}</p></article>)}</div><p className="design-ai-boundary">In this preview, Help works from source-linked guidance without API credits. Any future AI assistance must show its sources, protect personal information and leave submissions and decisions to people.</p></section>
      <section className="design-validation-plan"><h4>What would make this demonstrably better?</h4><p>{designIntro.validation}</p><p>Grants and reporting here use representative fictional records. Actual program rules, operational verification, accessibility, security and integrations would need validation before a real service launch.</p></section>
      <details className="design-prototype-comparison"><summary>How this builds on the submitted prototype</summary>{prototypeComparison.map(item => <div key={item.title}><h4>{item.title}</h4><p><strong>Original:</strong> {item.original}</p><p><strong>This proposal:</strong> {item.proposal}</p></div>)}</details>
      <div className="design-story-actions"><button className="guide-action" onClick={onStart}>See the choices in the walkthrough<ArrowUpRight aria-hidden="true"/></button><button className="inline-link" onClick={onClose}>Return to the app</button></div>
    </div>
  </Modal>;
}
