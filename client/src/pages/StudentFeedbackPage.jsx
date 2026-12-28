import { useState } from 'react';
import { submitFeedback } from '../services/feedbackService.js';

// These labels mirror the categories seeded in supabase/schema.sql.
const categories = [
  'Academic Concerns',
  'Facilities and Equipment',
  'Student Services',
  'School Environment',
  'Other',
];

const initialForm = {
  type: '',
  category: '',
  message: '',
};

function validateForm(form) {
  const errors = {};
  const trimmedMessage = form.message.trim();

  if (!['complaint', 'suggestion'].includes(form.type)) {
    errors.type = 'Choose whether this is a complaint or a suggestion.';
  }

  if (!categories.includes(form.category)) {
    errors.category = 'Choose a category for your feedback.';
  }

  if (trimmedMessage.length < 10) {
    errors.message = 'Please write at least 10 characters so the school can understand your feedback.';
  } else if (trimmedMessage.length > 5000) {
    errors.message = 'Your message must be 5,000 characters or fewer.';
  }

  return errors;
}

function MessageMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" fill="none">
      <path
        d="M7 7.5h18a2.5 2.5 0 0 1 2.5 2.5v11a2.5 2.5 0 0 1-2.5 2.5h-9l-6.5 4v-4H7A2.5 2.5 0 0 1 4.5 21V10A2.5 2.5 0 0 1 7 7.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M10 14h12M10 18h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function StudentFeedbackPage() {
  const [form, setForm] = useState(initialForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submissionState, setSubmissionState] = useState('idle');
  const [requestError, setRequestError] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [referenceCode, setReferenceCode] = useState('');
  const [codeCopied, setCodeCopied] = useState(false);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((currentForm) => ({ ...currentForm, [name]: value }));
    setFieldErrors((currentErrors) => ({ ...currentErrors, [name]: '' }));
    setRequestError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = validateForm(form);
    setFieldErrors(errors);
    setRequestError('');

    if (Object.keys(errors).length > 0) {
      setSubmissionState('idle');
      return;
    }

    setSubmissionState('submitting');

    try {
      const result = await submitFeedback({
        type: form.type,
        category: form.category,
        message: form.message.trim(),
      });
      setConfirmation(result?.message || 'Your feedback has been received. Thank you for speaking up.');
      setReferenceCode(result?.feedback?.reference_code || '');
      setCodeCopied(false);
      setForm(initialForm);
      setSubmissionState('success');
    } catch (error) {
      setRequestError(error.message);
      setSubmissionState('error');
    }
  }

  function startAnotherSubmission() {
    setForm(initialForm);
    setFieldErrors({});
    setRequestError('');
    setConfirmation('');
    setReferenceCode('');
    setCodeCopied(false);
    setSubmissionState('idle');
  }

  async function copyReferenceCode() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(referenceCode);
      } else {
        const temporaryInput = document.createElement('textarea');
        temporaryInput.value = referenceCode;
        temporaryInput.setAttribute('readonly', '');
        temporaryInput.style.position = 'fixed';
        temporaryInput.style.opacity = '0';
        document.body.appendChild(temporaryInput);
        temporaryInput.select();
        const copied = document.execCommand('copy');
        document.body.removeChild(temporaryInput);
        if (!copied) throw new Error('Clipboard copy is unavailable.');
      }
      setCodeCopied(true);
    } catch {
      setCodeCopied(false);
      window.alert('Could not copy automatically. Please select and copy the reference code.');
    }
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#main-content" aria-label="CampusVoice home">
          <span className="brand-mark"><MessageMark /></span>
          <span className="brand-name">Campus<span>Voice</span></span>
        </a>
        <div className="header-context">
          <span className="school-name">Medina College</span>
          <span className="header-divider" aria-hidden="true" />
          <span className="sdg-label"><span className="sdg-dot" /> SDG 4 · Quality Education</span>
        </div>
      </header>

      <main className="page-layout" id="main-content">
        <section className="welcome-panel" aria-labelledby="welcome-title">
          <div className="welcome-content">
            <p className="eyebrow"><span className="eyebrow-line" /> STUDENT FEEDBACK</p>
            <h1 id="welcome-title">Your voice can make campus <span>better.</span></h1>
            <p className="welcome-copy">
              Share a concern or an idea with Medina College. Every thoughtful message helps us understand what students need.
            </p>

            <div className="privacy-card">
              <span className="privacy-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none">
                  <path d="M12 3 19 6v5c0 4.6-3 8-7 10-4-2-7-5.4-7-10V6l7-3Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                  <path d="m9 12 2 2 4-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <div>
                <h2>Share without signing in</h2>
                <p>No account is needed. Please leave out names, student numbers, contact details, and other identifying information.</p>
              </div>
            </div>
          </div>

          <div className="welcome-footer">
            <span className="footer-orb" aria-hidden="true">CV</span>
            <p>One conversation at a time, we can build a more supportive learning community.</p>
          </div>
          <span className="panel-decoration panel-decoration-one" aria-hidden="true" />
          <span className="panel-decoration panel-decoration-two" aria-hidden="true" />
        </section>

        <section className="form-card" aria-labelledby="form-title">
          {submissionState === 'success' ? (
            <div className="success-state" role="status" aria-live="polite">
              <span className="success-icon" aria-hidden="true">
                <svg viewBox="0 0 28 28" fill="none">
                  <path d="m7 14.5 4.5 4.5L21 9.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <p className="success-kicker">MESSAGE RECEIVED</p>
              <h2 id="form-title">Thank you for speaking up.</h2>
              <p className="success-copy">{confirmation}</p>
              <p className="success-detail">Your feedback has been submitted for review. New submissions begin as Pending.</p>
              {referenceCode && (
                <div className="submission-reference">
                  <span>Your reference code</span>
                  <div className="submission-reference-code-row">
                    <strong>{referenceCode}</strong>
                    <button className="copy-reference-button" type="button" onClick={copyReferenceCode}>
                      {codeCopied ? 'Copied' : 'Copy code'}
                    </button>
                  </div>
                  <p>Save this code somewhere private. You will need it to check your feedback status later.</p>
                  <a href="/track">Track my feedback →</a>
                </div>
              )}
              <button className="button button-primary success-button" type="button" onClick={startAnotherSubmission}>
                Send another response
                <span aria-hidden="true">→</span>
              </button>
            </div>
          ) : (
            <>
              <div className="form-heading">
                <div>
                  <p className="form-step">YOUR FEEDBACK</p>
                  <h2 id="form-title">What would you like us to know?</h2>
                  <p className="form-intro">Fields marked with <span aria-hidden="true">*</span> are required.</p>
                </div>
                <span className="form-heading-icon" aria-hidden="true"><MessageMark /></span>
              </div>

              <form onSubmit={handleSubmit} noValidate>
                <fieldset className="form-group" aria-describedby={fieldErrors.type ? 'type-error' : undefined}>
                  <legend className="field-label">I want to share a <span className="required-mark">*</span></legend>
                  <div className="type-options">
                    <label className={`type-option ${form.type === 'complaint' ? 'is-selected' : ''}`}>
                      <input
                        type="radio"
                        name="type"
                        value="complaint"
                        checked={form.type === 'complaint'}
                        onChange={updateField}
                        aria-invalid={Boolean(fieldErrors.type)}
                      />
                      <span className="radio-indicator" aria-hidden="true" />
                      <span className="type-option-copy">
                        <strong>A concern</strong>
                        <span>Something that needs attention</span>
                      </span>
                    </label>
                    <label className={`type-option ${form.type === 'suggestion' ? 'is-selected' : ''}`}>
                      <input
                        type="radio"
                        name="type"
                        value="suggestion"
                        checked={form.type === 'suggestion'}
                        onChange={updateField}
                        aria-invalid={Boolean(fieldErrors.type)}
                      />
                      <span className="radio-indicator" aria-hidden="true" />
                      <span className="type-option-copy">
                        <strong>An idea</strong>
                        <span>A suggestion to make things better</span>
                      </span>
                    </label>
                  </div>
                  {fieldErrors.type && <p className="field-error" id="type-error">{fieldErrors.type}</p>}
                </fieldset>

                <div className="form-group">
                  <label className="field-label" htmlFor="category">Category <span className="required-mark">*</span></label>
                  <div className="select-wrap">
                    <select
                      id="category"
                      name="category"
                      value={form.category}
                      onChange={updateField}
                      aria-invalid={Boolean(fieldErrors.category)}
                      aria-describedby={fieldErrors.category ? 'category-error' : 'category-help'}
                      required
                    >
                      <option value="" disabled>Select the closest match</option>
                      {categories.map((category) => <option key={category} value={category}>{category}</option>)}
                    </select>
                    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
                      <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                  {fieldErrors.category ? (
                    <p className="field-error" id="category-error">{fieldErrors.category}</p>
                  ) : (
                    <p className="field-help" id="category-help">Choose the closest match. The saved category is suggested by AI from your message and may differ.</p>
                  )}
                </div>

                <div className="form-group message-group">
                  <label className="field-label" htmlFor="message">Your message <span className="required-mark">*</span></label>
                  <textarea
                    id="message"
                    name="message"
                    value={form.message}
                    onChange={updateField}
                    placeholder="Tell us what happened or share your idea. Please avoid including personal details."
                    rows="6"
                    maxLength={5000}
                    aria-invalid={Boolean(fieldErrors.message)}
                    aria-describedby={fieldErrors.message ? 'message-error message-count' : 'message-help message-count'}
                    required
                  />
                  <div className="message-meta">
                    {fieldErrors.message ? (
                      <p className="field-error" id="message-error">{fieldErrors.message}</p>
                    ) : (
                      <p className="field-help" id="message-help">A clear, specific message is most helpful.</p>
                    )}
                    <span className="character-count" id="message-count">{form.message.length}/5,000</span>
                  </div>
                </div>

                {requestError && <p className="request-error" role="alert">{requestError}</p>}

                <button className="button button-primary submit-button" type="submit" disabled={submissionState === 'submitting'}>
                  {submissionState === 'submitting' ? (
                    <><span className="button-spinner" aria-hidden="true" /> Sending feedback…</>
                  ) : (
                    <>Submit feedback <span className="button-arrow" aria-hidden="true">→</span></>
                  )}
                </button>
                <p className="form-footnote">Your message is shared with authorized Medina College administrators for review.</p>
              </form>
            </>
          )}
        </section>
      </main>

      <footer className="site-footer">
        <span>CampusVoice <span aria-hidden="true">·</span> Medina College</span>
        <span>Supporting a better learning environment <a className="student-admin-link" href="/track">Track feedback</a><a className="student-admin-link" href="/admin">Administrator</a></span>
      </footer>
    </div>
  );
}

export default StudentFeedbackPage;
