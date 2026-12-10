import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthContext } from '../auth/auth-context.js';
import OrganizationSwitcher from './OrganizationSwitcher.jsx';
import { getOrganizations, selectOrganization } from '../../api.js';

vi.mock('../../api.js', () => ({
  getOrganizations: vi.fn(),
  selectOrganization: vi.fn()
}));

const alpha = { id: 'org-alpha', name: 'Alpha Collective', slug: 'alpha', role: 'OWNER' };
const beta = { id: 'org-beta', name: 'Beta Workspace', slug: 'beta', role: 'MEMBER' };

function renderSwitcher() {
  render(
    <AuthContext.Provider value={{
      user: { id: 'user-1', name: 'Ada' },
    }}>
      <OrganizationSwitcher />
    </AuthContext.Provider>
  );
}

function selectResponse(organization) {
  return { organization };
}

async function openOrganizationList(user) {
  const trigger = await screen.findByRole('button', {
    name: /Current organization: Alpha Collective/
  });
  await user.click(trigger);
  return trigger;
}

describe('OrganizationSwitcher', () => {
  beforeEach(() => {
    localStorage.clear();
    getOrganizations.mockReset();
    selectOrganization.mockReset();
    getOrganizations.mockResolvedValue([alpha, beta]);
    selectOrganization.mockImplementation(async (id) =>
      selectResponse(id === beta.id ? beta : alpha)
    );
  });

  afterEach(() => cleanup());

  it('shows a loading indicator while memberships load', () => {
    getOrganizations.mockReturnValue(new Promise(() => {}));
    renderSwitcher();
    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Current organization/ })).toBeDisabled();
  });

  it('loads memberships and displays the selected organization', async () => {
    renderSwitcher();
    expect(await screen.findByRole('button', {
      name: /Current organization: Alpha Collective/
    })).toBeInTheDocument();
    expect(selectOrganization).toHaveBeenCalledWith(alpha.id);
  });

  it('handles an empty membership list', async () => {
    getOrganizations.mockResolvedValue([]);
    renderSwitcher();
    const trigger = await screen.findByRole('button', {
      name: /Current organization: Choose organization/
    });
    await userEvent.click(trigger);
    expect(screen.getByText('You don’t belong to any organizations yet.')).toBeInTheDocument();
    expect(selectOrganization).not.toHaveBeenCalled();
  });

  it('shows an API error and retries the membership request', async () => {
    getOrganizations
      .mockRejectedValueOnce(new Error('Service unavailable'))
      .mockResolvedValueOnce([]);
    renderSwitcher();
    expect(await screen.findByRole('alert')).toHaveTextContent('Service unavailable');
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('You don’t belong to any organizations yet.')).toBeInTheDocument();
    expect(getOrganizations).toHaveBeenCalledTimes(2);
  });

  it('restores a saved organization only when it is in the membership response', async () => {
    localStorage.setItem('devflow.selectedOrganization.user-1', beta.id);
    renderSwitcher();
    expect(await screen.findByRole('button', {
      name: /Current organization: Beta Workspace/
    })).toBeInTheDocument();
    expect(selectOrganization).toHaveBeenCalledWith(beta.id);
  });

  it('replaces an invalid stored organization with an authorized membership', async () => {
    localStorage.setItem('devflow.selectedOrganization.user-1', 'org-not-accessible');
    renderSwitcher();
    expect(await screen.findByRole('button', {
      name: /Current organization: Alpha Collective/
    })).toBeInTheDocument();
    expect(localStorage.getItem('devflow.selectedOrganization.user-1')).toBe(alpha.id);
  });

  it('switches organizations and persists only the selected organization preference', async () => {
    const user = userEvent.setup();
    renderSwitcher();
    const trigger = await openOrganizationList(user);
    await user.click(screen.getByRole('option', { name: /Beta Workspace/ }));

    await waitFor(() => {
      expect(localStorage.getItem('devflow.selectedOrganization.user-1')).toBe(beta.id);
    });
    expect(await screen.findByRole('button', {
      name: /Current organization: Beta Workspace/
    })).toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('rejects a server-denied organization switch and keeps the current selection', async () => {
    selectOrganization
      .mockResolvedValueOnce(selectResponse(alpha))
      .mockRejectedValueOnce(new Error('You are not a member of this organization'));
    const user = userEvent.setup();
    renderSwitcher();
    await openOrganizationList(user);
    await user.click(screen.getByRole('option', { name: /Beta Workspace/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent('not a member');
    expect(screen.getByRole('button', {
      name: /Current organization: Alpha Collective/
    })).toBeInTheDocument();
  });

  it('supports arrow keys, Enter, and Escape', async () => {
    const user = userEvent.setup();
    renderSwitcher();
    const trigger = await screen.findByRole('button', {
      name: /Current organization: Alpha Collective/
    });
    trigger.focus();
    await user.keyboard('{ArrowDown}');

    const alphaOption = screen.getByRole('option', { name: /Alpha Collective/ });
    const betaOption = screen.getByRole('option', { name: /Beta Workspace/ });
    expect(alphaOption).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(betaOption).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('button', {
      name: /Current organization: Beta Workspace/
    })).toBeInTheDocument();

    const selectedTrigger = screen.getByRole('button', {
      name: /Current organization: Beta Workspace/
    });
    await user.click(selectedTrigger);
    await user.keyboard('{Escape}');
    expect(selectedTrigger).toHaveFocus();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });
});
