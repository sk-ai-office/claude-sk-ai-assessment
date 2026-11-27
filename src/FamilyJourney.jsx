import {ArrowRight, ArrowUpRight, Building2, FileCheck2, BadgeDollarSign, MessageSquareText} from 'lucide-react';
import {Modal} from './ui';
import {familyResearch} from './familyResearch';
import './reference.css';

const ICONS = [Building2, FileCheck2, BadgeDollarSign, MessageSquareText];
export default function FamilyJourney({onClose, onConcerns}) {
  return <Modal title="How families get care" wide onClose={onClose}><div className="reference-library"><p className="reference-lead">Find a provider → apply or join its waitlist → agree care arrangements when a place is offered.</p><p className="reference-scope">Applying in this preview demonstrates a provider application. It does not register a family with the Government of Saskatchewan or secure a space.</p><div className="family-journey-cards">{familyResearch.journey.map((item, index) => {const Icon = ICONS[index];return <section key={item.title}><Icon aria-hidden="true"/><h3>{item.title}</h3><p>{item.text}</p><div className="reference-source-links">{item.sourceIds.map(id => {const source = familyResearch.sources.find(value => value.id === id);return source && <a key={id} href={source.url} target="_blank" rel="noreferrer">{source.title}<ArrowUpRight aria-hidden="true"/></a>;})}</div></section>;})}</div><button className="button" onClick={onConcerns}>Open concerns & feedback<ArrowRight aria-hidden="true"/></button><p className="reference-reviewed">Sources reviewed {familyResearch.reviewedAt}. Program and provider requirements can change.</p></div></Modal>;
}
