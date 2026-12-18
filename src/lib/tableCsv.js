// CSV genérico de uma tabela, montado a partir das próprias colunas (as mesmas da tela): exportar as linhas,
// gerar o modelo para preencher e ler de volta um arquivo feito pelo modelo.
//
// Coluna: { name, label, type?: 'text'|'textarea'|'url'|'select'|'score'|'number'|'integer'|'date'|'json',
//           options?: [{ value, label }], maxLength?, aliases?: string[] }
// - Cabeçalho: o rótulo da coluna (como na tela) ou o nome do campo; sem acento e sem diferença de maiúsculas.
// - Listas: a chave ou o rótulo da opção; desconhecido fica em branco e vira aviso.
// - Números: "1.234" ou "1234" (inteiros) e "12,5" ou "12.5"; notas de 1 a 5; datas 31/01/2026 ou 2026-01-31.
// - Textos acima do limite são cortados com aviso.
import { normalizeHeader, parseCsv, toCsv } from './csv.js';

const SUPPORTED = new Set(['text', 'textarea', 'url', 'select', 'score', 'number', 'integer', 'date', 'json', undefined]);

// Só as colunas com dado (as calculadas, com render, e os tipos sem forma de texto ficam de fora)
export const csvColumns = (columns) => columns.filter((c) => !c.render && SUPPORTED.has(c.type));

// valor vazio de cada tipo, como nas linhas criadas por "Adicionar linha"
export const blankValue = (c) => (['score', 'number', 'integer'].includes(c.type) ? null : '');

const optionLabel = (c, v) => c.options?.find((o) => String(o.value) === String(v))?.label ?? v;

/** Valor de uma célula no CSV (rótulo da opção nas listas, AAAA-MM-DD nas datas). */
export function cellText(c, v) {
  if (v == null || v === '') return '';
  if (c.type === 'select') return optionLabel(c, v);
  if (c.type === 'date') return String(v).slice(0, 10);
  if (c.type === 'json') return typeof v === 'string' ? v : JSON.stringify(v);
  return v;
}

/** Linhas da tabela em CSV, com o cabeçalho dos rótulos. */
export function rowsToCsv(columns, rows) {
  const cols = csvColumns(columns);
  return toCsv([cols.map((c) => c.label), ...rows.map((r) => cols.map((c) => cellText(c, r?.[c.name])))]);
}

/** Modelo para preencher: só o cabeçalho, na ordem da tabela. */
export const templateCsv = (columns) => toCsv([csvColumns(columns).map((c) => c.label)]);

// Inteiros: "48.000", "48,000" e "48 000" → 48000. Decimais: "12,5" e "12.5" → 12.5; com os dois sinais,
// o último é o decimal ("1.234,5" → 1234.5). Outra coisa → null
export function parseNumber(raw, integer = false) {
  let s = String(raw).replace(/\s/g, '');
  if (integer && /^-?\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, '');
  else if (s.includes(',') && s.includes('.')) {
    s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else s = s.replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return integer && !Number.isInteger(n) ? null : n;
}

// 31/01/2026 → 2026-01-31; AAAA-MM-DD fica; outra coisa → null
export function parseDate(raw) {
  const s = String(raw).trim();
  const br = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  const iso = br ? `${br[3]}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}` : s.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso ? null : iso;
}

/**
 * Lê um CSV feito pelo modelo da tabela.
 * @returns {{ rows: object[], lines: number[], columns: string[], ignored: string[],
 *   warnings: { line: number, field: string, kind: 'invalidOption'|'invalidNumber'|'invalidScore'|'invalidDate'|'truncated',
 *   value?: string, max?: number }[] }}  lines[i] é a linha do arquivo (o cabeçalho é a linha 1) da linha i
 */
export function csvToRows(text, columns) {
  const cols = csvColumns(columns);
  const alias = {};
  cols.forEach((c) => [c.label, ...(c.aliases ?? [])].forEach((h) => (alias[normalizeHeader(String(h ?? ''))] ??= c)));
  cols.forEach((c) => (alias[normalizeHeader(c.name)] ??= c));
  delete alias[''];

  const [header = [], ...body] = parseCsv(text);
  const mapped = header.map((h) => alias[normalizeHeader(h)] ?? null);
  mapped.forEach((c, i) => {
    if (c && mapped.indexOf(c) !== i) mapped[i] = null; // coluna repetida: vale a primeira
  });
  const ignored = header.filter((_, i) => !mapped[i]).map((h) => h.trim()).filter(Boolean);

  const optionKey = (c, raw) => {
    const n = normalizeHeader(raw);
    return c.options?.find((o) => o.value !== '' && (normalizeHeader(String(o.value)) === n || normalizeHeader(String(o.label)) === n))?.value;
  };

  const rows = [];
  const lines = [];
  const warnings = [];
  body.forEach((cells, index) => {
    const line = index + 2;
    const row = {};
    mapped.forEach((c, i) => {
      const raw = (cells[i] ?? '').trim();
      if (!c || raw === '') return;
      const field = c.name;
      const warn = (kind, extra = {}) => warnings.push({ line, field, kind, value: raw, ...extra });
      switch (c.type) {
        case 'select': {
          const key = optionKey(c, raw);
          if (key === undefined) warn('invalidOption');
          else row[field] = key;
          return;
        }
        case 'score': {
          const m = /^([1-5])(?:[.,]0+)?$/.exec(raw);
          if (m) row[field] = Number(m[1]);
          else warn('invalidScore');
          return;
        }
        case 'number':
        case 'integer': {
          const n = parseNumber(raw, c.type === 'integer');
          if (n == null) warn('invalidNumber');
          else row[field] = n;
          return;
        }
        case 'date': {
          const iso = parseDate(raw);
          if (iso) row[field] = iso;
          else warn('invalidDate');
          return;
        }
        default: {
          const max = c.maxLength;
          if (max && raw.length > max) warn('truncated', { max });
          row[field] = max ? raw.slice(0, max) : raw;
        }
      }
    });
    if (!Object.keys(row).length) return;
    rows.push(Object.fromEntries(cols.map((c) => [c.name, row[c.name] ?? blankValue(c)])));
    lines.push(line);
  });
  return { rows, lines, columns: cols.filter((c) => mapped.includes(c)).map((c) => c.name), ignored, warnings };
}
