import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { session } from '../api/client.js';
import { AuthProvider } from '../auth/AuthProvider.jsx';
import { ToastProvider } from '../components/Toasts.jsx';
import { DD_TEXT } from '../content/dataDiagnosis.js';
import { I18nProvider } from '../i18n/I18nProvider.jsx';
import { parseCsv, toCsv } from '../lib/csv.js';
import {
  csvToQuality, parseScore, QUALITY_FIELDS, QUALITY_MAX, qualityLabel, qualityTemplateCsv, qualityTemplateRows,
} from '../lib/qualityCsv.js';
import { SECTION_KEYS } from '../pages/public/PublicPages.jsx';
import { routes } from '../router.jsx';

describe('CSV da avaliação da qualidade dos dados (diagnóstico › seção 6)', () => {
  it('cabeçalhos em qualquer idioma; notas de 1 a 5; linhas completas; colunas desconhecidas ignoradas', () => {
    const csv = [
      'Fonte;Completeness;Exactitud;Consistência;Atualidade;Unicidade;Validade;Evidência;Extra',
      'F01;4;3,0;5;;2;1;12% sem CPF;x',
      'F02;6;abc;;;;;;',
      ';;;;;;;;',
    ].join('\n');
    const r = csvToQuality(csv);
    expect(r.ignored).toEqual(['Extra']);
    expect(r.columns).toEqual(QUALITY_FIELDS);
    expect(r.lines).toEqual([2, 3]);
    expect(r.rows[0]).toEqual({
      sourceCode: 'F01', completeness: 4, accuracy: 3, consistency: 5, timeliness: null, uniqueness: 2, validity: 1, evidence: '12% sem CPF',
    });
    expect(r.rows[1]).toMatchObject({ sourceCode: 'F02', completeness: null, accuracy: null, evidence: '' });
    expect(r.warnings).toEqual([
      { line: 3, field: 'completeness', kind: 'invalidScore', value: '6' },
      { line: 3, field: 'accuracy', kind: 'invalidScore', value: 'abc' },
    ]);
  });

  it('notas: só inteiros de 1 a 5', () => {
    expect([1, '5', '4.0', '2,00'].map(parseScore)).toEqual([1, 5, 4, 2]);
    expect(['0', '6', '3.5', '', 'x'].map(parseScore)).toEqual([null, null, null, null, null]);
  });

  it('com fontes no inventário, casa código ou nome e avisa as desconhecidas', () => {
    const sources = [{ code: 'F01', name: 'ERP Financeiro' }, { code: 'F02', name: 'Planilha de metas' }];
    const r = csvToQuality('Fonte;Evidência\nf01;a\nplanilha de metas;b\nCRM;c\n', sources);
    expect(r.rows.map((x) => x.sourceCode)).toEqual(['F01', 'F02', 'CRM']);
    expect(r.warnings).toEqual([{ line: 4, field: 'sourceCode', kind: 'unknownSource', value: 'CRM' }]);
  });

  it('textos acima do limite da API são cortados com aviso', () => {
    const r = csvToQuality(`source,evidence\nF01,${'X'.repeat(2100)}`);
    expect(r.rows[0].evidence).toHaveLength(2000);
    expect(r.warnings).toEqual([{ line: 2, field: 'evidence', kind: 'truncated', max: 2000 }]);
  });

  it('o modelo baixado, em cada idioma, é lido de volta sem perdas', () => {
    for (const locale of Object.keys(DD_TEXT)) {
      const csv = qualityTemplateCsv(locale);
      expect(parseCsv(csv)[0], locale).toEqual(QUALITY_FIELDS.map((f) => qualityLabel(DD_TEXT[locale], f)));
      const r = csvToQuality(csv);
      expect(r.ignored, locale).toEqual([]);
      expect(r.warnings, locale).toEqual([]);
      const expected = qualityTemplateRows(locale).map((row) => Object.fromEntries(QUALITY_FIELDS.map((f) => [f, row[f] ?? ''])));
      expect(r.rows, locale).toEqual(expected);
      expect(r.rows[0].completeness, locale).toBeTypeOf('number');
    }
  });
});

