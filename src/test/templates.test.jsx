import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { session } from '../api/client.js';
import { AuthProvider } from '../auth/AuthProvider.jsx';
import { ToastProvider } from '../components/Toasts.jsx';
import { I18nProvider } from '../i18n/I18nProvider.jsx';
import { SECTION_KEYS } from '../pages/public/PublicPages.jsx';
import { routes } from '../router.jsx';

const json = (status, body) =>
  Promise.resolve({ ok: status < 400, status, headers: new Headers({ 'content-type': 'application/json' }), json: () => Promise.resolve(body) });

const P = 'p1';
const SA = `/projects/${P}/system-analysis`;
const TEMPLATE = {
  key: 'ers-auth-profile',
  custom: false,
  name: 'ERS – Cadastro, Autenticação e Perfil de Usuário',
  description: 'Especificação de Requisitos de Software do módulo base.',
  counts: { requirements: 50, userStories: 10, diagrams: 14 },
};

const OWN_ID = '0b6f1f9e-3c1a-4c55-9d0e-0a5b2f6d7c11';
const OWN = {
  key: OWN_ID, custom: true, name: 'Meu modelo de agenda', description: 'Base dos meus sistemas.',
  createdAt: '2026-12-21T10:00:00Z', counts: { requirements: 3, userStories: 1, diagrams: 1 },
};

