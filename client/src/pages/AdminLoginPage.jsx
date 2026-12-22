import { useState } from 'react';
import { supabase } from '../services/supabaseClient.js';

function AdminLoginPage({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (!supabase) {
      setError('Supabase is not configured for the React application.');
      return;
    }

    setSubmitting(true);
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) throw signInError;
      if (data.session?.user?.app_metadata?.role !== 'admin') {
        await supabase.auth.signOut();
        setError('This account does not have administrator access.');
        return;
      }
      onLogin(data.session);
    } catch (signInError) {
      setError(signInError.message || 'Administrator sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-title">
        <button className="login-back" type="button" onClick={() => { window.location.pathname = '/'; }}>
          ← Student feedback
        </button>
        <div className="login-brand">CV</div>
        <p className="login-kicker">MEDINA COLLEGE</p>
        <h1 id="login-title">Administrator sign in</h1>
        <p className="login-copy">Review and manage anonymous CampusVoice submissions.</p>

        <form className="login-form" onSubmit={handleSubmit}>
          <label htmlFor="admin-email">Email address</label>
          <input
            id="admin-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
          />

          <label htmlFor="admin-password">Password</label>
          <input
            id="admin-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
          />

          {error && <p className="login-error" role="alert">{error}</p>}

          <button className="button login-button" type="submit" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </section>
    </main>
  );
}

export default AdminLoginPage;
