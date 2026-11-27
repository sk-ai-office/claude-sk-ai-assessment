import {useEffect, useRef, useState} from 'react';
import {Button, Field, Notice} from './ui';
import {dateLabel} from './domain';

const ignoreDirty = () => {};

export default function ProviderWorkspace({provider, onSave, onDirty = ignoreDirty}) {
  const [value, setValue] = useState(provider.availability);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const draftValue = useRef(provider.availability);
  const dirty = useRef(false);
  const dirtyCallback = useRef(onDirty);
  dirtyCallback.current = onDirty;

  useEffect(() => {
    if (!dirty.current) {
      if (draftValue.current !== provider.availability) setSaved(false);
      draftValue.current = provider.availability;
      setValue(provider.availability);
    } else if (draftValue.current === provider.availability) {
      dirty.current = false;
      dirtyCallback.current(false);
    }
  }, [provider.availability]);

  useEffect(() => () => dirtyCallback.current(false), []);

  function changeAvailability(next) {
    draftValue.current = next;
    dirty.current = next !== provider.availability;
    setValue(next);
    setSaved(false);
    dirtyCallback.current(dirty.current);
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const updated = await onSave(value);
      const confirmed = updated?.availability ?? value;
      draftValue.current = confirmed;
      dirty.current = false;
      setValue(confirmed);
      dirtyCallback.current(false);
      setSaved(true);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="page-heading"><h1>Your provider listing</h1><p>{provider.name}</p></div>
    <form className="provider-settings" onSubmit={save}>
      {error && <Notice error>{error}</Notice>}
      {saved && <Notice>Your availability was updated. Families can see it in search.</Notice>}
      <Field label="Application availability">
        <select value={value} disabled={busy} onChange={event => changeAvailability(event.target.value)}>
          <option value="accepting">Accepting applications</option>
          <option value="closed">Waitlist closed</option>
          <option value="unknown">Not confirmed</option>
        </select>
      </Field>
      <p className="muted">Accepting applications lets families send their details for review. It does not promise a vacant space.</p>
      <Button primary disabled={busy}>{busy ? 'Saving…' : 'Update listing'}</Button>
      {provider.availabilityUpdated && <p>Last confirmed {dateLabel(provider.availabilityUpdated)}</p>}
    </form>
    <section className="detail-section provider-explainer">
      <h2>Keep families informed</h2>
      <p>Your availability appears on your listing in family search. Close your waitlist when you are unable to take new applications, and reopen it when you are ready.</p>
      <p>Existing applications remain in your inbox so you can review details and respond to families.</p>
    </section>
  </>;
}
