import { Link, Route, Routes } from 'react-router-dom';
import AuthPage from './features/auth/AuthPage.jsx';
import { useAuth } from './features/auth/auth-context.js';
import OrganizationSwitcher from './features/organizations/OrganizationSwitcher.jsx';

function Home() {
  const { user, signOut, initializing, authError, signingOut } = useAuth();

  return <main className="shell">
    <nav className="nav">
      <Link className="brand" to="/">◈ DevFlow</Link>
      <div className="nav-actions">
        {initializing ? (
          <span className="nav-note" role="status">Restoring session…</span>
        ) : user ? (
          <>
            <OrganizationSwitcher />
            <span className="account-name">{user.name}</span>
            <button className="text-button sign-out" disabled={signingOut} onClick={signOut} type="button">
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </>
        ) : (
          <>
            <span className="nav-note">Team workspace</span>
            <Link className="nav-link" to="/login">Sign in</Link>
            <Link className="nav-cta" to="/register">Get started</Link>
          </>
        )}
      </div>
    </nav>
    {authError && <p className="auth-error-banner" role="alert">{authError}</p>}
    <section className="hero">
      <p className="eyebrow">COLLABORATE · PLAN · DELIVER</p>
      <h1>Make teamwork<br /><span>flow naturally.</span></h1>
      <p className="intro">A shared workspace for projects, tasks and teams. Built collaboratively by our student engineering team.</p>
      <div className="actions"><a className="primary" href="https://github.com/rajan9test/DevFlow-Collaborative-Project-Management-Platform/issues">Explore student issues</a><a className="secondary" href="/api-docs">API documentation</a></div>
    </section>
    <section className="cards"><article><b>01 / PLAN</b><h2>Organize projects</h2><p>Bring work, people and priorities into one place.</p></article><article><b>02 / TRACK</b><h2>Move work forward</h2><p>Break projects into actionable tasks and milestones.</p></article><article><b>03 / LEARN</b><h2>Build together</h2><p>Practice real GitHub collaboration through student-owned issues.</p></article></section>
    <footer>DevFlow · Collaborative Project Management Platform</footer>
  </main>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route path="*" element={<Home />} />
    </Routes>
  );
}