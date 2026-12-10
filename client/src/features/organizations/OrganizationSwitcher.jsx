import { useEffect, useRef, useState } from 'react';
import { getOrganizations, selectOrganization } from '../../api.js';
import { useAuth } from '../auth/auth-context.js';
import './organization-switcher.css';

function initials(name) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words.length > 1
    ? `${words[0][0]}${words[1][0]}`.toUpperCase()
    : (words[0]?.slice(0, 2) || '?').toUpperCase();
}

function storageKey(userId) {
  return `devflow.selectedOrganization.${userId}`;
}

function storePreference(userId, organizationId) {
  try {
    window.localStorage.setItem(storageKey(userId), organizationId);
    return null;
  } catch {
    return 'Your organization is selected for this session, but the preference could not be saved on this device.';
  }
}

function clearPreference(userId) {
  try {
    window.localStorage.removeItem(storageKey(userId));
    return null;
  } catch {
    return 'The saved organization preference could not be cleared on this device.';
  }
}

function readPreference(userId) {
  try {
    return { id: window.localStorage.getItem(storageKey(userId)), error: null };
  } catch {
    return { id: null, error: 'The saved organization preference could not be read on this device.' };
  }
}

export default function OrganizationSwitcher() {
  const { user } = useAuth();
  const [organizations, setOrganizations] = useState([]);
  const [selectedOrganization, setSelectedOrganization] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [switching, setSwitching] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const loadedUserId = useRef(null);
  const triggerRef = useRef(null);
  const optionRefs = useRef([]);
  const containerRef = useRef(null);

  useEffect(() => {
    if (loadedUserId.current === user.id) return undefined;
    let active = true;
    setStatus('loading');
    setError('');

    async function load() {
      try {
        const available = await getOrganizations(user.id);
        if (!active) return;
        setOrganizations(available);

        const preference = readPreference(user.id);
        if (preference.error) setNotice(preference.error);
        if (available.length === 0) {
          const clearError = clearPreference(user.id);
          if (clearError) setNotice(clearError);
          setSelectedOrganization(null);
          loadedUserId.current = user.id;
          setStatus('ready');
          return;
        }

        const preferred = available.find((organization) => organization.id === preference.id);
        const nextOrganization = preferred || available[0];
        const selection = await selectOrganization(nextOrganization.id);
        if (!active) return;

        setSelectedOrganization(selection.organization);
        setActiveIndex(Math.max(0, available.findIndex((organization) => organization.id === nextOrganization.id)));
        const storageError = storePreference(user.id, selection.organization.id);
        if (storageError) setNotice(storageError);
        loadedUserId.current = user.id;
        setStatus('ready');
      } catch (loadError) {
        if (!active) return;
        loadedUserId.current = null;
        setError(loadError.message || 'Could not load your organizations.');
        setStatus('error');
      }
    }

    load();
    return () => { active = false; };
  }, [retryCount, user.id]);

  useEffect(() => {
    if (open && optionRefs.current[activeIndex]) {
      optionRefs.current[activeIndex].focus();
    }
  }, [activeIndex, open]);

  useEffect(() => {
    if (!open) return undefined;
    function closeOnOutsideClick(event) {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [open]);

  async function chooseOrganization(organization) {
    if (organization.id === selectedOrganization?.id || switching) {
      setOpen(false);
      return;
    }

    setSwitching(true);
    setError('');
    try {
      const selection = await selectOrganization(organization.id);
      setSelectedOrganization(selection.organization);
      const storageError = storePreference(user.id, selection.organization.id);
      setNotice(storageError || '');
      setOpen(false);
    } catch (selectionError) {
      setError(selectionError.message || 'Could not switch organizations. Please retry.');
    } finally {
      setSwitching(false);
    }
  }

  function moveActiveOption(offset) {
    if (organizations.length === 0) return;
    setActiveIndex((current) => (current + offset + organizations.length) % organizations.length);
  }

  function handleTriggerKeyDown(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const index = selectedOrganization
        ? organizations.findIndex((organization) => organization.id === selectedOrganization.id)
        : 0;
      setActiveIndex(event.key === 'ArrowDown'
        ? Math.max(index, 0)
        : index < 0 ? Math.max(organizations.length - 1, 0) : index);
      setOpen(true);
    } else if (event.key === 'Escape' && open) {
      setOpen(false);
    }
  }

  function handleOptionKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveActiveOption(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveActiveOption(-1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActiveIndex(Math.max(organizations.length - 1, 0));
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  }

  function retry() {
    loadedUserId.current = null;
    setRetryCount((count) => count + 1);
  }

  const currentName = selectedOrganization?.name || 'Choose organization';

  return (
    <div className="organization-switcher" ref={containerRef}>
      <button
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`Current organization: ${currentName}. Switch organization`}
        className="organization-trigger"
        disabled={status === 'loading'}
        onClick={() => status === 'error' ? retry() : setOpen((value) => !value)}
        onKeyDown={handleTriggerKeyDown}
        ref={triggerRef}
        type="button"
      >
        {status === 'loading'
          ? <span aria-hidden="true" className="loading-dot" />
          : <span aria-hidden="true" className="organization-avatar">{initials(currentName)}</span>}
        <span className="organization-current">
          <span className="organization-caption">Organization</span>
          <span className="organization-name">{status === 'loading' ? 'Loading…' : currentName}</span>
        </span>
        <span aria-hidden="true" className="organization-chevron">⌄</span>
      </button>

      {status === 'error' && (
        <div className="organization-feedback" role="alert">
          <span>{error}</span>
          <button className="text-button" onClick={retry} type="button">Retry</button>
        </div>
      )}
      {status === 'ready' && notice && <p className="organization-notice" role="status">{notice}</p>}
      {status === 'ready' && organizations.length === 0 && !open && (
        <p className="organization-empty organization-empty-inline" role="status">
          You don’t belong to any organizations yet.
        </p>
      )}
      {status === 'ready' && error && (
        <div className="organization-feedback" role="alert">
          <span>{error}</span>
          <button className="text-button" onClick={retry} type="button">Refresh organizations</button>
        </div>
      )}

      {open && status === 'ready' && (
        <div className="organization-menu">
          {organizations.length === 0 ? (
            <p className="organization-empty">You don’t belong to any organizations yet.</p>
          ) : (
            <ul aria-label="Your organizations" className="organization-list" role="listbox">
              {organizations.map((organization, index) => (
                <li key={organization.id}>
                  <button
                    aria-selected={organization.id === selectedOrganization?.id}
                    className="organization-option"
                    disabled={switching}
                    onClick={() => chooseOrganization(organization)}
                    onFocus={() => setActiveIndex(index)}
                    onKeyDown={handleOptionKeyDown}
                    ref={(element) => { optionRefs.current[index] = element; }}
                    role="option"
                    tabIndex={index === activeIndex ? 0 : -1}
                    type="button"
                  >
                    <span aria-hidden="true" className="organization-avatar">{initials(organization.name)}</span>
                    <span className="organization-option-text">
                      <span className="organization-name">{organization.name}</span>
                      <span className="organization-role">{organization.role}</span>
                    </span>
                    {organization.id === selectedOrganization?.id && (
                      <span className="organization-selected">Current</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
