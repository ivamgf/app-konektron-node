import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import CollapsibleCard from '../components/CollapsibleCard.jsx';
import { I18nProvider } from '../i18n/I18nProvider.jsx';
import { domToBlocks } from '../lib/exportReport.js';
import { FLOWS_MAX } from '../lib/flowsCsv.js';

const renderCard = (props = {}) =>
  render(
    <I18nProvider>
      <CollapsibleCard id="rep-flows" title="5. Mapeamento dos fluxos" actions={<button type="button">Importar CSV</button>} {...props}>
        <label htmlFor="origem">Origem</label>
        <input id="origem" defaultValue="ERP" />
      </CollapsibleCard>
    </I18nProvider>,
  );

const card = () => document.getElementById('rep-flows');
const toggle = () => screen.getByRole('button', { name: /Recolher|Expandir/ });

describe('painel em acordeão (CollapsibleCard)', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('kt.locale', 'pt-BR');
    window.history.replaceState(null, '', '/');
  });
  afterEach(cleanup);

  it('começa aberto e fecha/abre pelo botão e pelo título', () => {
    renderCard();
    expect(toggle()).toHaveAttribute('aria-expanded', 'true');
    expect(toggle()).toHaveAccessibleName('Recolher: 5. Mapeamento dos fluxos');
    expect(card()).toHaveClass('is-open');

    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute('aria-expanded', 'false');
    expect(toggle()).toHaveAccessibleName('Expandir: 5. Mapeamento dos fluxos');
    expect(card()).toHaveClass('is-closed');

    fireEvent.click(screen.getByRole('heading', { name: '5. Mapeamento dos fluxos' }));
    expect(card()).toHaveClass('is-open');
  });

  it('as ações do cabeçalho não abrem nem fecham o painel', () => {
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'Importar CSV' }));
    expect(card()).toHaveClass('is-open');
  });

  it('fechado, o conteúdo continua montado (nada digitado se perde)', () => {
    renderCard();
    fireEvent.change(screen.getByLabelText('Origem'), { target: { value: 'CRM' } });
    fireEvent.click(toggle());
    expect(screen.getByLabelText('Origem')).toHaveValue('CRM');
    expect(toggle()).toHaveAttribute('aria-controls', 'rep-flows-body');
  });

  it('lembra o estado por painel e respeita defaultOpen', () => {
    renderCard();
    fireEvent.click(toggle());
    cleanup();
    renderCard();
    expect(card()).toHaveClass('is-closed');
    cleanup();
    localStorage.clear();
    renderCard({ defaultOpen: false });
    expect(card()).toHaveClass('is-closed');
  });

  it('link do índice para o painel (#id) abre o painel fechado', () => {
    render(
      <I18nProvider>
        <a href="#rep-flows">ir para fluxos</a>
        <CollapsibleCard id="rep-flows" title="Fluxos" defaultOpen={false}>corpo</CollapsibleCard>
      </I18nProvider>,
    );
    expect(card()).toHaveClass('is-closed');
    fireEvent.click(screen.getByText('ir para fluxos'));
    expect(card()).toHaveClass('is-open');
  });

  it('abre ao carregar com o endereço apontando para o painel', () => {
    localStorage.setItem('kt.panel.rep-flows', '0');
    window.history.replaceState(null, '', '/#rep-flows');
    renderCard();
    expect(card()).toHaveClass('is-open');
  });

  it('painel fechado continua na exportação, com o título e os campos', () => {
    renderCard();
    act(() => fireEvent.click(toggle()));
    const blocks = domToBlocks(card());
    expect(blocks).toContainEqual({ type: 'heading', level: 3, text: '5. Mapeamento dos fluxos' });
    expect(blocks.some((b) => b.type === 'heading' && /Recolher|Expandir/.test(b.text))).toBe(false);
  });
});

describe('fluxos de dados', () => {
  it('a seção aceita até 500 fluxos', () => {
    expect(FLOWS_MAX).toBe(500);
  });
});
