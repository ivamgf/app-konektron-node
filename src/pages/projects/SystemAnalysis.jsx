import { useId, useRef, useState } from 'react';
import { ApiError } from '../../api/client.js';
import { resourceApi, systemAnalysisApi } from '../../api/endpoints.js';
import { FieldGrid, toFormValues, toPayload } from '../../components/forms.jsx';
import ResourceManager from '../../components/ResourceManager.jsx';
import ExportButtons from '../../components/ExportButtons.jsx';
import { useToast } from '../../components/Toasts.jsx';
import { sameValues, SaveButton, saveShortcut, useUnsavedChanges } from '../../components/unsaved.jsx';
import { EmptyState, Loading, Modal } from '../../components/ui.jsx';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { fileSlug } from '../../lib/csv.js';
import { formatDate, useAsync, useSubmit } from '../../lib/hooks.js';
import { RequireType, useProject } from './ProjectLayout.jsx';
import { LatestVersionImage } from './Diagrams.jsx';
import { requirementConfig, userStoryConfig } from './resources.jsx';

const base = (project) => `/projects/${project.id}/system-analysis`;

// Baixa um objeto como arquivo .json
function downloadJson(data, fileName) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: fileName });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Modelo próprio do usuário: um arquivo JSON (há um arquivo de exemplo para baixar) ou uma cópia deste projeto
function AddTemplateModal({ project, onClose, onCreated }) {
  const { t } = useI18n();
  const toast = useToast();
  const id = useId();
  const [source, setSource] = useState('file');
  const [file, setFile] = useState(null); // { name, data }
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [problems, setProblems] = useState([]);
  const [busy, setBusy] = useState(false);

  const read = async (picked) => {
    setFile(null);
    setProblems([]);
    if (!picked) return;
    try {
      const data = JSON.parse(await picked.text());
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('not an object');
      setFile({ name: picked.name, data });
      setName(typeof data.name === 'string' ? data.name : '');
      setDescription(typeof data.description === 'string' ? data.description : '');
    } catch {
      toast.error(t('sa.template.own.readError'));
    }
  };

  const example = async () => {
    try {
      downloadJson(await systemAnalysisApi.templateExample(project.id), t('sa.template.own.exampleFile'));
    } catch (err) {
      toast.fromError(err);
    }
  };

  const save = async () => {
    setBusy(true);
    setProblems([]);
    const body = { name: name.trim(), description: description.trim() || null };
    try {
      const created = source === 'file'
        ? await systemAnalysisApi.createTemplate(project.id, { ...file.data, ...body })
        : await systemAnalysisApi.templateFromProject(project.id, body);
      toast.success(t('sa.template.own.created', { name: created.name }));
      onCreated(created);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.status === 422 && err.details) setProblems(Object.values(err.details).flat());
      toast.fromError(err);
    } finally {
      setBusy(false);
    }
  };

  const ready = name.trim() && (source === 'project' || file);
  return (
    <Modal
      title={t('sa.template.own.title')}
      onClose={onClose}
      size="modal-lg"
      footer={
        <>
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>{t('common.cancel')}</button>
          <button type="button" className="btn btn-primary" disabled={busy || !ready} onClick={save}>
            <i className="bi bi-plus-lg me-1" aria-hidden="true" />
            {busy ? t('sa.template.own.saving') : t('sa.template.own.save')}
          </button>
        </>
      }
    >
      <p>{t('sa.template.own.intro')}</p>
      <fieldset className="mb-3">
        <legend className="kt-field-label">{t('sa.template.own.source')}</legend>
        {['file', 'project'].map((value) => (
          <div className="form-check" key={value}>
            <input className="form-check-input" type="radio" name={`${id}-source`} id={`${id}-source-${value}`}
              value={value} checked={source === value} onChange={() => { setSource(value); setProblems([]); }} />
            <label className="form-check-label" htmlFor={`${id}-source-${value}`}>
              {t(`sa.template.own.${value}`)}
              <span className="d-block small text-body-secondary">{t(`sa.template.own.${value}Help`)}</span>
            </label>
          </div>
        ))}
      </fieldset>
      {source === 'file' && (
        <div className="mb-3">
          <label className="form-label" htmlFor={`${id}-file`}>{t('sa.template.own.fileLabel')}</label>
          <input className="form-control" type="file" id={`${id}-file`} accept=".json,application/json"
            onChange={(e) => read(e.target.files?.[0])} />
          <button type="button" className="btn btn-link btn-sm px-0" onClick={example}>
            <i className="bi bi-download me-1" aria-hidden="true" />{t('sa.template.own.example')}
          </button>
          <span className="d-block small text-body-secondary">{t('sa.template.own.exampleHelp')}</span>
        </div>
      )}
      {(source === 'project' || file) && (
        <>
          <div className="mb-3">
            <label className="form-label" htmlFor={`${id}-name`}>{t('sa.template.own.name')}</label>
            <input className="form-control" id={`${id}-name`} maxLength={200} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="mb-3">
            <label className="form-label" htmlFor={`${id}-description`}>{t('sa.template.own.description')}</label>
            <textarea className="form-control" id={`${id}-description`} rows={2} maxLength={2000}
              value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
        </>
      )}
      {problems.length > 0 && (
        <div className="alert alert-danger mb-0" role="alert">
          <p className="mb-1 fw-semibold">{t('sa.template.own.invalid')}</p>
          <ul className="mb-0 small">
            {problems.map((p) => <li key={p}>{p}</li>)}
          </ul>
        </div>
      )}
    </Modal>
  );
}

