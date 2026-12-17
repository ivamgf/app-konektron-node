import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PokerCardButton, TableCard } from '../components/PokerCard.jsx';
import { I18nProvider } from '../i18n/I18nProvider.jsx';
import { cardPoints, cardText, cardTone, DECKS, estimateCards, sumPoints } from '../lib/estimation.js';
import { fillEmpty, moveTaskLocally, taskFromWorkItem } from '../pages/pm/Pm.jsx';
import { checkVersionFile } from '../pages/projects/Diagrams.jsx';

const wrap = (ui) => render(<I18nProvider>{ui}</I18nProvider>);

describe('estimativas', () => {
  it('baralhos espelham a API e têm ? e café', () => {
    expect(Object.keys(DECKS).sort()).toEqual(['fibonacci', 'hours', 'modified_fibonacci', 'powers_of_two', 'tshirt']);
    for (const cards of Object.values(DECKS)) expect(cards.slice(-2)).toEqual(['?', 'coffee']);
    expect(estimateCards('tshirt')).toEqual(['XS', 'S', 'M', 'L', 'XL', 'XXL']);
  });

  it('pontos: ½, camisetas e cartas especiais', () => {
    expect(cardPoints('modified_fibonacci', '1/2')).toBe(0.5);
    expect(cardPoints('tshirt', 'XL')).toBe(8);
    expect(cardPoints('fibonacci', '?')).toBeNull();
    expect(sumPoints('fibonacci', [{ estimate: '3' }, { estimate: '5' }, { estimate: null }])).toBe(8);
    expect(cardText('1/2')).toBe('½');
  });

  it('cores por faixa, como no modelo do Figma (0–5 verde, 8–20 mostarda, 40–100 vermelho)', () => {
    const m = 'modified_fibonacci';
    expect(['0', '1/2', '1', '2', '3', '5'].map((v) => cardTone(m, v))).toEqual(Array(6).fill('low'));
    expect(['8', '13', '20'].map((v) => cardTone(m, v))).toEqual(['mid', 'mid', 'mid']);
    expect(['40', '100'].map((v) => cardTone(m, v))).toEqual(['high', 'high']);
    expect(cardTone(m, '?')).toBe('special');
    expect(cardTone(m, 'coffee')).toBe('special');
  });
});

describe('cartas do Scrum Poker', () => {
  it('carta da mão: rótulo acessível e estado pressionado', () => {
    const onSelect = vi.fn();
    wrap(<PokerCardButton method="fibonacci" value="coffee" selected onSelect={onSelect} />);
    const btn = screen.getByRole('button', { name: /café/i });
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(btn);
    expect(onSelect).toHaveBeenCalledWith('coffee');
  });

  it('carta na mesa: oculta antes de revelar, de frente depois', () => {
    const { container } = wrap(
      <>
        <TableCard method="fibonacci" value={null} voted revealed={false} />
        <TableCard method="fibonacci" value="8" voted revealed />
        <TableCard method="fibonacci" value={null} voted={false} revealed={false} />
      </>,
    );
    const imgs = screen.getAllByRole('img');
    expect(imgs.map((i) => i.getAttribute('aria-label'))).toEqual(['Já votou (carta virada)', '8', 'Ainda não votou']);
    expect(container.querySelectorAll('.kt-pcard-flip.is-up')).toHaveLength(1);
  });
});

describe('quadro de gestão: movimento local', () => {
  const view = {
    deck: { method: 'fibonacci' },
    columns: [
      { id: 'todo', tasks: [{ id: 'a', columnId: 'todo' }, { id: 'b', columnId: 'todo' }] },
      { id: 'done', tasks: [] },
    ],
  };
  it('muda de coluna e preserva o resto do quadro', () => {
    const next = moveTaskLocally(view, 'a', 'done', 0);
    expect(next.columns.map((c) => c.tasks.map((x) => x.id))).toEqual([['b'], ['a']]);
    expect(next.columns[1].tasks[0].columnId).toBe('done');
    expect(next.deck).toBe(view.deck);
    expect(moveTaskLocally(view, 'x', 'done', 0)).toBe(view);
  });
});

describe('versões de diagrama', () => {
  const t = (k, p) => `${k}${p ? JSON.stringify(p) : ''}`;
  it('aceita só PNG/JPG de até 10 MB', () => {
    expect(checkVersionFile({ name: 'a.PNG', size: 100 }, t)).toBeNull();
    expect(checkVersionFile({ name: 'a.jpeg', size: 100 }, t)).toBeNull();
    expect(checkVersionFile({ name: 'a.svg', size: 100 }, t)).toBe('dg.onlyImages');
    expect(checkVersionFile({ name: 'a.jpg', size: 11 * 1024 * 1024 }, t)).toMatch(/^dg.tooLarge/);
  });
});

describe('tarefa ligada a história de usuário ou requisito', () => {
  const labels = { 'sa.asA': 'Como', 'sa.iWant': 'Quero', 'sa.soThat': 'Para', 'pm.task.criteria': 'Critérios de aceite' };
  const t = (k) => labels[k] ?? k;
  const story = {
    id: 's1', code: 'US1', title: 'Marcar horário', asA: 'cliente', iWant: 'marcar um horário', soThat: 'não esperar',
    acceptanceCriteria: 'Dado um horário livre…', storyPoints: 5,
  };

  it('sugere título, descrição e estimativa a partir da história', () => {
    const s = taskFromWorkItem(t, 'fibonacci', 'user_story', story);
    expect(s.title).toBe('US1 — Marcar horário');
    expect(s.description).toBe('Como cliente, quero marcar um horário, para não esperar.\n\nCritérios de aceite:\nDado um horário livre…');
    expect(s.estimate).toBe('5');
    // 5 pontos não é carta de camiseta: a estimativa fica em branco
    expect(taskFromWorkItem(t, 'tshirt', 'user_story', story).estimate).toBe('');
  });

  it('usa a descrição do requisito e não inventa estimativa', () => {
    const s = taskFromWorkItem(t, 'fibonacci', 'requirement', { id: 'r1', code: 'RF1', title: 'Agendar', description: 'O sistema deve…' });
    expect(s).toEqual({ title: 'RF1 — Agendar', description: 'O sistema deve…' });
    expect(taskFromWorkItem(t, 'fibonacci', 'requirement', null)).toEqual({});
  });

  it('preenche só os campos vazios', () => {
    const values = { title: 'Minha tarefa', description: '', estimate: '' };
    const next = fillEmpty(values, { title: 'US1 — x', description: 'd', estimate: '5' });
    expect(next).toEqual({ title: 'Minha tarefa', description: 'd', estimate: '5' });
    const full = { title: 'a', description: 'b', estimate: '3' };
    expect(fillEmpty(full, { title: 'x', description: 'y', estimate: '5' })).toBe(full);
  });
});
