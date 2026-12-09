import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import ScoreMeter from '../components/ScoreMeter.jsx';
import Auth from '../pages/Auth.jsx';
import { AuthProvider } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import { Empty } from '../components/ui.jsx';
import Plate from '../components/Plate.jsx';

const json = (status, body) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

beforeEach(() => {
  document.cookie = 'csrf=testtoken';
  vi.restoreAllMocks();
});

const renderAuth = (mode) => render(<MemoryRouter><ToastProvider><AuthProvider><Auth mode={mode} /></AuthProvider></ToastProvider></MemoryRouter>);

describe('ScoreMeter', () => {
  const match = { score: 0.82, breakdown: { image: 0.9, description: 0.7, location: 1, temporal: null }, weightsUsed: { image: 0.44, description: 0.33, location: 0.22 } };
  it('shows the score, per-factor meters and states unavailable factors', () => {
    render(<ScoreMeter match={match} />);
    expect(screen.getByText('82')).toBeInTheDocument();
    expect(screen.getByRole('meter', { name: 'Appearance' })).toHaveAttribute('aria-valuenow', '90');
    expect(screen.getByText('Not available')).toBeInTheDocument();
    expect(screen.getByText(/Not the chance that it is yours/)).toBeInTheDocument();
  });
});

describe('Auth form', () => {
  it('submits credentials with the CSRF header and surfaces API errors', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      if (url === '/api/auth/me') return json(401, { error: 'no' });
      if (url === '/api/auth/login') return json(401, { error: 'Email or password is incorrect.' });
      return json(200, {});
    });
    renderAuth('login');
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.co');
    await userEvent.type(screen.getByLabelText('Password'), 'wrongpass');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
    const call = fetchMock.mock.calls.find(([u]) => u === '/api/auth/login');
    expect(call[1].headers['x-csrf-token']).toBe('testtoken');
    expect(JSON.parse(call[1].body)).toEqual({ email: 'a@b.co', password: 'wrongpass' });
  });
  it('shows the name field and password help only when registering', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(401, {}));
    renderAuth('register');
    await waitFor(() => expect(screen.getByLabelText('Full name')).toBeInTheDocument());
    expect(screen.getByText('At least 8 characters.')).toBeInTheDocument();
  });
});

describe('shared pieces', () => {
  it('renders an empty state with guidance', () => {
    render(<Empty title="No matches yet">Nothing for you to do.</Empty>);
    expect(screen.getByRole('heading', { name: 'No matches yet' })).toBeInTheDocument();
  });
  it('gives illustrations an accessible name', () => {
    render(<Plate category="watch" label="Illustration for Silver watch" />);
    expect(screen.getByRole('img', { name: 'Illustration for Silver watch' })).toBeInTheDocument();
  });
});
