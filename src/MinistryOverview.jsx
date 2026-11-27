import {useState} from 'react';
import {ArrowRight, Building2, ClipboardCheck} from 'lucide-react';
import {Button, Empty} from './ui';
import {dateLabel} from './domain';

const LABELS = {submitted: 'Ready for review', resubmitted: 'Updated application', corrections_requested: 'Waiting for provider', reviewed: 'Decision required', approved: 'Approved', declined: 'Declined', withdrawn: 'Withdrawn'};
export default function MinistryOverview({record, onOpen}) {
  const [filter, setFilter] = useState('all');
  const submitted = Boolean(record?.revisions?.length);
  const needsReview = submitted && ['submitted', 'resubmitted', 'reviewed'].includes(record.status);
  const visible = submitted && (filter === 'all' || needsReview);
  return <>
    <div className="page-heading"><p className="service-eyebrow">MINISTRY WORKSPACE</p><h1>Provider applications</h1><p>Review submissions, request updates and keep providers informed.</p></div>
    <div className="ministry-summary" aria-label="Application summary">
      <div><span>Needs your attention</span><strong>{needsReview ? 1 : 0}</strong></div>
      <div><span>Waiting for provider</span><strong>{record?.status === 'corrections_requested' ? 1 : 0}</strong></div>
      <div><span>Approved</span><strong>{record?.status === 'approved' ? 1 : 0}</strong></div>
    </div>
    <div className="applications-toolbar"><div className="segmented" aria-label="Filter provider applications"><button aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>All applications</button><button aria-pressed={filter === 'review'} onClick={() => setFilter('review')}>Needs review</button></div></div>
    {visible ? <article className="ministry-case">
      <div className="ministry-case-icon"><Building2 aria-hidden="true"/></div>
      <div className="ministry-case-detail"><span className="application-status">{LABELS[record.status] || 'In progress'}</span><h2>{record.fields.facilityName}</h2><p>{record.fields.contactName} · {record.fields.city}</p><small>Family child care home · Updated {dateLabel(record.updatedAt)}</small></div>
      <Button primary={needsReview} onClick={onOpen}>{needsReview ? 'Review application' : 'Open application'}<ArrowRight aria-hidden="true"/></Button>
    </article> : <Empty title={filter === 'review' ? 'You’re up to date' : 'No applications yet'}><ClipboardCheck aria-hidden="true"/> {filter === 'review' ? 'No applications currently need your review. Choose All applications to see other statuses.' : 'Submitted provider applications will appear here. Providers keep their drafts until they submit.'}</Empty>}
  </>;
}