// Modelo de projeto: traz análise, requisitos, casos de uso e diagramas prontos (a API não apaga nem duplica).
// Além dos modelos do sistema, a pessoa pode adicionar, baixar e excluir os próprios.
function TemplateModal({ project, onClose, onApplied }) {
  const { t } = useI18n();
  const toast = useToast();
  const list = useAsync(() => systemAnalysisApi.templates(project.id), [project.id]);
  const [chosen, setChosen] = useState('');
  const [adding, setAdding] = useState(false);
  const templates = list.data ?? [];
  const key = templates.some((tpl) => tpl.key === chosen) ? chosen : templates[0]?.key || '';
  const current = templates.find((tpl) => tpl.key === key);
  const { submit, busy } = useSubmit(() => systemAnalysisApi.applyTemplate(project.id, key), {
    onSuccess: (r) => {
      const created = { requirements: r.requirements.created, userStories: r.userStories.created, diagrams: r.diagrams.created };
      const any = r.analysis.filled.length + created.requirements + created.userStories + created.diagrams > 0;
      toast.success(t(any ? 'sa.template.applied' : 'sa.template.nothing', created));
      onApplied(r);
      onClose();
    },
  });

  const download = async (tpl) => {
    try {
      downloadJson(await systemAnalysisApi.exportTemplate(project.id, tpl.key), `${fileSlug(tpl.name) || 'modelo'}.json`);
    } catch (err) {
      toast.fromError(err);
    }
  };
  const remove = async (tpl) => {
    if (!window.confirm(t('sa.template.own.confirmDelete', { name: tpl.name }))) return;
    try {
      await systemAnalysisApi.deleteTemplate(project.id, tpl.key);
      toast.success(t('sa.template.own.deleted', { name: tpl.name }));
      list.reload();
    } catch (err) {
      toast.fromError(err);
    }
  };

  return (
    <Modal
      title={t('sa.template.title')}
      onClose={onClose}
      size="modal-lg"
      footer={
        <>
          <button type="button" className="btn btn-outline-primary me-auto" onClick={() => setAdding(true)} aria-haspopup="dialog">
            <i className="bi bi-plus-lg me-1" aria-hidden="true" />{t('sa.template.own.button')}
          </button>
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>{t('common.cancel')}</button>
          <button type="button" className="btn btn-primary" disabled={busy || !current} onClick={() => submit()}>
            <i className="bi bi-magic me-1" aria-hidden="true" />
            {busy ? t('sa.template.applying') : t('sa.template.apply')}
          </button>
        </>
      }
    >
      <p>{t('sa.template.intro')}</p>
      {list.loading && !list.data ? <Loading small /> : templates.length === 0 ? (
        <EmptyState>{t('sa.template.none')}</EmptyState>
      ) : (
        <fieldset>
          <legend className="kt-field-label">{t('sa.template.choose')}</legend>
          {templates.map((tpl) => (
            <div className="form-check mb-3 d-flex gap-2" key={tpl.key}>
              <input className="form-check-input flex-shrink-0" type="radio" name="kt-template" id={`kt-template-${tpl.key}`}
                value={tpl.key} checked={tpl.key === key} onChange={() => setChosen(tpl.key)} />
              <label className="form-check-label flex-grow-1" htmlFor={`kt-template-${tpl.key}`}>
                <strong>{tpl.name}</strong>
                {tpl.custom && <span className="badge text-bg-secondary ms-2">{t('sa.template.own.badge')}</span>}
                {tpl.description && <span className="d-block small text-body-secondary">{tpl.description}</span>}
                <span className="d-block small">{t('sa.template.counts', tpl.counts)}</span>
              </label>
              {tpl.custom && (
                <span className="d-flex align-items-start gap-1 flex-shrink-0">
                  <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => download(tpl)}
                    aria-label={t('sa.template.own.download', { name: tpl.name })} title={t('sa.template.own.download', { name: tpl.name })}>
                    <i className="bi bi-download" aria-hidden="true" />
                  </button>
                  <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => remove(tpl)}
                    aria-label={t('sa.template.own.delete', { name: tpl.name })} title={t('sa.template.own.delete', { name: tpl.name })}>
                    <i className="bi bi-trash" aria-hidden="true" />
                  </button>
                </span>
              )}
            </div>
          ))}
        </fieldset>
      )}
      <p className="small text-body-secondary mb-0">
        <i className="bi bi-info-circle me-1" aria-hidden="true" />{t('sa.template.keep')}
      </p>
      {adding && (
        <AddTemplateModal
          project={project}
          onClose={() => setAdding(false)}
          onCreated={(created) => {
            setChosen(created.key);
            list.reload();
          }}
        />
      )}
    </Modal>
  );
}

