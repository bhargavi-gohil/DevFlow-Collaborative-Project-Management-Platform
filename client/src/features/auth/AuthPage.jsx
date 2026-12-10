import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { login, registerAccount } from '../../api.js';
import { useAuth } from './auth-context.js';
import './auth.css';

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const navigate = useNavigate();
  const { authenticate } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const session = isRegister
        ? await registerAccount({ name, email, password })
        : await login({ email, password });
      authenticate(session);
      navigate('/', { replace: true });
    } catch (requestError) {
      setError(requestError.message || 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="shell auth-page">
      <nav className="nav">
        <Link className="brand" to="/">◈ DevFlow</Link>
        <Link className="nav-link" to="/">Home</Link>
      </nav>
      <section className="auth-card" aria-labelledby="auth-title">
        <p className="eyebrow">{isRegister ? 'CREATE YOUR ACCOUNT' : 'WELCOME BACK'}</p>
        <h1 id="auth-title">{isRegister ? 'Join DevFlow' : 'Sign in'}</h1>
        <p className="auth-description">
          {isRegister
            ? 'Create an account to see organizations you belong to.'
            : 'Sign in to open your organization workspace.'}
        </p>
        <form className="auth-form" onSubmit={handleSubmit}>
          {isRegister && (
            <label>
              Name
              <input
                autoComplete="name"
                maxLength={80}
                onChange={(event) => setName(event.target.value)}
                required
                value={name}
              />
            </label>
          )}
          <label>
            Email
            <input
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </label>
          <label>
            Password
            <input
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              minLength={isRegister ? 12 : undefined}
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
            {isRegister && (
              <span className="field-note">
                Use at least 12 characters with uppercase, lowercase, a number, and a symbol.
              </span>
            )}
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary auth-submit" disabled={submitting} type="submit">
            {submitting ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
          </button>
        </form>
        <p className="auth-switch">
          {isRegister ? 'Already have an account?' : 'New to DevFlow?'}{' '}
          <Link to={isRegister ? '/login' : '/register'}>
            {isRegister ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
      </section>
    </main>
  );
}