describe('modelo de projeto na Análise de Sistemas', () => {
  let analysis;
  let writes;
  let own;
  let bodies;
  beforeAll(() => {
    window.scrollTo = () => {};
  });
  beforeEach(() => {
    writes = [];
    own = [];
    bodies = {};
    analysis = { goal: null, scope: null, technicalDescription: null, notes: null, updatedAt: null };
    localStorage.clear();
    localStorage.setItem('kt.locale', 'pt-BR');
    session.clear();
    session.set({ accessToken: null, refreshToken: 'ref1' });
    vi.stubGlobal('fetch', vi.fn((url, init) => {
      const path = new URL(url, 'http://x').pathname.replace(/^\/api\/v1/, '');
      const method = init?.method ?? 'GET';
      if (path === '/auth/refresh') return json(200, { accessToken: 'acc', refreshToken: 'ref2' });
      if (path === '/auth/me') return json(200, { id: 'u1', email: 'ana@ex.com', role: 'client', plan: 'free', emailVerified: true });
      if (path === `/projects/${P}`) {
        return json(200, { id: P, name: 'Loja', type: 'software', version: '1.0', access: 'owner', sections: SECTION_KEYS, createdAt: 'x', updatedAt: 'x' });
      }
      if (path === `${SA}/templates` && method === 'GET') return json(200, [TEMPLATE, ...own]);
      if (path === `${SA}/templates` && method === 'POST') {
        const body = JSON.parse(init.body);
        writes.push(`POST ${path}`);
        bodies.create = body;
        if (body.userStories?.[0]?.requirementCode === 'RF99') {
          return json(422, { error: 'Dados inválidos', details: { userStories: ['requirementCode sem requisito no modelo: UC01 → RF99'] } });
        }
        own = [{ ...OWN, name: body.name }];
        return json(201, own[0]);
      }
      if (path === `${SA}/templates/from-project` && method === 'POST') {
        bodies.fromProject = JSON.parse(init.body);
        writes.push(`POST ${path}`);
        own = [{ ...OWN, name: bodies.fromProject.name }];
        return json(201, own[0]);
      }
      if (path === `${SA}/templates/${OWN_ID}` && method === 'DELETE') {
        writes.push(`DELETE ${path}`);
        own = [];
        return Promise.resolve({ ok: true, status: 204, headers: new Headers(), json: () => Promise.resolve(null) });
      }
      if (path === `${SA}/templates/${TEMPLATE.key}/apply` && method === 'POST') {
        writes.push(path);
        // a API preenche os campos vazios da análise
        analysis = { ...analysis, goal: 'Objetivo do documento\nEste documento descreve... Loja', updatedAt: '2026-11-12T10:00:00Z' };
        return json(200, {
          template: TEMPLATE, analysis: { filled: ['goal', 'scope', 'technicalDescription', 'notes'] },
          requirements: { created: 50, skipped: 0 }, userStories: { created: 10, skipped: 0 }, diagrams: { created: 14, skipped: 0 },
        });
      }
      if (path === `${SA}/analysis`) return json(200, analysis);
      return json(404, { error: 'não encontrado' });
    }));
  });
  afterEach(() => {
    cleanup();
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
  };

  it('o botão na análise aplica o modelo e recarrega o formulário com os textos', async () => {
    const router = createMemoryRouter(routes, { initialEntries: [`/projects/${P}/analysis`] });
    render(
      <I18nProvider>
        <ToastProvider>
          <AuthProvider>
            <RouterProvider router={router} />
          </AuthProvider>
        </ToastProvider>
      </I18nProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Usar modelo/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Iniciar a partir de um modelo' });
    const radio = await within(dialog).findByRole('radio', { name: /ERS – Cadastro, Autenticação e Perfil/ });
    expect(radio.checked).toBe(true);
    expect(within(dialog).getByText('50 requisitos · 10 casos de uso · 14 diagramas')).toBeTruthy();

    fireEvent.click(within(dialog).getByRole('button', { name: /Aplicar modelo/ }));
    await waitFor(() => expect(writes).toEqual([`${SA}/templates/${TEMPLATE.key}/apply`]));
    expect(await screen.findByText('Modelo aplicado: 50 requisitos, 10 casos de uso e 14 diagramas criados.')).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.getByLabelText('Objetivo').value).toContain('Este documento descreve... Loja'));
  });

  it('adiciona um modelo próprio por arquivo JSON, mostra os erros da API e o seleciona na lista', async () => {
    renderAt(`/projects/${P}/analysis`);
    fireEvent.click(await screen.findByRole('button', { name: /Usar modelo/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Iniciar a partir de um modelo' });
    await within(dialog).findByRole('radio', { name: /ERS – Cadastro/ });
    fireEvent.click(within(dialog).getByRole('button', { name: /Adicionar modelo próprio/ }));
    const add = await screen.findByRole('dialog', { name: 'Adicionar modelo próprio' });
    expect(within(add).getByRole('radio', { name: /Enviar um arquivo JSON/ }).checked).toBe(true);
    expect(within(add).getByRole('button', { name: /Baixar arquivo de exemplo/ })).toBeTruthy();
    const save = within(add).getByRole('button', { name: /Adicionar modelo$/ });
    expect(save.disabled).toBe(true);

    // arquivo inválido: aviso e nada é enviado
    fireEvent.change(within(add).getByLabelText('Arquivo do modelo (.json)'), { target: { files: [new File(['{ não é json'], 'x.json')] } });
    expect(await screen.findByText('Não foi possível ler o arquivo: envie um JSON válido.')).toBeTruthy();

    // o arquivo com vínculo quebrado volta com o motivo da API
    const story = { code: 'UC01', title: 'Agendar', asA: 'cliente', iWant: 'agendar', requirementCode: 'RF99' };
    const data = { format: 'konektron-template/1', name: 'Agenda', requirements: [{ code: 'RF01', title: 'Agendar', type: 'functional' }], userStories: [story] };
    fireEvent.change(within(add).getByLabelText('Arquivo do modelo (.json)'), { target: { files: [new File([JSON.stringify(data)], 'agenda.json')] } });
    await waitFor(() => expect(within(add).getByLabelText('Nome do modelo').value).toBe('Agenda'));
    fireEvent.click(save);
    expect(await within(add).findByText('requirementCode sem requisito no modelo: UC01 → RF99')).toBeTruthy();

    // corrigido e com outro nome: entra na lista, marcado e escolhido
    const fixed = { ...data, userStories: [{ ...story, requirementCode: 'RF01' }] };
    fireEvent.change(within(add).getByLabelText('Arquivo do modelo (.json)'), { target: { files: [new File([JSON.stringify(fixed)], 'agenda.json')] } });
    await waitFor(() => expect(within(add).queryByText(/RF99/)).toBeNull());
    fireEvent.change(within(add).getByLabelText('Nome do modelo'), { target: { value: 'Meu modelo de agenda' } });
    fireEvent.click(save);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Adicionar modelo próprio' })).toBeNull());
    expect(bodies.create.name).toBe('Meu modelo de agenda');
    expect(bodies.create.userStories[0].requirementCode).toBe('RF01');
    expect(await screen.findByText('Modelo "Meu modelo de agenda" adicionado.')).toBeTruthy();
    const radio = await within(dialog).findByRole('radio', { name: /Meu modelo de agenda/ });
    await waitFor(() => expect(radio.checked).toBe(true));
    expect(within(dialog).getByText('Meu modelo')).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Baixar o modelo Meu modelo de agenda' })).toBeTruthy();
  });

  it('salva o projeto atual como modelo próprio e exclui o modelo', async () => {
    renderAt(`/projects/${P}/analysis`);
    fireEvent.click(await screen.findByRole('button', { name: /Usar modelo/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Iniciar a partir de um modelo' });
    fireEvent.click(within(dialog).getByRole('button', { name: /Adicionar modelo próprio/ }));
    const add = await screen.findByRole('dialog', { name: 'Adicionar modelo próprio' });
    fireEvent.click(within(add).getByRole('radio', { name: /Copiar deste projeto/ }));
    fireEvent.change(within(add).getByLabelText('Nome do modelo'), { target: { value: 'Cópia da Loja' } });
    fireEvent.change(within(add).getByLabelText('Descrição'), { target: { value: 'Base de lojas' } });
    fireEvent.click(within(add).getByRole('button', { name: /Adicionar modelo$/ }));
    await waitFor(() => expect(bodies.fromProject).toEqual({ name: 'Cópia da Loja', description: 'Base de lojas' }));
    await within(dialog).findByRole('radio', { name: /Cópia da Loja/ });

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Excluir o modelo Cópia da Loja' }));
    await waitFor(() => expect(writes).toContain(`DELETE ${SA}/templates/${OWN_ID}`));
    await waitFor(() => expect(within(dialog).queryByRole('radio', { name: /Cópia da Loja/ })).toBeNull());
    expect(within(dialog).getByRole('radio', { name: /ERS – Cadastro/ }).checked).toBe(true);
    window.confirm.mockRestore();
  });
});
