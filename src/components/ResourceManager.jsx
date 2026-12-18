// CRUD guiado por configuração para os recursos que seguem o crudRouter da API
import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { resourceApi } from '../api/endpoints.js';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { useAsync, useSubmit } from '../lib/hooks.js';
import { FieldGrid, toFormValues, toPayload } from './forms.jsx';
import { ColumnsCsv } from './TableCsvImport.jsx';
import { useToast } from './Toasts.jsx';
import { EmptyState, Loading, Modal } from './ui.jsx';

export const CSV_IMPORT_MAX = 500; // linhas por importação de CSV (um POST por linha)

/**
 * @param {object} p
 * @param {string} p.path         caminho base do recurso na API (ex.: /addresses)
 * @param {Array}  p.fields       campos do formulário (forms.jsx)
 * @param {Array}  p.columns      [{ key, label, render?(row) }]
 * @param {Array} [p.filters]     [{ name, label, options }] → query do GET
 * @param {Function} [p.rowLink]  (row) => caminho do detalhe
 * @param {Function} [p.nameOf]   (row) => texto para a confirmação de exclusão
 * @param {string} p.singular     chave i18n do nome do recurso
 * @param {Function} [p.transform] ajusta o corpo antes de enviar (ex.: texto -> número)
 * @param {Function} [p.onChange] chamado após criar/editar/excluir
 * @param {Function} [p.afterCreate] (registro) => void, ex.: abrir o detalhe para enviar o arquivo
 * @param {Function} [p.actions]  ({ reload, rows }) => botões extras ao lado de "Novo" (ex.: importar/exportar CSV)
 * @param {string} [p.csvTitle]   com ele aparecem "Importar CSV", "Exportar CSV" e "Baixar modelo CSV", montados
 *                                pelos campos do formulário; a importação cria um registro por linha do arquivo
 */
