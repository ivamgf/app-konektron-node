// Diagramas de um projeto (Análise de Sistemas ou projeto de dados) com as versões em imagem (PNG/JPG)
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { diagramVersionsApi, resourceApi } from '../../api/endpoints.js';
import CollapsibleCard from '../../components/CollapsibleCard.jsx';
import { useCrumbLabel } from '../../components/Layout.jsx';
import ResourceManager from '../../components/ResourceManager.jsx';
import { EditForm, formatBytes, saveBlob } from '../../components/sections.jsx';
import { useToast } from '../../components/Toasts.jsx';
import { EmptyState, Loading, Modal } from '../../components/ui.jsx';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { formatDate, useAsync } from '../../lib/hooks.js';
import { useProject } from './ProjectLayout.jsx';
import { diagramConfig } from './resources.jsx';

export const VERSION_ACCEPT = '.png,.jpg,.jpeg,image/png,image/jpeg';
export const MAX_VERSION_MB = 10;
const VERSION_EXTENSIONS = ['png', 'jpg', 'jpeg'];

// Caminho dos diagramas na API conforme o tipo do projeto
export const diagramsBase = (project) =>
  `/projects/${project.id}/${project.type === 'software' ? 'system-analysis' : 'crisp-dm'}/diagrams`;

/** Confere extensão e tamanho antes de enviar (a API confere de novo, inclusive o conteúdo) */
export function checkVersionFile(file, t) {
  const ext = /\.([a-z0-9]+)$/i.exec(file?.name ?? '')?.[1]?.toLowerCase();
  if (!VERSION_EXTENSIONS.includes(ext)) return t('dg.onlyImages');
  if (file.size > MAX_VERSION_MB * 1024 * 1024) return t('dg.tooLarge', { mb: MAX_VERSION_MB });
  return null;
}

