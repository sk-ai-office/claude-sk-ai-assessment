import {useEffect, useRef, useState} from 'react';
import {ArrowUpRight, BookOpen, CircleHelp, LoaderCircle, Sparkles} from 'lucide-react';
import {api} from './api';
import {Button, Field, Modal, Notice} from './ui';
import './help.css';

const QUESTIONS = {
  applicant: ['What happens after I submit?', 'How do I answer a correction?', 'Do the three checks mean I’m licensed?'],
  reviewer: ['How are review and approval different?', 'How do I request a useful correction?', 'What happens after approval?'],
  provider: ['How do I start accepting applications?', 'Does accepting applications promise a space?', 'What happens when a family withdraws?'],
  family: ['What information is shared when I apply?', 'How do I share a profile update?', 'What happens if I withdraw?']
};
const ROLE_NAMES = {applicant: 'Applicant', reviewer: 'Reviewer', provider: 'Provider', family: 'Family'};
const DISCLOSURE = 'Your question, current role and step are sent to OpenAI. Form answers and family profiles are not attached. Use fictional details only.';

function officialUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && (url.hostname === 'saskatchewan.ca' || url.hostname.endsWith('.saskatchewan.ca'));
  } catch { return false; }
}

function reviewedDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return '';
  return new Intl.DateTimeFormat('en-CA', {month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/Regina'}).format(new Date(`${value}T12:00:00Z`));
}

function SourceLink({source, reference}) {
  if (!source || !officialUrl(source.url)) return null;
  return <a className="help-source-link" href={source.url} target="_blank" rel="noopener noreferrer">
    <span>{reference && <strong>[{reference}] </strong>}{source.title}</span>
    <ArrowUpRight aria-hidden="true" />
    <span className="sr-only"> (opens in a new tab)</span>
  </a>;
}

export default function HelpPanel({role, onClose}) {
  const [guide, setGuide] = useState(null);
  const [guideBusy, setGuideBusy] = useState(true);
  const [guideError, setGuideError] = useState('');
  const [reload, setReload] = useState(0);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [answer, setAnswer] = useState(null);
  const [aiUnavailable, setAiUnavailable] = useState(false);
  const requestNumber = useRef(0);
  const questionInput = useRef(null);
  const answerHeading = useRef(null);
  const fallbackHeading = useRef(null);

  useEffect(() => {
    let current = true;
    requestNumber.current++;
    setGuide(null); setGuideBusy(true); setGuideError('');
    setAnswer(null); setError(''); setInvalid(false); setBusy(false);
    api('/guidance').then(data => {
      if (current) setGuide(data);
    }).catch(() => {
      if (current) setGuideError('The source guide could not load. Try again to see the guidance and official links.');
    }).finally(() => {
      if (current) setGuideBusy(false);
    });
    return () => { current = false; requestNumber.current++; };
  }, [role, reload]);

  useEffect(() => { if (answer) answerHeading.current?.focus(); }, [answer]);
  useEffect(() => { if (aiUnavailable) fallbackHeading.current?.focus(); }, [aiUnavailable]);

  const aiAvailable = guide?.aiAvailable === true && !aiUnavailable;
  const sources = Array.isArray(guide?.sources) ? guide.sources : [];
  const snippets = (guide?.snippets || []).filter(item => !item.roles || item.roles.includes(role));
  const demo = (guide?.demo || []).filter(item => !item.roles || item.roles.includes(role));
  const date = reviewedDate(guide?.reviewedAt);

  function chooseQuestion(value) {
    setQuestion(value); setError(''); setInvalid(false);
    questionInput.current?.focus();
  }

  async function ask(event) {
    event.preventDefault();
    if (busy || !aiAvailable) return;
    const clean = question.trim();
    if (!clean || question.length > 800) {
      setError('Enter a question of up to 800 characters.'); setInvalid(true);
      questionInput.current?.focus();
      return;
    }
    const current = ++requestNumber.current;
    setBusy(true); setError(''); setInvalid(false); setAnswer(null);
    try {
      const response = await api('/assistant', {method: 'POST', body: {question: clean}});
      if (current !== requestNumber.current) return;
      if (response.generated !== true || typeof response.answer !== 'string' || !response.answer.trim()) throw new Error('No generated answer');
      const verifiedSources = (Array.isArray(response.sources) ? response.sources : []).flatMap(source => {
        const known = sources.find(item => item.url === source.url);
        return known && /^S\d+$/.test(source.id) ? [{...known, reference: source.id}] : [];
      });
      setAnswer({question: clean, text: response.answer, sources: verifiedSources});
    } catch (failure) {
      if (current !== requestNumber.current) return;
      if (failure?.status === 400) {
        setError('Check your question and try again with up to 800 characters.');
        setInvalid(true);
        questionInput.current?.focus();
      } else {
        // A credit limit, timeout or service outage switches to useful guidance.
        // Keep the question, and never present curated text as an AI answer.
        setError('');
        setAiUnavailable(true);
      }
    } finally {
      if (current === requestNumber.current) setBusy(false);
    }
  }

  return <Modal title="A little help with the next step" drawer onClose={onClose}>
    <div className="help-panel">
      <div className="help-intro"><span className="help-role"><CircleHelp aria-hidden="true" />{ROLE_NAMES[role] || 'Service'} guide</span><p>{aiAvailable ? 'Understand the process, find an official source, or ask about your next step.' : 'Find your next step and the official guidance behind it.'}</p></div>

      {guideBusy && <p className="help-loading" role="status"><LoaderCircle aria-hidden="true" />Loading your source guide…</p>}
      {guideError && <div className="help-guide-error"><Notice error>{guideError}</Notice><Button onClick={() => setReload(value => value + 1)}>Try loading again</Button></div>}

      {guide && !aiAvailable && <section className="help-guide-mode" role="status" aria-labelledby="help-guide-mode-title">
        <div className="help-section-heading"><BookOpen aria-hidden="true" /><h3 id="help-guide-mode-title" ref={fallbackHeading} tabIndex={-1}>{aiUnavailable ? 'Let’s use the guide' : 'Guidance for every step'}</h3></div>
        <p>{aiUnavailable ? 'AI help is temporarily unavailable, so your question hasn’t been answered. You can continue with the step-by-step guidance and official sources below.' : 'Follow the guidance and official sources below. You can complete each step without AI.'}</p>
        {aiUnavailable && question.trim() && <p className="help-kept-question"><strong>Your question</strong>{question.trim()}</p>}
      </section>}

      {demo.length > 0 && <section className="help-next-step" aria-labelledby="help-next-title">
        <h3 id="help-next-title">Using the service</h3>
        {demo.slice(0, 2).map(item => <div key={item.id}><h4>{item.title}</h4><p>{item.text}</p></div>)}
      </section>}

      {aiAvailable && <section className="help-ask" aria-labelledby="help-ask-title">
        <div className="help-section-heading"><Sparkles aria-hidden="true" /><h3 id="help-ask-title">Ask for an explanation</h3></div>
        <p className="help-section-intro">A short answer grounded in the source guide and the service steps.</p>
        <form onSubmit={ask} noValidate aria-busy={busy}>
          <fieldset className="help-question-fields" disabled={busy || !aiAvailable}>
            <legend className="sr-only">Ask about your next step</legend>
            <div className="help-suggestions" aria-label="Suggested questions">{(QUESTIONS[role] || QUESTIONS.applicant).map(value => <button type="button" key={value} onClick={() => chooseQuestion(value)}>{value}</button>)}</div>
            <Field label="Your question">
              <textarea ref={questionInput} id="help-question" value={question} maxLength={800} rows={3} placeholder="For example, how do I respond to a correction?" onChange={event => {setQuestion(event.target.value); setError(''); setInvalid(false);}} aria-invalid={invalid || undefined} aria-describedby={`help-question-count help-question-privacy${error ? ' help-question-error' : ''}`} />
            </Field>
            <div className="help-question-actions"><span id="help-question-count">{question.length} / 800 characters</span><Button type="submit" primary disabled={!question.trim()}>{busy ? <><LoaderCircle className="help-spinner" aria-hidden="true" />Preparing an explanation…</> : <><Sparkles aria-hidden="true" />Ask</>}</Button></div>
          </fieldset>
          <p id="help-question-privacy" className="help-disclosure">{DISCLOSURE}</p>
          {busy && <p className="sr-only" role="status">Preparing your AI explanation. This can take up to 20 seconds.</p>}
          {error && <Notice error><span id="help-question-error">{error}</span></Notice>}
        </form>
      </section>}

      {answer && <section className="help-answer" aria-labelledby="help-answer-title">
        <div className="help-section-heading"><Sparkles aria-hidden="true" /><h3 id="help-answer-title" ref={answerHeading} tabIndex={-1}>AI explanation</h3></div>
        <p className="help-answer-question">{answer.question}</p>
        <div className="help-answer-text">{answer.text}</div>
        <p className="help-answer-note">AI can make mistakes. Check the official sources for real applications; this explanation does not make a decision.</p>
        {answer.sources.length > 0 && <ul className="help-answer-sources" aria-label="Official sources for the explanation">{answer.sources.map(source => <li key={source.reference}><SourceLink source={source} reference={source.reference} /></li>)}</ul>}
      </section>}

      {guide && <section className="help-source-guide" aria-labelledby="help-source-title">
        <div className="help-section-heading"><BookOpen aria-hidden="true" /><h3 id="help-source-title">Official source guide</h3></div>
        <p className="help-section-intro">General process context from the Government of Saskatchewan.{date && <span className="help-reviewed">Reviewed {date}.</span>}</p>
        <div className="help-source-items">{snippets.map(item => <article key={item.id}><h4>{item.title}</h4><p>{item.text}</p><SourceLink source={sources.find(source => source.id === item.sourceId)} /></article>)}</div>
        {snippets.length === 0 && <div className="help-source-items">{sources.map(source => <SourceLink source={source} key={source.id} />)}</div>}
        {guide.limits?.length > 0 && <details className="help-limits"><summary>What this guidance can and cannot do</summary><ul>{guide.limits.map(limit => <li key={limit}>{limit}</li>)}</ul></details>}
      </section>}
    </div>
  </Modal>;
}
