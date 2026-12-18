// Botões "Importar CSV" (lê o arquivo no navegador, mostra a prévia e põe as linhas na tabela da seção) e
// "Baixar modelo CSV" de uma tabela do diagnóstico de dados. Nada vai à API aqui: a tabela fica com
// alterações não salvas até o documento ser salvo.
//
// spec: { text, fields, max, read(text) → { rows, lines, columns, ignored, warnings }, template(locale),
//   label(field), display(field, value), hints: string[], toCsv?(rows, locale) }
// Com spec.toCsv aparece também "Exportar CSV" (as linhas atuais da tabela, salvas ou não).
// text é o bloco de textos do idioma (ex.: d.report.flowImport), com {count}, {max}, {file}… nos lugares.
import { useId, useState } from 'react';
import { downloadCsv } from '../lib/csv.js';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { useToast } from './Toasts.jsx';
import { Modal } from './ui.jsx';

const PREVIEW_ROWS = 10;
export const fill = (text, vars) => Object.entries(vars).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, v), text);

function ImportModal({ spec, rows, onImport, onClose }) {
  const { t } = useI18n();
  const toast = useToast();
  const id = useId();
  const x = spec.text;
  const [file, setFile] = useState(null); // { name, rows, lines, columns, ignored, warnings }
  const [mode, setMode] = useState('append');
  const existing = rows.length;
  const replacing = existing > 0 && mode === 'replace';

  const read = async (picked) => {
    setFile(null);
    if (!picked) return;
    try {
      setFile({ name: picked.name, ...spec.read(await picked.text()) });
    } catch {
      toast.error(x.readError);
    }
  };

  const count = file?.rows.length ?? 0;
  const total = (replacing ? 0 : existing) + count;
  const problem = !file ? null
    : file.columns.length === 0 ? x.noColumns
    : count === 0 ? x.empty
    : total > spec.max ? fill(x.tooMany, { max: spec.max, total })
    : null;

  const submit = () => {
    onImport(replacing ? file.rows : [...rows, ...file.rows]);
    toast.success(fill(x.done, { count }));
    onClose();
  };

  const warningText = (w) =>
    fill(x[w.kind], { line: w.line, field: spec.label(w.field), value: w.value ?? '', max: w.max ?? '' });

  return (
    <Modal
      title={x.title}
      onClose={onClose}
      size="modal-xl"
      footer={
        <>
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>{t('common.cancel')}</button>
          <button type="button" className="btn btn-primary" disabled={!file || !!problem} onClick={submit}>
            <i className="bi bi-upload me-1" aria-hidden="true" />{fill(x.submit, { count })}
          </button>
        </>
      }
    >
      <p className="mb-2">{x.intro}</p>
      <p className="small text-body-secondary mb-1">{fill(x.help, { columns: spec.fields.map(spec.label).join(', ') })}</p>
      {spec.hints.map((hint) => <p className="small text-body-secondary mb-1" key={hint}>{hint}</p>)}
      <p className="small text-body-secondary">{fill(x.limit, { max: spec.max })}</p>
      <div className="d-flex flex-wrap align-items-end gap-3 mb-3">
        <div className="flex-grow-1">
          <label className="form-label" htmlFor={`${id}-file`}>{x.file}</label>
          <input id={`${id}-file`} type="file" className="form-control" accept=".csv,.txt,text/csv"
            onChange={(e) => read(e.target.files?.[0])} />
        </div>
        {spec.toCsv && <ExportButton spec={spec} rows={rows} />}
      <TemplateButton spec={spec} />
      </div>

      {existing > 0 && (
        <fieldset className="mb-3">
          <legend className="fs-6 fw-semibold">{fill(x.mode, { count: existing })}</legend>
          {['append', 'replace'].map((m) => (
            <div className="form-check form-check-inline" key={m}>
              <input className="form-check-input" type="radio" name={`${id}-mode`} id={`${id}-${m}`} value={m}
                checked={mode === m} onChange={() => setMode(m)} />
              <label className="form-check-label" htmlFor={`${id}-${m}`}>{x[m]}</label>
            </div>
          ))}
        </fieldset>
      )}

      {file && (
        <div role="status" aria-live="polite">
          {problem ? (
            <div className="alert alert-warning">{problem}</div>
          ) : (
            <p className="fw-semibold">{fill(x.found, { count, file: file.name })}</p>
          )}
          {file.ignored.length > 0 && <p className="small text-body-secondary">{fill(x.ignored, { columns: file.ignored.join(', ') })}</p>}
          {file.warnings.length > 0 && (
            <div className="alert alert-info small">
              <p className="mb-1 fw-semibold">{x.warnings}</p>
              <ul className="mb-0">
                {file.warnings.slice(0, 20).map((w) => <li key={`${w.line}-${w.field}`}>{warningText(w)}</li>)}
                {file.warnings.length > 20 && <li>…</li>}
              </ul>
            </div>
          )}
        </div>
      )}

      {file && !problem && (
        <>
          <h3 className="h5">{fill(x.preview, { count: Math.min(PREVIEW_ROWS, count) })}</h3>
          <div className="table-responsive">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th scope="col">{x.line}</th>
                  {file.columns.map((k) => <th scope="col" key={k}>{spec.label(k)}</th>)}
                </tr>
              </thead>
              <tbody>
                {file.rows.slice(0, PREVIEW_ROWS).map((row, i) => (
                  <tr key={file.lines[i]}>
                    <td className="text-body-secondary">{file.lines[i]}</td>
                    {file.columns.map((k) => {
                      const v = spec.display ? spec.display(k, row[k]) : row[k];
                      return <td key={k}>{v == null || v === '' ? '—' : v}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Modal>
  );
}

function ExportButton({ spec, rows }) {
  const { locale } = useI18n();
  return (
    <button type="button" className="btn btn-outline-secondary btn-sm" disabled={rows.length === 0} title={spec.text.exportHelp}
      onClick={() => downloadCsv(spec.toCsv(rows, locale), spec.text.exportFile)}>
      <i className="bi bi-box-arrow-down me-1" aria-hidden="true" />{spec.text.export}
    </button>
  );
}

function TemplateButton({ spec }) {
  const { locale } = useI18n();
  return (
    <button type="button" className="btn btn-outline-secondary btn-sm"
      onClick={() => downloadCsv(spec.template(locale), spec.text.templateFile)}>
      <i className="bi bi-download me-1" aria-hidden="true" />{spec.text.template}
    </button>
  );
}

export default function TableCsvImport({ spec, rows = [], onImport }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="d-flex flex-wrap gap-2 kt-no-print" data-export="skip">
      <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <i className="bi bi-filetype-csv me-1" aria-hidden="true" />{spec.text.button}
      </button>
      {spec.toCsv && <ExportButton spec={spec} rows={rows} />}
      <TemplateButton spec={spec} />
      {open && <ImportModal spec={spec} rows={rows} onImport={onImport} onClose={() => setOpen(false)} />}
    </div>
  );
}