/** Imagem protegida: a API exige o token, então o arquivo vem como Blob e vira object URL */
export function AuthImage({ load, alt, className, cacheKey }) {
  // estado ligado à chave: trocar de imagem volta a "carregando" sem setState síncrono no efeito
  const [state, setState] = useState({ key: null, src: null, failed: false });
  const loadRef = useRef(load);
  useLayoutEffect(() => {
    loadRef.current = load;
  });
  useEffect(() => {
    let url;
    let cancelled = false;
    loadRef.current().then(
      (blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setState({ key: cacheKey, src: url, failed: false });
      },
      () => !cancelled && setState({ key: cacheKey, src: null, failed: true }),
    );
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [cacheKey]);
  const current = state.key === cacheKey ? state : { src: null, failed: false };
  if (current.failed) return <div className={`kt-dg-missing ${className ?? ''}`}><i className="bi bi-image" aria-hidden="true" /></div>;
  if (!current.src) return <div className={`kt-dg-missing ${className ?? ''}`}><span className="spinner-border spinner-border-sm" role="status" aria-label="…" /></div>;
  // arquivo aceito pelo servidor mas que o navegador não decodifica: mostra o marcador em vez do ícone quebrado
  return <img src={current.src} alt={alt} className={className}
    onError={() => setState({ key: cacheKey, src: null, failed: true })} />;
}

function UploadVersion({ api, onUploaded }) {
  const { t } = useI18n();
  const toast = useToast();
  const id = useId();
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [label, setLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);

  const choose = (f) => {
    if (!f) return;
    const problem = checkVersionFile(f, t);
    setError(problem);
    setFile(problem ? null : f);
  };
  const submit = async (e) => {
    e.preventDefault();
    if (!file) return setError(t('dg.chooseImage'));
    setBusy(true);
    try {
      const v = await api.upload(file, { label: label.trim() || undefined, notes: notes.trim() || undefined });
      toast.success(t('dg.uploaded', { label: v.label }));
      setFile(null);
      setLabel('');
      setNotes('');
      if (inputRef.current) inputRef.current.value = '';
      onUploaded(v);
    } catch (err) {
      toast.fromError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="mb-4">
      <div
        className={`kt-file-drop ${over ? 'is-over' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); choose(e.dataTransfer.files?.[0]); }}
      >
        <i className="bi bi-cloud-arrow-up fs-3 text-primary" aria-hidden="true" />
        <label htmlFor={`${id}-file`} className="btn btn-sm btn-outline-primary mt-1">
          {t('dg.chooseImage')}
        </label>
        <input ref={inputRef} id={`${id}-file`} type="file" accept={VERSION_ACCEPT} className="visually-hidden"
          aria-describedby={`${id}-help${error ? ` ${id}-err` : ''}`} onChange={(e) => choose(e.target.files?.[0])} />
        <div id={`${id}-help`} className="small text-body-secondary mt-1">{t('dg.uploadHelp', { mb: MAX_VERSION_MB })}</div>
        {file && <div className="small mt-1"><i className="bi bi-file-earmark-image me-1" aria-hidden="true" />{file.name} · {formatBytes(file.size)}</div>}
        {error && <div id={`${id}-err`} className="small text-danger mt-1" role="alert">{error}</div>}
      </div>
      <div className="row g-2 mt-1">
        <div className="col-sm-4">
          <label className="form-label small mb-1" htmlFor={`${id}-label`}>{t('dg.label')}</label>
          <input id={`${id}-label`} className="form-control form-control-sm" maxLength={40} value={label}
            placeholder={t('dg.labelPlaceholder')} onChange={(e) => setLabel(e.target.value)} />
        </div>
        <div className="col-sm-8">
          <label className="form-label small mb-1" htmlFor={`${id}-notes`}>{t('dg.notes')}</label>
          <input id={`${id}-notes`} className="form-control form-control-sm" maxLength={2000} value={notes}
            placeholder={t('dg.notesPlaceholder')} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </div>
      <button type="submit" className="btn btn-primary btn-sm mt-2" disabled={busy || !file}>
        <i className="bi bi-upload me-1" aria-hidden="true" />{busy ? t('common.saving') : t('dg.addVersion')}
      </button>
    </form>
  );
}

function EditVersionModal({ api, version, onClose, onSaved }) {
  const { t } = useI18n();
  const toast = useToast();
  const [label, setLabel] = useState(version.label);
  const [notes, setNotes] = useState(version.notes ?? '');
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      onSaved(await api.update(version.id, { label: label.trim(), notes: notes.trim() || null }));
      toast.success(t('common.saved'));
      onClose();
    } catch (err) {
      toast.fromError(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title={t('dg.editVersion')} onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>{t('common.cancel')}</button>
          <button type="submit" form="kt-dg-version" className="btn btn-primary" disabled={busy || !label.trim()}>{t('common.save')}</button>
        </>
      }>
      <form id="kt-dg-version" onSubmit={save} noValidate>
        <label className="form-label" htmlFor="kt-dg-v-label">{t('dg.label')}</label>
        <input id="kt-dg-v-label" className="form-control mb-3" maxLength={40} required value={label} onChange={(e) => setLabel(e.target.value)} />
        <label className="form-label" htmlFor="kt-dg-v-notes">{t('dg.notes')}</label>
        <textarea id="kt-dg-v-notes" className="form-control" rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </form>
    </Modal>
  );
}

// Visualizador: imagem grande, com a anterior/próxima versão
function Viewer({ api, versions, index, title, onIndex, onClose }) {
  const { t, locale } = useI18n();
  const v = versions[index];
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowLeft' && index < versions.length - 1) onIndex(index + 1);
      if (e.key === 'ArrowRight' && index > 0) onIndex(index - 1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [index, versions.length, onIndex]);
  return (
    <Modal title={`${title} — ${v.label}`} onClose={onClose} size="modal-xl"
      footer={
        <>
          <button type="button" className="btn btn-outline-secondary me-auto" disabled={index >= versions.length - 1} onClick={() => onIndex(index + 1)}>
            <i className="bi bi-chevron-left me-1" aria-hidden="true" />{t('dg.older')}
          </button>
          <button type="button" className="btn btn-outline-secondary" disabled={index <= 0} onClick={() => onIndex(index - 1)}>
            {t('dg.newer')}<i className="bi bi-chevron-right ms-1" aria-hidden="true" />
          </button>
        </>
      }>
      <div className="kt-dg-viewer">
        <AuthImage load={() => api.image(v.id)} cacheKey={v.id} alt={t('dg.imageAlt', { title, label: v.label })} className="img-fluid" />
      </div>
      <p className="small text-body-secondary mt-2 mb-0">
        {v.fileName} · {formatBytes(v.fileSize)}{v.width && ` · ${v.width}×${v.height}px`} · {formatDate(v.createdAt, locale)}
      </p>
      {v.notes && <p className="kt-prewrap mt-1 mb-0">{v.notes}</p>}
    </Modal>
  );
}

export function DiagramVersions({ base, diagram }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const api = useMemo(() => diagramVersionsApi(base, diagram.id), [base, diagram.id]);
  const list = useAsync(() => api.list(), [base, diagram.id]);
  const [viewing, setViewing] = useState(null);
  const [editing, setEditing] = useState(null);
  const versions = list.data ?? [];

  const download = async (v) => {
    try {
      saveBlob(await api.image(v.id), v.fileName);
    } catch (err) {
      toast.fromError(err);
    }
  };
  const remove = async (v) => {
    if (!window.confirm(t('common.confirmDelete', { name: v.label }))) return;
    try {
      await api.remove(v.id);
      toast.success(t('common.deleted'));
      list.reload();
    } catch (err) {
      toast.fromError(err);
    }
  };

  return (
    <CollapsibleCard id="dg-versions" title={t('dg.versions', { count: versions.length })} as="h4">
      <UploadVersion api={api} onUploaded={() => list.reload()} />
      {list.loading && !list.data ? <Loading small /> : versions.length === 0 ? (
        <EmptyState>{t('dg.noVersions')}</EmptyState>
      ) : (
        <ol className="kt-dg-versions" aria-label={t('dg.versionList')}>
          {versions.map((v, i) => (
            <li key={v.id} className={`kt-dg-version ${i === 0 ? 'is-latest' : ''}`}>
              <button type="button" className="kt-dg-thumb" onClick={() => setViewing(i)} aria-label={t('dg.view', { label: v.label })}>
                <AuthImage load={() => api.image(v.id)} cacheKey={v.id} alt="" />
              </button>
              <div className="kt-dg-version-body">
                <div className="d-flex flex-wrap align-items-center gap-2">
                  <strong>{v.label}</strong>
                  {i === 0 && <span className="badge text-bg-primary">{t('dg.latest')}</span>}
                  <span className="small text-body-secondary">{formatDate(v.createdAt, locale)}</span>
                </div>
                <div className="small text-body-secondary text-break">
                  {v.fileName} · {formatBytes(v.fileSize)}{v.width && ` · ${v.width}×${v.height}px`}
                </div>
                {v.notes && <p className="small kt-prewrap mb-1">{v.notes}</p>}
                <div className="d-flex gap-1">
                  <button type="button" className="btn btn-sm btn-link px-1" onClick={() => setViewing(i)}>
                    <i className="bi bi-arrows-fullscreen me-1" aria-hidden="true" />{t('dg.open')}
                  </button>
                  <button type="button" className="btn btn-sm btn-link px-1" onClick={() => download(v)}>
                    <i className="bi bi-download me-1" aria-hidden="true" />{t('files.download')}
                  </button>
                  <button type="button" className="btn btn-sm btn-link px-1" onClick={() => setEditing(v)}
                    aria-label={`${t('common.edit')} ${v.label}`}>
                    <i className="bi bi-pencil" aria-hidden="true" />
                  </button>
                  <button type="button" className="btn btn-sm btn-link px-1 text-danger" onClick={() => remove(v)}
                    aria-label={`${t('common.delete')} ${v.label}`}>
                    <i className="bi bi-trash" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
      {viewing != null && versions[viewing] && (
        <Viewer api={api} versions={versions} index={viewing} title={diagram.title} onIndex={setViewing} onClose={() => setViewing(null)} />
      )}
      {editing && <EditVersionModal api={api} version={editing} onClose={() => setEditing(null)} onSaved={() => list.reload()} />}
    </CollapsibleCard>
  );
}

export function DiagramList() {
  const { t } = useI18n();
  const { project } = useProject();
  const navigate = useNavigate();
  const base = diagramsBase(project);
  const config = diagramConfig(t, project.type);
  return (
    <>
      <p className="small text-body-secondary"><i className="bi bi-images me-1" aria-hidden="true" />{t('dg.lead')}</p>
      <ResourceManager
        path={base}
        {...config}
        columns={[
          ...config.columns,
          {
            key: 'versionCount',
            label: 'dg.versionsColumn',
            render: (r) => (r.versionCount ? <span className="badge text-bg-light border">{r.latestVersion?.label} · {r.versionCount}</span> : '—'),
          },
        ]}
        rowLink={(r) => `/projects/${project.id}/diagrams/${r.id}`}
        afterCreate={(row) => navigate(`/projects/${project.id}/diagrams/${row.id}`)}
      />
    </>
  );
}

export function DiagramDetail() {
  const { t } = useI18n();
  const { project } = useProject();
  const { diagramId } = useParams();
  const base = diagramsBase(project);
  const api = useMemo(() => resourceApi(base), [base]);
  const item = useAsync(() => api.get(diagramId), [base, diagramId]);
  useCrumbLabel('diagram', item.data?.title);
  if (item.loading && !item.data) return <Loading small />;
  if (!item.data) return <EmptyState>{t('common.empty')}</EmptyState>;
  const d = item.data;
  const config = diagramConfig(t, project.type);
  return (
    <article>
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div>
          <h3 className="h2 mb-1">{d.title}</h3>
          <span className="badge text-bg-light border">{t(`enums.diagramType.${d.type}`)}</span>
          {d.url && <a href={d.url} target="_blank" rel="noopener noreferrer" className="small ms-2">{t('sa.url')} <i className="bi bi-box-arrow-up-right" aria-hidden="true" /></a>}
        </div>
        <Link to={`/projects/${project.id}/diagrams`} className="btn btn-sm btn-outline-secondary">
          <i className="bi bi-arrow-left me-1" aria-hidden="true" />{t('project.tabs.diagrams')}
        </Link>
      </div>
      <div className="row g-4">
        <div className="col-xxl-7">
          <DiagramVersions base={base} diagram={d} />
        </div>
        <div className="col-xxl-5">
          <CollapsibleCard id="dg-diagram" title={t('dg.details')} as="h4">
            <EditForm fields={config.fields} initial={d} onSave={(body) => api.update(d.id, body)} onSaved={item.setData} />
          </CollapsibleCard>
        </div>
      </div>
    </article>
  );
}

/** Última versão do diagrama no relatório (imagem) */
export function LatestVersionImage({ base, diagram }) {
  const { t } = useI18n();
  const v = diagram.latestVersion;
  if (!v) return null;
  return (
    <figure className="mb-2">
      <AuthImage load={() => diagramVersionsApi(base, diagram.id).image(v.id)} cacheKey={v.id}
        alt={t('dg.imageAlt', { title: diagram.title, label: v.label })} className="img-fluid border kt-dg-report-img" />
      <figcaption className="small text-body-secondary">{t('dg.figure', { label: v.label })}</figcaption>
    </figure>
  );
}
