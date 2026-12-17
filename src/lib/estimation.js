// Baralhos de estimativa (espelham a API: modules/pm/pm.constants.js)
export const DECKS = {
  fibonacci: ['0', '1', '2', '3', '5', '8', '13', '21', '34', '55', '89', '?', 'coffee'],
  modified_fibonacci: ['0', '1/2', '1', '2', '3', '5', '8', '13', '20', '40', '100', '?', 'coffee'],
  tshirt: ['XS', 'S', 'M', 'L', 'XL', 'XXL', '?', 'coffee'],
  powers_of_two: ['0', '1', '2', '4', '8', '16', '32', '64', '?', 'coffee'],
  hours: ['1', '2', '4', '8', '12', '16', '24', '32', '40', '?', 'coffee'],
};
export const ESTIMATION_METHODS = Object.keys(DECKS);
export const SPECIAL_CARDS = ['?', 'coffee'];
export const TSHIRT_POINTS = { XS: 1, S: 2, M: 3, L: 5, XL: 8, XXL: 13 };
export const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'];
export const COLUMN_KINDS = ['backlog', 'todo', 'doing', 'done', 'custom'];
export const ATTACHMENT_MAX_MB = 20;

export const estimateCards = (method) => (DECKS[method] ?? []).filter((c) => !SPECIAL_CARDS.includes(c));

/** Valor numérico da carta (para somas): camisetas viram pontos; ?, café e cartas de outro baralho, null */
export function cardPoints(method, value) {
  if (value == null || SPECIAL_CARDS.includes(value)) return null;
  if (method === 'tshirt') return TSHIRT_POINTS[value] ?? null;
  if (value === '1/2') return 0.5;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Soma das estimativas de uma lista de tarefas */
export const sumPoints = (method, tasks) =>
  tasks.reduce((total, t) => total + (cardPoints(method, t.estimate) ?? 0), 0);

/**
 * Cor da carta pela posição no baralho (como no modelo do Figma): o primeiro terço, verde; o meio,
 * mostarda; as maiores, vermelho; ? e café, azul.
 */
export function cardTone(method, value) {
  if (SPECIAL_CARDS.includes(value)) return 'special';
  const cards = estimateCards(method);
  const i = cards.indexOf(value);
  if (i === -1) return 'special';
  const ratio = cards.length > 1 ? i / (cards.length - 1) : 0;
  if (ratio <= 0.5) return 'low';
  if (ratio <= 0.8) return 'mid';
  return 'high';
}

/** Texto curto da carta: ½ no lugar de 1/2 (o café é um ícone) */
export const cardText = (value) => (value === '1/2' ? '½' : value);