// ---------- Tela: relatório de diagnóstico ----------
const json = (status, body) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });
const P = 'p1';
const DOC = `/projects/${P}/data-diagnosis/reports/r1`;
const existing = { sourceCode: 'F00', completeness: 5, accuracy: null, consistency: null, timeliness: null, uniqueness: null, validity: null, evidence: '' };

describe('importar a avaliação de qualidade de um CSV no relatório de diagnóstico', () => {
  let saved;
  beforeAll(() => {
    window.scrollTo = () => {};
  });
  beforeEach(() => {
    saved = [];
    localStorage.clear();
    localStorage.setItem('kt.locale', 'pt-BR');
    session.clear();
    session.set({ accessToken: null, refreshToken: 'ref1' });
    const doc = { id: 'r1', title: 'Diagnóstico', version: '1.0', content: { quality: [existing] }, updatedAt: '2026-11-01T00:00:00Z' };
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
      return json(404, { error: 'não encontrado' });
    }));
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  const openImport = async (csv) => {
    const router = createMemoryRouter(routes, { initialEntries: [DOC] });
    render(
      <I18nProvider>
        <ToastProvider>
          <AuthProvider>
            <RouterProvider router={router} />
          </AuthProvider>
        </ToastProvider>
      </I18nProvider>,
    );
    const section = (await screen.findByRole('heading', { name: '6. Avaliação da qualidade dos dados' })).closest('section');
    expect(within(section).getByRole('button', { name: /Baixar modelo CSV/ })).toBeTruthy();
    fireEvent.click(within(section).getByRole('button', { name: /Importar CSV/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Importar fontes avaliadas de um arquivo CSV' });
    expect(within(dialog).getByText(`Limite: até ${QUALITY_MAX} fontes na tabela.`)).toBeTruthy();
    const file = new File([csv], 'qualidade.csv', { type: 'text/csv' });
    fireEvent.change(within(dialog).getByLabelText('Arquivo CSV'), { target: { files: [file] } });
    return dialog;
  };
  const CSV = 'Fonte;Completude;Exatidão;Evidência\nF01;4;3;12% sem CPF\nF02;2;;\n';

  it('acrescenta as linhas à tabela e grava ao salvar', async () => {
    const dialog = await openImport(CSV);
    await within(dialog).findByText('2 fonte(s) em qualidade.csv.');
    expect(within(dialog).getByText('12% sem CPF')).toBeTruthy(); // prévia
    fireEvent.click(within(dialog).getByRole('button', { name: 'Importar 2 fonte(s)' }));
    expect(await screen.findByText(/2 fonte\(s\) importada\(s\) para a tabela/)).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getAllByRole('button', { name: 'Salvar' })[0]);
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0].content.quality.map((q) => [q.sourceCode, q.completeness, q.accuracy, q.evidence])).toEqual([
      ['F00', 5, null, ''], ['F01', 4, 3, '12% sem CPF'], ['F02', 2, null, ''],
    ]);
  });

  it('substitui as linhas existentes quando escolhido', async () => {
    const dialog = await openImport(CSV);
    await within(dialog).findByText('2 fonte(s) em qualidade.csv.');
    fireEvent.click(within(dialog).getByLabelText('Substituir pelas do arquivo'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Importar 2 fonte(s)' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getAllByRole('button', { name: 'Salvar' })[0]);
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0].content.quality.map((q) => q.sourceCode)).toEqual(['F01', 'F02']);
  });

  it(`arquivo sem colunas reconhecidas ou acima de ${QUALITY_MAX} linhas não pode ser importado`, async () => {
    const dialog = await openImport('foo;bar\n1;2\n');
    expect(await within(dialog).findByText(/Nenhuma coluna reconhecida/)).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: /Importar 0 fonte/ }).disabled).toBe(true);

    const big = toCsv([['Fonte'], ...Array.from({ length: QUALITY_MAX }, (_, i) => [`F${i}`])]);
    fireEvent.change(within(dialog).getByLabelText('Arquivo CSV'), { target: { files: [new File([big], 'big.csv')] } });
    expect(await within(dialog).findByText(`A seção aceita no máximo ${QUALITY_MAX} fontes; com este arquivo ficariam ${QUALITY_MAX + 1}.`)).toBeTruthy();
  });
});
