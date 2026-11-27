import {useMemo, useState} from 'react';
import {ArrowUpRight, Search} from 'lucide-react';
import {Empty} from './ui';
import {providerResearch} from './providerResearch';
import './reference.css';

const readable = value => Array.isArray(value) ? value.join(' · ') : value || '';
export default function ProviderResources() {
  const [section, setSection] = useState('regulations');
  const [query, setQuery] = useState('');
  const items = useMemo(() => (providerResearch[section] || []).filter(item => !query.trim() || JSON.stringify(item).toLowerCase().includes(query.trim().toLowerCase())), [section, query]);
  function sourceLinks(ids = []) {
    return <div className="reference-source-links">{ids.map(id => {const source = providerResearch.sources.find(item => item.id === id);return source && <a key={id} href={source.url} target="_blank" rel="noreferrer">{source.title}<ArrowUpRight aria-hidden="true"/></a>;})}</div>;
  }
  return <div className="reference-library"><div className="page-heading"><p className="service-eyebrow">PROVIDER REFERENCE</p><h1>Requirements, forms & funding</h1><p>Find the official requirement and the right route before you act.</p></div><p className="reference-scope">{readable(providerResearch.scope)} Home and centre requirements differ. These references are available before approval; a dashboard access gate does not determine grant eligibility.</p>
    <div className="reference-toolbar"><div className="segmented" aria-label="Provider reference topic">{[['regulations', 'Requirements'], ['forms', 'Forms & records'], ['grants', 'Grants']].map(([id, label]) => <button key={id} aria-pressed={section === id} onClick={() => {setSection(id);setQuery('');}}>{label}</button>)}</div><label className="reference-search"><Search aria-hidden="true"/><span className="sr-only">Search requirements, forms or grants</span><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search this section"/></label></div>
    {items.length ? <div className="reference-cards">{items.map((item, index) => <article className="reference-card" key={item.id || item.title || index}><span className="reference-type">{readable(item.appliesTo || item.who) || 'Check program scope'}</span><h2>{item.title}</h2><p>{item.summary || item.purpose || item.what}</p><dl>{item.basis && <><dt>Basis</dt><dd>{item.basis}</dd></>}{item.when && <><dt>When it applies</dt><dd>{readable(item.when)}</dd></>}{item.stage && <><dt>Provider stage</dt><dd>{readable(item.stage)}</dd></>}{(item.route || item.applicationRoute) && <><dt>Official route</dt><dd>{readable(item.route || item.applicationRoute)}</dd></>}</dl>{item.fields?.length > 0 && <details><summary>What the actual form or record asks for</summary><ul>{item.fields.map((field, position) => <li key={position}>{typeof field === 'string' ? field : field.label || field.name}</li>)}</ul></details>}{sourceLinks(item.sourceIds)}</article>)}</div> : <Empty title="No references match">Try another term or clear your search.</Empty>}
    <details className="reference-limit"><summary>Scope, conflicting documents and what still needs verification</summary><ul>{providerResearch.limits.map(item => <li key={item}>{item}</li>)}</ul></details><p className="reference-reviewed">Sources reviewed {providerResearch.reviewedAt}. Use the current official form and confirm the applicable route with your consultant.</p>
  </div>;
}