export default function ResourceManager({
  path,
  fields,
  columns,
  filters = [],
  rowLink,
  nameOf = (row) => row.code ?? row.name ?? row.title ?? row.metric ?? '',
  singular,
  transform = (payload) => payload,
  onChange,
  afterCreate,
  actions,
  csvTitle,
}) {
  const { t } = useI18n();
  const toast = useToast();
  const [query, setQuery] = useState({});
  const [editing, setEditing] = useState(null); // null | 'new' | row
  const api = useMemo(() => resourceApi(path), [path]);
  const list = useAsync(() => api.list(query), [path, query]);

  const open = (row) => setEditing(row);
  const close = () => setEditing(null);

  const onSaved = async (saved) => {
    const created = editing === 'new';
    close();
    if (created && afterCreate) return afterCreate(saved);
    await list.reload();
    onChange?.();
  };

  const remove = async (row) => {
    if (!window.confirm(t('common.confirmDelete', { name: nameOf(row) }))) return;
    try {
      await api.remove(row.id);
      toast.success(t('common.deleted'));
      await list.reload();
      onChange?.();
    } catch (err) {
      toast.fromError(err);
    }
  };

  const rows = useMemo(() => list.data ?? [], [list.data]);
  const csvFields = useMemo(() => fields.filter((f) => !f.readOnly), [fields]);

  // cada linha do arquivo vira um POST, na ordem; as que falham voltam com o motivo
  const importCsv = async (fileRows, lines) => {
    const label = (name) => t(fields.find((f) => f.name === name)?.label ?? name);
    const errors = [];
    let count = 0;
    for (const [i, row] of fileRows.entries()) {
      try {
        const filled = Object.fromEntries(Object.entries(row).filter(([, v]) => v !== '' && v != null).map(([k, v]) => [k, String(v)]));
        await api.create(transform(toPayload(fields, { ...toFormValues(fields, {}), ...filled }, t)));
        count++;
      } catch (err) {
        const message = err.field ? `${label(err.field)}: ${err.message}`
          : err.details && typeof err.details === 'object' && !Array.isArray(err.details)
            ? Object.entries(err.details).map(([k, v]) => `${label(k)}: ${[].concat(v)[0]}`).join('; ')
            : err.message;
        errors.push({ line: lines[i], message });
      }
    }
    if (count) {
      await list.reload();
      onChange?.();
    }
    return { count, errors };
  };

  return (
    <div>
      <div className="d-flex flex-wrap align-items-end justify-content-between gap-3 mb-3">
        <div className="d-flex flex-wrap gap-3">
          {filters.map((f) => (
            <div key={f.name}>
              <label className="form-label small mb-1" htmlFor={`flt-${f.name}`}>{t(f.label)}</label>
              <select
                id={`flt-${f.name}`}
                className="form-select form-select-sm"
                value={query[f.name] ?? ''}
                onChange={(e) => setQuery((q) => ({ ...q, [f.name]: e.target.value || undefined }))}
              >
                <option value="">{t('common.all')}</option>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
        <div className="d-flex flex-wrap gap-2">
          {csvTitle && (
            <ColumnsCsv title={csvTitle} rows={rows} submit={importCsv} max={CSV_IMPORT_MAX} small={false}
              columns={csvFields.map((f) => ({ ...f, label: t(f.label), required: f.required && f.default == null }))} />
          )}
          {actions?.({ reload: async () => { await list.reload(); onChange?.(); }, rows })}
          <button type="button" className="btn btn-primary" onClick={() => open('new')}>
            <i className="bi bi-plus-lg me-1" aria-hidden="true" />
            {t('common.new')}
          </button>
        </div>
      </div>

      {list.loading && !list.data ? (
        <Loading small />
      ) : rows.length === 0 ? (
        <EmptyState>{t('common.empty')}</EmptyState>
      ) : (
        <div className="table-responsive">
          <table className="table table-hover align-middle">
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c.key} scope="col">{t(c.label)}</th>
                ))}
                <th scope="col" className="kt-table-actions"><span className="visually-hidden">{t('common.actions')}</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  {columns.map((c, i) => {
                    const content = c.render ? c.render(row) : (row[c.key] ?? '—');
                    return (
                      <td key={c.key}>
                        {i === 0 && rowLink ? <Link to={rowLink(row)} className="fw-semibold">{content}</Link> : content}
                      </td>
                    );
                  })}
                  <td className="kt-table-actions">
                    <button type="button" className="btn btn-sm btn-outline-secondary me-2" onClick={() => open(row)}
                      aria-label={`${t('common.edit')} ${nameOf(row)}`}>
                      <i className="bi bi-pencil" aria-hidden="true" />
                    </button>
                    <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => remove(row)}
                      aria-label={`${t('common.delete')} ${nameOf(row)}`}>
                      <i className="bi bi-trash" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <ResourceFormModal
          title={`${editing === 'new' ? t('common.new') : t('common.edit')}: ${t(singular)}`}
          fields={fields}
          row={editing === 'new' ? null : editing}
          transform={transform}
          request={(payload) => (editing === 'new' ? api.create(payload) : api.update(editing.id, payload))}
          onSaved={onSaved}
          onClose={close}
        />
      )}
    </div>
  );
}

/**
 * Formulário de um registro num modal (criar ou editar), com os campos de forms.jsx.
 * @param {object} p
 * @param {string} p.title
 * @param {Array}  p.fields
 * @param {object|null} p.row        registro a editar (null = novo)
 * @param {Function} [p.transform]   ajusta o corpo antes de enviar
 * @param {Function} p.request       (payload) => Promise com o registro gravado
 * @param {Function} p.onSaved       (registro) => void, depois do aviso "Salvo"
 * @param {Function} p.onClose
 */
export function ResourceFormModal({ title, fields, row, transform = (payload) => payload, request, onSaved, onClose }) {
  const { t } = useI18n();
  const toast = useToast();
  const formId = useId();
  const [values, setValues] = useState(() => toFormValues(fields, row ?? {}));
  const [localErrors, setLocalErrors] = useState({});
  const save = useSubmit(request, {
    onSuccess: async (saved) => {
      toast.success(t('common.saved'));
      await onSaved(saved);
    },
  });

  const onSubmit = (e) => {
    e.preventDefault();
    try {
      setLocalErrors({});
      save.submit(transform(toPayload(fields, values, t)));
    } catch (err) {
      if (err.field) setLocalErrors({ [err.field]: err.message });
    }
  };

  return (
    <Modal
      title={title}
      onClose={onClose}
      size="modal-lg"
      footer={
        <>
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>{t('common.cancel')}</button>
          <button type="submit" form={formId} className="btn btn-primary" disabled={save.busy}>
            {save.busy ? t('common.saving') : t('common.save')}
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate>
        <FieldGrid fields={fields} values={values} errors={{ ...save.errors, ...localErrors }}
          onChange={(name, v) => setValues((s) => ({ ...s, [name]: v }))} />
      </form>
    </Modal>
  );
}
