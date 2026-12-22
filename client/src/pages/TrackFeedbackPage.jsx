import { useState } from 'react';
import { getTrackedFeedback } from '../services/feedbackService.js';

const CODE_PATTERN = /^CV-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
const STATUS_HELP = {
  Pending: 'Your feedback has been received and is waiting for review.',
  'Under Review': 'An administrator is reviewing your feedback.',
  Resolved: 'The review process for your feedback has been marked complete.',
};

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function TrackFeedbackPage() {
  const [referenceCode, setReferenceCode] = useState('');
  const [tracking, setTracking] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    const code = referenceCode.trim().toUpperCase();
    setError('');
    setResult(null);

    if (!CODE_PATTERN.test(code)) {
      setError('Enter your code in the format CV-8K29-XP51.');
      return;
    }

    setTracking(true);
    try {
      setResult(await getTrackedFeedback(code));
    } catch (requestError) {
      if (requestError.status === 404) {
        setError('We could not find active feedback with that code. Check the code and try again. If the feedback was archived, public tracking is unavailable.');
      } else if (requestError.status === 429) {
        setError('Too many status checks. Please wait a little while before trying again.');
      } else if (requestError.status === 400) {
        setError('That reference code is not valid. Check it and try again.');
      } else {
        setError(requestError.message || 'Status could not be checked. Please try again.');
      }
    } finally {
      setTracking(false);
    }
  }

  return (
    <div className="app-shell tracking-shell">
      <header className="site-header">
        <a className="brand" href="/" aria-label="CampusVoice home">
          <span className="brand-mark">CV</span>
          <span className="brand-name">Campus<span>Voice</span></span>
        </a>
        <div className="header-context"><span className="school-name">Medina College</span><span className="header-divider" /><span>Anonymous feedback tracking</span></div>
      </header>

      <main className="tracking-layout">
        <a className="tracking-back" href="/">← Back to student feedback</a>
        <section className="tracking-card" aria-labelledby="tracking-title">
          <span className="tracking-icon" aria-hidden="true">⌕</span>
          <p className="form-step">PRIVATE STATUS CHECK</p>
          <h1 id="tracking-title">Track your feedback</h1>
          <p className="tracking-intro">Enter the reference code you received after submitting feedback. No account is needed.</p>

          <form className="tracking-form" onSubmit={handleSubmit} noValidate>
            <label htmlFor="reference-code">Reference code</label>
            <input
              id="reference-code"
              value={referenceCode}
              onChange={(event) => { setReferenceCode(event.target.value.toUpperCase()); setError(''); setResult(null); }}
              placeholder="CV-8K29-XP51"
              autoCapitalize="characters"
              autoComplete="off"
              maxLength={12}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'tracking-error' : 'tracking-help'}
            />
            {error ? <p className="tracking-error" id="tracking-error" role="alert">{error}</p> : <p className="tracking-help" id="tracking-help">Your code is printed on your submission confirmation. Keep it private.</p>}
            <button className="button tracking-button" type="submit" disabled={tracking}>
              {tracking ? <><span className="button-spinner" aria-hidden="true" /> Checking status…</> : 'Check status'}
            </button>
          </form>

          {result && (
            <section className="tracking-result" aria-live="polite" aria-label="Feedback status">
              <div className="tracking-result-heading"><span className="tracking-check" aria-hidden="true">✓</span><div><span>REFERENCE CODE</span><strong>{result.reference_code}</strong></div></div>
              <div className="tracking-status-row"><span>Status</span><span className={`status-badge status-${result.status.toLowerCase().replaceAll(' ', '-')}`}>{result.status}</span></div>
              <p>{STATUS_HELP[result.status] || 'Your feedback status is available.'}</p>
              <div className="tracking-date"><span>Submitted</span><strong>{formatDate(result.created_at)}</strong></div>
            </section>
          )}

          <p className="tracking-privacy">This page shows status information only. Feedback message and administrator notes are never displayed here.</p>
        </section>
      </main>

      <footer className="site-footer tracking-footer"><span>CampusVoice <span aria-hidden="true">·</span> Medina College</span><span>Your voice, your privacy.</span></footer>
    </div>
  );
}

export default TrackFeedbackPage;
