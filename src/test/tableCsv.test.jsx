import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { session } from '../api/client.js';
import { AuthProvider } from '../auth/AuthProvider.jsx';
import { ToastProvider } from '../components/Toasts.jsx';
import { DD_TEXT } from '../content/dataDiagnosis.js';
import { I18nProvider } from '../i18n/I18nProvider.jsx';
import { parseCsv, toCsv } from '../lib/csv.js';
import { csvToRows, parseDate, parseNumber, rowsToCsv, templateCsv } from '../lib/tableCsv.js';
import { csvToQuality, qualityToCsv } from '../lib/qualityCsv.js';
import { SECTION_KEYS } from '../pages/public/PublicPages.jsx';
import { routes } from '../router.jsx';

const COLUMNS = [
  { name: 'code', label: 'ID', maxLength: 5 },
  { name: 'status', label: 'Situação', type: 'select', options: [{ value: '', label: '—' }, { value: 'active', label: 'Ativo' }, { value: 'retired', label: 'Desativado' }] },
  { name: 'users', label: 'Nº de usuários', type: 'number' },
  { name: 'rows', label: 'Linhas', type: 'integer' },
  { name: 'score', label: 'Nota', type: 'score' },
  { name: 'since', label: 'Desde', type: 'date' },
  { name: 'notes', label: 'Observações', type: 'textarea' },
  { name: 'avg', label: 'Média', render: () => 'x' }, // calculada: fica fora do CSV
];

describe('CSV genérico das tabelas (lib/tableCsv.js)', () => {
  it('modelo só com o cabeçalho das colunas de dado, na ordem da tabela', () => {
    expect(parseCsv(templateCsv(COLUMNS))).toEqual([['ID', 'Situação', 'Nº de usuários', 'Linhas', 'Nota', 'Desde', 'Observações']]);
  });

  it('exportar e importar de volta não perde nada (rótulos nas listas, datas AAAA-MM-DD)', () => {
    const rows = [
      { code: 'S1', status: 'active', users: 12.5, rows: 48000, score: 4, since: '2026-01-31T00:00:00Z', notes: 'linha 1\n"aspas"; ponto e vírgula', avg: 9 },
      { code: '', status: '', users: null, rows: null, score: null, since: '', notes: '' },
      { code: 'S3', status: 'retired', users: null, rows: 0, score: null, since: '', notes: '' },
    ];
    const csv = rowsToCsv(COLUMNS, rows);
    expect(parseCsv(csv)[1].slice(0, 6)).toEqual(['S1', 'Ativo', '12.5', '48000', '4', '2026-01-31']);
    const r = csvToRows(csv, COLUMNS);
    expect(r.warnings).toEqual([]);
    expect(r.ignored).toEqual([]);
    expect(r.lines).toEqual([2, 3]); // a linha toda vazia não conta
    expect(r.rows).toEqual([
      { code: 'S1', status: 'active', users: 12.5, rows: 48000, score: 4, since: '2026-01-31', notes: 'linha 1\n"aspas"; ponto e vírgula' },
      { code: 'S3', status: 'retired', users: null, rows: 0, score: null, since: '', notes: '' },
    ]);
  });

  it('cabeçalho pelo rótulo ou pelo nome do campo, sem acento; valores fora do formato viram aviso', () => {
    const csv = [
      'id,SITUACAO,users,Linhas,nota,desde,Observacoes,Extra',
      'ABCDEFG,desativado,"1.234,5",48.000,4,31/01/2026,ok,x',
      'S2,talvez,abc,1.5,7,31/02/2026,,',
    ].join('\n');
    const r = csvToRows(csv, COLUMNS);
    expect(r.ignored).toEqual(['Extra']);
    expect(r.columns).toEqual(['code', 'status', 'users', 'rows', 'score', 'since', 'notes']);
    expect(r.rows[0]).toEqual({ code: 'ABCDE', status: 'retired', users: 1234.5, rows: 48000, score: 4, since: '2026-01-31', notes: 'ok' });
    expect(r.rows[1]).toMatchObject({ code: 'S2', status: '', users: null, rows: null, score: null, since: '' });
    expect(r.warnings.map((w) => [w.line, w.field, w.kind])).toEqual([
      [2, 'code', 'truncated'],
      [3, 'status', 'invalidOption'], [3, 'users', 'invalidNumber'], [3, 'rows', 'invalidNumber'],
      [3, 'score', 'invalidScore'], [3, 'since', 'invalidDate'],
    ]);
  });

  it('números e datas', () => {
    expect(parseNumber('12,5')).toBe(12.5);
    expect(parseNumber('1,234.5')).toBe(1234.5);
    expect(parseNumber('48 000', true)).toBe(48000);
    expect(parseNumber('2.5', true)).toBeNull();
    expect(parseDate('1/2/2026')).toBe('2026-02-01');
    expect(parseDate('2026-13-01')).toBeNull();
  });

  it('avaliação de qualidade: exportar e importar de volta', () => {
    const rows = [{ sourceCode: 'F01', completeness: 3, accuracy: 4, consistency: null, timeliness: 5, uniqueness: 4, validity: 3, evidence: 'ok' }];
    for (const locale of Object.keys(DD_TEXT)) expect(csvToQuality(qualityToCsv(rows, locale)).rows, locale).toEqual(rows);
  });
});

