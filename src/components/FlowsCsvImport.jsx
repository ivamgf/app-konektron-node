// Diagnóstico de dados › Relatório › "5. Mapeamento dos fluxos de dados": importar e exportar CSV e baixar o modelo.
import { DD_ENUMS } from '../content/dataDiagnosis.js';
import { csvToFlows, FLOW_FIELDS, FLOW_OPTIONS, FLOWS_MAX, flowsTemplateCsv, flowsToCsv } from '../lib/flowsCsv.js';
import TableCsvImport, { fill } from './TableCsvImport.jsx';

export default function FlowsCsvImport({ d, rows = [], onImport }) {
  const f = d.report.fields;
  const x = d.report.flowImport;
  const spec = {
    text: x,
    fields: FLOW_FIELDS,
    max: FLOWS_MAX,
    read: (text) => {
      const r = csvToFlows(text);
      return { ...r, rows: r.flows };
    },
    template: flowsTemplateCsv,
    toCsv: flowsToCsv,
    label: (k) => f[k],
    display: (k, v) => (FLOW_OPTIONS[k] && v ? d.options[FLOW_OPTIONS[k]][v] : v),
    hints: [
      fill(x.values, {
        method: f.method,
        methods: DD_ENUMS.flowMethods.map((k) => d.options.flowMethods[k]).join(', '),
        monitored: f.monitored,
        yesNo: DD_ENUMS.yesNo.map((k) => d.options.yesNo[k]).join(', '),
      }),
    ],
  };
  return <TableCsvImport spec={spec} rows={rows} onImport={onImport} />;
}