export function TemplateButton({ onApplied }) {
  const { t } = useI18n();
  const { project } = useProject();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <i className="bi bi-file-earmark-text me-1" aria-hidden="true" />{t('sa.template.button')}
      </button>
      {open && <TemplateModal project={project} onClose={() => setOpen(false)} onApplied={onApplied} />}
    </>
  );
}

function CountTable({ title, counts, enumName }) {
  const { t } = useI18n();
  const entries = Object.entries(counts ?? {});
  return (
    <div className="col-md-6 col-xl-4">
      <section className="kt-count-panel">
        <h3>{title}</h3>
        {entries.length === 0 ? (
          <p className="text-body-secondary small">{t('common.empty')}</p>
        ) : (
          <table className="table table-sm">
            <tbody>
              {entries.map(([key, n]) => (
                <tr key={key}>
                  <td>{t(`enums.${enumName}.${key}`)}</td>
                  <td className="text-end fw-semibold">{n}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function Overview() {
  const { t } = useI18n();
  const { project } = useProject();
  const data = useAsync(() => systemAnalysisApi.overview(project.id), [project.id]);
  if (data.loading && !data.data) return <Loading small />;
  if (!data.data) return null;
  const { analysis, counts } = data.data;
  return (
    <>
      <div className="d-flex justify-content-end mb-3 kt-no-print">
        <TemplateButton onApplied={data.reload} />
      </div>
      <div className="row g-3 mb-4">
        {[
          ['requirements', counts.requirements.total, 'list-check'],
          ['userStories', counts.userStories.total, 'person-lines-fill'],
          ['diagrams', counts.diagrams.total, 'diagram-3'],
        ].map(([key, n, icon]) => (
          <div className="col-sm-4" key={key}>
            <div className="card kt-stat h-100">
              <div className="card-body">
                <i className={`bi bi-${icon}`} aria-hidden="true" />
                <div className="kt-stat-value">{n}</div>
                <div className="text-body-secondary">{t(`project.tabs.${key}`)}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="row g-4 mb-3">
        <CountTable title={`${t('project.tabs.requirements')} · ${t('sa.byType')}`} counts={counts.requirements.byType} enumName="requirementType" />
        <CountTable title={`${t('project.tabs.requirements')} · ${t('sa.byStatus')}`} counts={counts.requirements.byStatus} enumName="requirementStatus" />
        <CountTable title={`${t('project.tabs.userStories')} · ${t('sa.byStatus')}`} counts={counts.userStories.byStatus} enumName="storyStatus" />
      </div>
      <h3 className="h3">{t('sa.goal')}</h3>
      <p className="kt-prewrap">{analysis.goal ?? '—'}</p>
      <h3 className="h3">{t('sa.scope')}</h3>
      <p className="kt-prewrap mb-0">{analysis.scope ?? '—'}</p>
    </>
  );
}

const ANALYSIS_FIELDS = [
  { name: 'goal', label: 'sa.goal', type: 'textarea', rows: 3, maxLength: 10000 },
  { name: 'scope', label: 'sa.scope', type: 'textarea', rows: 4 },
  { name: 'technicalDescription', label: 'sa.technicalDescription', type: 'textarea', rows: 6 },
  { name: 'notes', label: 'sa.notes', type: 'textarea', rows: 3 },
];

function AnalysisForm({ initial, projectId }) {
  const { t } = useI18n();
  const toast = useToast();
  const [values, setValues] = useState(() => toFormValues(ANALYSIS_FIELDS, initial));
  const { submit, busy, errors } = useSubmit((body) => systemAnalysisApi.updateAnalysis(projectId, body), {
    onSuccess: () => toast.success(t('common.saved')),
  });
  // depois de salvar, o que está no formulário passa a ser a referência
  const [saved, setSaved] = useState(() => toFormValues(ANALYSIS_FIELDS, initial));
  const dirty = !sameValues(values, saved);
  useUnsavedChanges(dirty);
  return (
    <form noValidate onKeyDown={saveShortcut}
      onSubmit={(e) => { e.preventDefault(); submit(toPayload(ANALYSIS_FIELDS, values, t)).then((r) => r && setSaved(values)); }}>
      <FieldGrid fields={ANALYSIS_FIELDS} values={values} errors={errors} onChange={(n, v) => setValues((s) => ({ ...s, [n]: v }))} />
      <SaveButton busy={busy} dirty={dirty} />
    </form>
  );
}

function Analysis() {
  const { project } = useProject();
  const data = useAsync(() => systemAnalysisApi.analysis(project.id), [project.id]);
  if (data.loading && !data.data) return <Loading small />;
  if (!data.data) return null;
  return (
    <>
      <div className="d-flex justify-content-end mb-3 kt-no-print">
        <TemplateButton onApplied={data.reload} />
      </div>
      {/* o modelo preenche campos vazios: a chave refaz o formulário com o que veio da API */}
      <AnalysisForm key={data.data.updatedAt ?? 'new'} initial={data.data} projectId={project.id} />
    </>
  );
}

function Requirements() {
  const { t } = useI18n();
  const { project } = useProject();
  return <ResourceManager path={`${base(project)}/requirements`} {...requirementConfig(t)} />;
}

function UserStories() {
  const { t } = useI18n();
  const { project } = useProject();
  // os requisitos alimentam o vínculo da história (RN9.1: só do mesmo projeto)
  const reqs = useAsync(() => resourceApi(`${base(project)}/requirements`).list(), [project.id]);
  if (reqs.loading && !reqs.data) return <Loading small />;
  return <ResourceManager path={`${base(project)}/user-stories`} {...userStoryConfig(t, reqs.data ?? [])} />;
}

function DiagramPreview({ diagram, base: diagramsPath }) {
  const { t } = useI18n();
  if (!diagram.source && !diagram.url && !diagram.latestVersion) return null;
  return (
    <div className="mb-3">
      <h4 className="h4">{diagram.title}</h4>
      {diagram.latestVersion ? (
        <LatestVersionImage base={diagramsPath} diagram={diagram} />
      ) : diagram.notation === 'image' && diagram.url ? (
        <img src={diagram.url} alt={diagram.title} className="img-fluid border" />
      ) : diagram.source ? (
        <pre className="kt-pre">{diagram.source}</pre>
      ) : (
        <a href={diagram.url} target="_blank" rel="noopener noreferrer">{t('common.open')}</a>
      )}
    </div>
  );
}

// Relatório completo (RF6 / RN9.2): a API devolve JSON e o app gera o PDF pela impressão
function Report() {
  const { t, locale } = useI18n();
  const { project } = useProject();
  const data = useAsync(() => systemAnalysisApi.report(project.id), [project.id]);
  const reportRef = useRef(null);
  if (data.loading && !data.data) return <Loading small />;
  if (!data.data) return null;
  const r = data.data;
  return (
    <article className="kt-report" ref={reportRef}>
      {/* título e subtítulo vão para o arquivo pelo ExportButtons */}
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3" data-export="skip">
        <div>
          <h2 className="mt-0 border-0">{t('sa.reportTitle')}</h2>
          <p className="text-body-secondary mb-0">
            {r.project.name} · v{r.project.version} · {formatDate(r.generatedAt, locale)}
          </p>
        </div>
        <ExportButtons targetRef={reportRef} title={t('sa.reportTitle')}
          subtitle={`${r.project.name} · v${r.project.version} · ${formatDate(r.generatedAt, locale)}`}
          fileName={`${t('sa.reportTitle')} ${r.project.name}`} />
      </div>

      <h2>{t('project.tabs.analysis')}</h2>
      {ANALYSIS_FIELDS.map((f) => (
        <section key={f.name}>
          <h3 className="h4">{t(f.label)}</h3>
          <p className="kt-prewrap">{r.analysis[f.name] ?? '—'}</p>
        </section>
      ))}

      <h2>{t('project.tabs.requirements')}</h2>
      {r.requirements.length === 0 ? <EmptyState>{t('common.empty')}</EmptyState> : (
        <table className="table table-sm">
          <thead>
            <tr>
              <th>{t('sa.code')}</th><th>{t('sa.title')}</th><th>{t('project.type')}</th>
              <th>{t('sa.priority')}</th><th>{t('common.status')}</th><th>{t('sa.traceability')}</th>
            </tr>
          </thead>
          <tbody>
            {r.requirements.map((q) => (
              <tr key={q.id}>
                <td className="fw-semibold">{q.code}</td>
                <td>{q.title}{q.description && <div className="small text-body-secondary kt-prewrap">{q.description}</div>}</td>
                <td>{t(`enums.requirementType.${q.type}`)}</td>
                <td>{q.priority ? t(`enums.priority.${q.priority}`) : '—'}</td>
                <td>{t(`enums.requirementStatus.${q.status}`)}</td>
                <td>{q.userStories.join(', ') || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2>{t('project.tabs.userStories')}</h2>
      {r.userStories.length === 0 ? <EmptyState>{t('common.empty')}</EmptyState> : r.userStories.map((s) => (
        <section key={s.id} className="mb-3">
          <h3 className="h4">{s.code} — {s.title}</h3>
          <p className="mb-1">
            <strong>{t('sa.asA')}</strong> {s.asA}, <strong>{t('sa.iWant')}</strong> {s.iWant}
            {s.soThat && <>, <strong>{t('sa.soThat')}</strong> {s.soThat}</>}.
          </p>
          {s.acceptanceCriteria && <p className="small kt-prewrap mb-1">{s.acceptanceCriteria}</p>}
          <p className="small text-body-secondary">
            {t('common.status')}: {t(`enums.storyStatus.${s.status}`)}
            {s.storyPoints != null && ` · ${t('sa.storyPoints')}: ${s.storyPoints}`}
          </p>
        </section>
      ))}

      <h2>{t('project.tabs.diagrams')}</h2>
      {r.diagrams.length === 0 ? <EmptyState>{t('common.empty')}</EmptyState> : r.diagrams.map((d) => <DiagramPreview key={d.id} diagram={d} base={`${base(project)}/diagrams`} />)}
    </article>
  );
}

const only = (Component) =>
  function SoftwareOnly() {
    return <RequireType type="software"><Component /></RequireType>;
  };

export const SaOverview = Overview;
export const SaAnalysis = only(Analysis);
export const SaRequirements = only(Requirements);
export const SaUserStories = only(UserStories);
export const SaReport = only(Report);
