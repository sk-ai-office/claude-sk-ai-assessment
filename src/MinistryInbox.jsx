import {ArrowRight, ClipboardCheck, FileText, Landmark, MessagesSquare} from 'lucide-react';
import {Button} from './ui';

export default function MinistryInbox({licensing, operations, concerns = [], onNavigate}) {
  const licenceWaiting = ['submitted', 'resubmitted', 'reviewed'].includes(licensing?.status) ? 1 : 0;
  const grants = (operations?.grants || []).filter(record => record.status === 'submitted').length;
  const reports = (operations?.reports || []).filter(record => record.status === 'submitted').length;
  const concernWaiting = concerns.filter(record => ['received', 'in_review'].includes(record.status)).length;
  const waiting = (licensing?.status === 'corrections_requested' ? 1 : 0) + [...(operations?.grants || []), ...(operations?.reports || [])].filter(record => record.status === 'changes_requested').length + concerns.filter(record => record.status === 'needs_info').length;
  const queues = [
    {name: 'Provider applications', from: 'Provider applicants', count: licenceWaiting, tab: 'reviews', icon: ClipboardCheck, description: 'Review applications, request corrections and record decisions.'},
    {name: 'Grant requests', from: 'Operating providers', count: grants, tab: 'operations', icon: Landmark, description: 'Review submitted funding requests and respond to providers.'},
    {name: 'Operating submissions', from: 'Operating providers', count: reports, tab: 'operations', icon: FileText, description: 'Receive submitted information and request clarification.'},
    {name: 'Family concerns', from: 'Families', count: concernWaiting, tab: 'concerns', icon: MessagesSquare, description: 'Triage concerns, ask for details and record a response.'}
  ];
  const nextQueue = queues.find(queue => queue.count > 0);
  return <div className="ministry-inbox"><div className="page-heading"><p className="service-eyebrow">MINISTRY WORKSPACE</p><h1>Incoming work</h1><p>Provider and family submissions, with a clear next action.</p></div><div className="ministry-summary"><div><span>Ready for your team</span><strong>{licenceWaiting + grants + reports + concernWaiting}</strong></div><div><span>Waiting for a response</span><strong>{waiting}</strong></div><div><span>Queues needing review</span><strong>{queues.filter(queue => queue.count > 0).length}</strong></div></div>{nextQueue && <section className="next-action-card"><div><small>READY FOR REVIEW</small><h2>{nextQueue.name}</h2><p>{nextQueue.count} submitted {nextQueue.count === 1 ? 'item is' : 'items are'} waiting in this queue.</p></div><Button primary onClick={() => onNavigate(nextQueue.tab)}>Review {nextQueue.name.toLowerCase()}<ArrowRight aria-hidden="true"/></Button></section>}<div className="ministry-intake-grid">{queues.map(item => <section key={item.name}><item.icon aria-hidden="true"/><div><small>{item.from}</small><h2>{item.name}</h2><p>{item.description}</p></div><strong className="ministry-queue-count">{item.count}<small>need review</small></strong><Button aria-label={`Open ${item.name.toLowerCase()} queue`} onClick={() => onNavigate(item.tab)}>Open queue<ArrowRight aria-hidden="true"/></Button></section>)}</div><p className="footer-note">Only submitted information reaches these queues. Private provider drafts and unshared family profiles are not included.</p></div>;
}