// ---------- Telas ----------
const json = (status, body) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });
const P = 'p1';
const DOC = `/projects/${P}/data-diagnosis/reports/r1`;
const DM = `/projects/${P}/crisp-dm`;
const f = DD_TEXT['pt-BR'].report.fields;
const o = DD_TEXT['pt-BR'].options;

let saved;
let posts;
let blobs;
let urlBackup;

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

beforeAll(() => {
  window.scrollTo = () => {};
});
beforeEach(() => {
  saved = [];
  posts = [];
  blobs = [];
  urlBackup = { createObjectURL: URL.createObjectURL, revokeObjectURL: URL.revokeObjectURL };
  URL.createObjectURL = (b) => (blobs.push(b), 'blob:x');
  URL.revokeObjectURL = () => {};
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
    blobs.at(-1).fileName = this.download;
  });
  localStorage.clear();
  localStorage.setItem('kt.locale', 'pt-BR');
  session.clear();
  session.set({ accessToken: null, refreshToken: 'ref1' });
  const action = { action: 'Automatizar a carga', problems: 'P1', impact: 'high', effort: 'low', dueDate: '2026-03-31', owner: 'Ana', status: 'in_progress' };
  const doc = { id: 'r1', title: 'Diagnóstico', version: '1.0', content: { actions: [action] }, updatedAt: '2026-11-01T00:00:00Z' };
  const objectives = [{ id: 'o1', type: 'business', priority: 1, achieved: true, description: 'Reduzir churn', successCriteria: '-5%' }];
  vi.stubGlobal('fetch', vi.fn((url, init) => {
    const path = new URL(url, 'http://x').pathname.replace(/^\/api\/v1/, '');
    if (path === '/auth/refresh') return json(200, { accessToken: 'acc', refreshToken: 'ref2' });
    if (path === '/auth/me') return json(200, { id: 'u1', email: 'ana@ex.com', role: 'client', plan: 'master', emailVerified: true });
    if (path === `/projects/${P}`) {
      return json(200, { id: P, name: 'Churn', type: 'data_analysis', version: '1.0', access: 'owner', sections: SECTION_KEYS, createdAt: 'x', updatedAt: 'x' });
    }
    if (path === DOC && init?.method === 'PATCH') {
      const body = JSON.parse(init.body);
      saved.push(body);
      return json(200, { ...doc, ...body });
    }
    if (path === DOC) return json(200, doc);
    if (path === `${DM}/objectives` && init?.method === 'POST') {
      const body = JSON.parse(init.body);
      posts.push(body);
      if (!body.description) return json(422, { error: 'Dados inválidos', details: { description: ['Obrigatório'] } });
      return json(201, { id: `o${posts.length + 1}`, ...body });
    }
    if (path === `${DM}/objectives`) return json(200, objectives);
    return json(404, { error: 'não encontrado' });
  }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Object.assign(URL, urlBackup);
});

