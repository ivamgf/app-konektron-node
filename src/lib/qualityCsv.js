// Diagnóstico de dados › Relatório › "6. Avaliação da qualidade dos dados": leitura de um CSV com as fontes
// avaliadas (uma linha por fonte) e geração do modelo para preencher. Tudo no navegador: as linhas entram na
// tabela da seção e são gravadas quando o documento é salvo.
//
// Cabeçalhos aceitos: os rótulos das colunas em português, inglês ou espanhol (os do modelo) e alguns
// sinônimos. Notas: número inteiro de 1 a 5 (aceita "4,0"); fora disso a nota fica em branco e vira aviso.
// Fonte: se a seção 4 tem fontes com código, vale o código ou o nome da fonte; senão, o texto como veio.
import { DD_TEXT, ddText, QUALITY_DIMS } from '../content/dataDiagnosis.js';
import { normalizeHeader, parseCsv, toCsv } from './csv.js';

// Campos de cada linha, na ordem da tabela, com o limite de caracteres da API (dataDiagnosis.schemas.js)
export const QUALITY_FIELDS = ['sourceCode', ...QUALITY_DIMS, 'evidence'];
export const QUALITY_MAX_LENGTH = { sourceCode: 100, evidence: 2000 };
export const QUALITY_MAX = 500; // máximo de linhas da seção na API

const isScore = (field) => QUALITY_DIMS.includes(field);

// Rótulo de cada coluna no idioma (o mesmo da tabela)
export const qualityLabel = (d, field) =>
  isScore(field) ? d.report.qualityDims[field][0] : d.report.fields[field];

const EXTRA_HEADERS = {
  sourceCode: ['fonte', 'source', 'fuente', 'codigo', 'code', 'cod', 'id', 'sistema', 'system', 'fontesistema', 'sourcesystem', 'fuentesistema'],
  completeness: ['completude', 'completeness', 'completitud', 'integridade'],
  accuracy: ['exatidao', 'accuracy', 'exactitud', 'acuracia', 'precisao', 'precision'],
  consistency: ['consistencia', 'consistency'],
  timeliness: ['atualidade', 'timeliness', 'actualidad', 'tempestividade', 'oportunidad'],
  uniqueness: ['unicidade', 'uniqueness', 'unicidad', 'duplicidade'],
  validity: ['validade', 'validity', 'validez'],
  evidence: ['evidencia', 'evidencias', 'evidence', 'observacao', 'observacoes', 'notes', 'notas', 'comentario', 'comentarios'],
};

const HEADER_ALIAS = (() => {
  const map = {};
  for (const [field, names] of Object.entries(EXTRA_HEADERS)) names.forEach((n) => (map[n] = field));
  for (const locale of Object.keys(DD_TEXT)) {
    QUALITY_FIELDS.forEach((field) => (map[normalizeHeader(qualityLabel(DD_TEXT[locale], field))] ??= field));
  }
  return map;
})();

// "4", "4,0", "4.0" → 4; qualquer outra coisa → null
export function parseScore(raw) {
  const m = /^([1-5])(?:[.,]0+)?$/.exec(String(raw).trim());
  return m ? Number(m[1]) : null;
}

/**
 * Lê o CSV da avaliação de qualidade.
 * @param {string} text conteúdo do arquivo
 * @param {{ code?: string, name?: string }[]} sources fontes da seção 4 (para casar código ou nome)
 * @returns {{ rows: object[], lines: number[], columns: string[], ignored: string[],
 *   warnings: { line: number, field: string, kind: 'invalidScore'|'unknownSource'|'truncated', value?: string, max?: number }[] }}
 *   lines[i] é a linha do arquivo (o cabeçalho é a linha 1) da linha i
 */
export function csvToQuality(text, sources = []) {
  const [header = [], ...body] = parseCsv(text);
  const columns = header.map((h) => HEADER_ALIAS[normalizeHeader(h)] ?? null);
  columns.forEach((field, i) => {
    if (field && columns.indexOf(field) !== i) columns[i] = null; // coluna repetida: vale a primeira
  });
  const ignored = header.filter((_, i) => !columns[i]).map((h) => h.trim()).filter(Boolean);

  const known = sources.filter((s) => s?.code);
  const sourceKey = {};
  known.forEach((s) => (sourceKey[normalizeHeader(s.code)] = s.code));
  known.forEach((s) => s.name && (sourceKey[normalizeHeader(s.name)] ??= s.code));

  const rows = [];
  const lines = [];
  const warnings = [];
  body.forEach((cells, index) => {
    const line = index + 2;
    const row = {};
    columns.forEach((field, i) => {
      const raw = (cells[i] ?? '').trim();
      if (!field || raw === '') return;
      if (isScore(field)) {
        const n = parseScore(raw);
        if (n == null) warnings.push({ line, field, kind: 'invalidScore', value: raw });
        else row[field] = n;
        return;
      }
      const max = QUALITY_MAX_LENGTH[field];
      if (raw.length > max) warnings.push({ line, field, kind: 'truncated', max });
      let value = raw.slice(0, max);
      if (field === 'sourceCode' && known.length) {
        const code = sourceKey[normalizeHeader(value)];
        if (code) value = code;
        else warnings.push({ line, field, kind: 'unknownSource', value });
      }
      row[field] = value;
    });
    if (!Object.keys(row).length) return;
    // a linha entra completa, como as criadas por "Adicionar linha"
    rows.push(Object.fromEntries(QUALITY_FIELDS.map((f) => [f, row[f] ?? (isScore(f) ? null : '')])));
    lines.push(line);
  });
  return { rows, lines, columns: QUALITY_FIELDS.filter((f) => columns.includes(f)), ignored, warnings };
}

// Notas de exemplo do modelo (as linhas de exemplo do relatório vêm sem nota)
export const TEMPLATE_SCORES = [
  { completeness: 3, accuracy: 4, consistency: 3, timeliness: 5, uniqueness: 4, validity: 3 },
  { completeness: 2, accuracy: 3, consistency: 2, timeliness: 2, uniqueness: 3, validity: 2 },
];

// Modelo para preencher: cabeçalho com os rótulos do idioma e as fontes de exemplo do relatório, com notas
export function qualityTemplateRows(locale) {
  return ddText(locale).templates.report.examples.quality.map((row, i) => ({ ...row, ...TEMPLATE_SCORES[i % TEMPLATE_SCORES.length] }));
}

// Linhas da avaliação em CSV (cabeçalho com os rótulos do idioma); a importação lê de volta
export function qualityToCsv(rows, locale) {
  const d = ddText(locale);
  return toCsv([
    QUALITY_FIELDS.map((f) => qualityLabel(d, f)),
    ...rows.map((row) => QUALITY_FIELDS.map((f) => row?.[f] ?? '')),
  ]);
}

export const qualityTemplateCsv = (locale) => qualityToCsv(qualityTemplateRows(locale), locale);
