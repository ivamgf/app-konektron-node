// Diagnóstico de dados › Relatório › "6. Avaliação da qualidade dos dados": importar as fontes avaliadas de
// um CSV, exportar a tabela e baixar o modelo.
import { QUALITY_DIMS } from '../content/dataDiagnosis.js';
import { csvToQuality, QUALITY_FIELDS, QUALITY_MAX, qualityLabel, qualityTemplateCsv, qualityToCsv } from '../lib/qualityCsv.js';
import TableCsvImport, { fill } from './TableCsvImport.jsx';

export default function QualityCsvImport({ d, rows = [], sources = [], onImport }) {
  const x = d.report.qualityImport;
  const spec = {
    text: x,
    fields: QUALITY_FIELDS,
    max: QUALITY_MAX,
    read: (text) => csvToQuality(text, sources),
    template: qualityTemplateCsv,
    toCsv: qualityToCsv,
    label: (k) => qualityLabel(d, k),
    hints: [fill(x.values, { dims: QUALITY_DIMS.map((k) => d.report.qualityDims[k][0]).join(', ') })],
  };
  return <TableCsvImport spec={spec} rows={rows} onImport={onImport} />;
}
