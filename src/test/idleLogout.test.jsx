import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { session } from '../api/client.js';
import { AuthProvider } from '../auth/AuthProvider.jsx';
import { ACTIVITY_KEY, IDLE_LIMIT_MS, IDLE_WARNING_MS, idleExpired, idleFor, markActivity } from '../auth/idle.js';
import { ToastProvider } from '../components/Toasts.jsx';
import { I18nProvider } from '../i18n/I18nProvider.jsx';
import { routes } from '../router.jsx';

const json = (status, body) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });
const MIN = 60 * 1000;
const HOUR = 60 * MIN;

describe('registro de atividade', () => {
  beforeEach(() => localStorage.clear());

  it('fim em 24 horas, aviso 5 minutos antes', () => {
    expect(IDLE_LIMIT_MS).toBe(24 * HOUR);
    expect(IDLE_WARNING_MS).toBe(24 * HOUR - 5 * MIN);
  });

  it('conta o tempo desde a última interação, inclusive de outra aba', () => {
    markActivity(1_000);
    expect(idleFor(1_000 + 5 * MIN)).toBe(5 * MIN);
    expect(idleExpired(1_000 + 24 * HOUR - 1)).toBe(false);
    expect(idleExpired(1_000 + 24 * HOUR)).toBe(true);
    localStorage.setItem(ACTIVITY_KEY, String(1_000 + HOUR)); // outra aba mexeu depois
    expect(idleExpired(1_000 + 24 * HOUR)).toBe(false);
  });
});

describe('sessão encerrada por inatividade', () => {
  let calls;
  beforeAll(() => {
    window.scrollTo = () => {};
  });
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    calls = [];
    localStorage.clear();
    localStorage.setItem('kt.locale', 'pt-BR');
    session.clear();
    session.set({ accessToken: null, refreshToken: 'ref1' });
    vi.stubGlobal('fetch', vi.fn((url) => {
      const path = new URL(url, 'http://x').pathname.replace(/^\/api\/v1/, '');
      calls.push(path);
      if (path === '/auth/refresh') return json(200, { accessToken: 'acc', refreshToken: 'ref2' });
      if (path === '/auth/logout') return Promise.resolve({ ok: true, status: 204, json: () => Promise.resolve(null) });
      if (path === '/auth/me') return json(200, { id: 'u1', email: 'ana@ex.com', role: 'client', plan: 'free', emailVerified: true });
      if (path === '/projects') return json(200, { items: [], total: 0 });
      return json(200, []);
    }));
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const renderAt = (path) => {
    const router = createMemoryRouter(routes, { initialEntries: [path] });
    render(
      <I18nProvider>
        <ToastProvider>
          <AuthProvider>
            <RouterProvider router={router} />
          </AuthProvider>
        </ToastProvider>
      </I18nProvider>,
    );
    return router;
  };
  const advance = (ms) => act(() => vi.advanceTimersByTimeAsync(ms));
  // pula horas de uma vez (o relógio do app é o Date.now) e deixa o timer de 1 s rodar
  const jump = async (ms) => {
    vi.setSystemTime(Date.now() + ms);
    await advance(1000);
  };
  const warning = () => screen.queryByRole('dialog', { name: 'Sua sessão vai expirar' });

  it('avisa 5 minutos antes, encerra em 24 horas e volta ao login com a página atual', async () => {
    const router = renderAt('/profile');
    await screen.findByText('ana@ex.com', { selector: '.kt-header-user span' });
    await jump(IDLE_WARNING_MS - 3000);
    expect(warning()).toBeNull();
    await advance(3000);
    expect(warning()).toBeTruthy();
    expect(warning().textContent).toMatch(/desconectado em 4:5\d/);
    await advance(5 * MIN);
    expect(warning()).toBeNull();
    expect(calls).toContain('/auth/logout');
    expect(session.refreshToken).toBeNull();
    expect(router.state.location.pathname).toBe('/signin');
    expect(router.state.location.search).toBe(`?next=${encodeURIComponent('/profile')}`);
    expect(await screen.findByText(/encerrada após 24 horas sem uso/)).toBeTruthy();
  });

  it('interação antes do fim fecha o aviso e zera o contador', async () => {
    renderAt('/profile');
    await screen.findByText('ana@ex.com', { selector: '.kt-header-user span' });
    await jump(IDLE_WARNING_MS);
    expect(warning()).toBeTruthy();
    fireEvent.keyDown(window, { key: 'a' });
    expect(warning()).toBeNull();
    // o prazo recomeça: quase 24 horas depois da tecla, nada foi encerrado
    await jump(IDLE_WARNING_MS - 3000);
    expect(warning()).toBeNull();
    expect(calls).not.toContain('/auth/logout');
    // e o botão do aviso também mantém a sessão
    await advance(3000);
    fireEvent.click(screen.getByRole('button', { name: 'Continuar conectado' }));
    expect(warning()).toBeNull();
    await jump(5 * MIN);
    expect(calls).not.toContain('/auth/logout');
  });

  it('não restaura a sessão de quem voltou depois do prazo', async () => {
    localStorage.setItem(ACTIVITY_KEY, String(Date.now() - 25 * HOUR));
    const router = renderAt('/profile');
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/signin'));
    expect(calls).toContain('/auth/logout');
    expect(calls).not.toContain('/auth/refresh');
    expect(session.refreshToken).toBeNull();
  });
});