describe('tabelas do diagnóstico de dados: exportar, modelo e importar', () => {
  const openSection = async () => {
    renderAt(DOC);
    return (await screen.findByRole('heading', { name: '9. Recomendações e plano de ação' })).closest('section');
  };

  it('exporta as linhas e baixa o modelo com os cabeçalhos da tabela', async () => {
    const section = await openSection();
    fireEvent.click(within(section).getByRole('button', { name: /Exportar CSV/ }));
    fireEvent.click(within(section).getByRole('button', { name: /Baixar modelo CSV/ }));
    expect(blobs.map((b) => b.fileName)).toEqual(['9.-recomendacoes-e-plano-de-acao.csv', 'modelo-9.-recomendacoes-e-plano-de-acao.csv']);
    const header = [f.action, f.problems, f.actionImpact, f.effort, f.dueDate, f.owner, f.status];
    const exported = parseCsv(await blobs[0].text());
    expect(exported).toEqual([header, ['Automatizar a carga', 'P1', o.level3.high, o.level3.low, '2026-03-31', 'Ana', o.actionStatus.in_progress]]);
    expect(parseCsv(await blobs[1].text())).toEqual([header]);
  });

  it('importa um CSV feito pelo modelo: acrescenta as linhas e grava ao salvar', async () => {
    const section = await openSection();
    fireEvent.click(within(section).getByRole('button', { name: /Importar CSV/ }));
    const dialog = await screen.findByRole('dialog', { name: /Importar "9. Recomendações e plano de ação"/ });
    const csv = toCsv([
      [f.action, f.actionImpact, f.dueDate, f.status],
      ['Criar catálogo', o.level3.medium, '15/04/2026', o.actionStatus.not_started],
      ['Revisar backups', 'enorme', '', ''],
    ]);
    fireEvent.change(within(dialog).getByLabelText('Arquivo CSV'), { target: { files: [new File([csv], 'acoes.csv')] } });
    await within(dialog).findByText('2 linha(s) em acoes.csv.');
    expect(within(dialog).getByText(/"enorme" não é uma opção de/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Importar 2 linha(s)' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getAllByRole('button', { name: 'Salvar' })[0]);
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0].content.actions.map((a) => [a.action, a.impact, a.dueDate, a.status])).toEqual([
      ['Automatizar a carga', 'high', '2026-03-31', 'in_progress'],
      ['Criar catálogo', 'medium', '2026-04-15', 'not_started'],
      ['Revisar backups', '', '', ''],
    ]);
  });
});

describe('cadastros do CRISP-DM: exportar, modelo e importar (um registro por linha)', () => {
  it('exporta a lista com os rótulos das opções e baixa o modelo', async () => {
    renderAt(`/projects/${P}/objectives`);
    await screen.findByText('Reduzir churn');
    fireEvent.click(screen.getByRole('button', { name: /Exportar CSV/ }));
    fireEvent.click(screen.getByRole('button', { name: /Baixar modelo CSV/ }));
    expect(blobs.map((b) => b.fileName)).toEqual(['objetivos.csv', 'modelo-objetivos.csv']);
    const [header, row] = parseCsv(await blobs[0].text());
    expect(header).toEqual(['Tipo', 'Prioridade (1 = alta)', 'Atingido', 'Descrição', 'Critério de sucesso']);
    expect(row).toEqual(['Negócio', '1', 'Sim', 'Reduzir churn', '-5%']);
    expect(parseCsv(await blobs[1].text())).toEqual([header]);
  });

  it('cria um registro por linha; as que a API recusa voltam com a linha e o motivo', async () => {
    renderAt(`/projects/${P}/objectives`);
    await screen.findByText('Reduzir churn');
    fireEvent.click(screen.getByRole('button', { name: /Importar CSV/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Importar "Objetivos" de um arquivo CSV' });
    const csv = 'Tipo;Prioridade (1 = alta);Atingido;Descrição\nMineração de dados;2;Não;Prever cancelamento\n;3;;\n';
    fireEvent.change(within(dialog).getByLabelText('Arquivo CSV'), { target: { files: [new File([csv], 'obj.csv')] } });
    await within(dialog).findByText('2 linha(s) em obj.csv.');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Importar 2 linha(s)' }));
    await waitFor(() => expect(posts).toHaveLength(2));
    expect(posts[0]).toEqual({ type: 'data_mining', priority: 2, achieved: false, description: 'Prever cancelamento', successCriteria: null });
    expect(posts[1]).toMatchObject({ type: 'business', priority: 3, achieved: null }); // tipo padrão do formulário
    expect(await within(dialog).findByText('Linha 3 — Descrição: Obrigatório')).toBeTruthy();
    expect(screen.getByText('1 registro(s) importado(s).')).toBeTruthy();
    // reenviar manda só a linha que falhou
    expect(within(dialog).getByRole('button', { name: 'Importar 1 linha(s)' })).toBeTruthy();
  });
});
