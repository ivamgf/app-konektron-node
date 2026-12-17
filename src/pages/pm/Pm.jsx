// Gestão de projetos: quadros Kanban próprios (criados no Standard e no Master), ligados a um projeto de
// análise ou de dados. Tarefas com estimativa, prioridade e anexos; compartilhamento (contas Free entram
// como convidadas); Scrum Poker para a equipe estimar junto.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useOutletContext, useParams } from 'react-router';
import { pmApi, projectsApi } from '../../api/endpoints.js';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { enumOptions, FieldGrid, toFormValues, toPayload } from '../../components/forms.jsx';
import { useCrumbLabel } from '../../components/Layout.jsx';
import { EstimateChip } from '../../components/PokerCard.jsx';
import { formatBytes, saveBlob } from '../../components/sections.jsx';
import { useToast } from '../../components/Toasts.jsx';
import { ContentCard, EmptyState, Loading, Modal, Pagination } from '../../components/ui.jsx';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import {
  ATTACHMENT_MAX_MB, COLUMN_KINDS, ESTIMATION_METHODS, estimateCards, sumPoints, TASK_PRIORITIES,
} from '../../lib/estimation.js';
import { formatDate, useAsync, useSubmit } from '../../lib/hooks.js';
import { PmPoker, PmPokerRoom } from './Poker.jsx';

export { PmPoker, PmPokerRoom };

const PRIORITY_CLASS = { low: 'text-bg-light border', medium: 'text-bg-info', high: 'text-bg-warning', urgent: 'text-bg-danger' };
const SOURCE_ICON = { kanban_card: 'kanban', user_story: 'person-lines-fill', requirement: 'list-check', scrum_item: 'arrow-repeat' };
const today = () => new Date().toISOString().slice(0, 10);
export const personName = (p) => p?.fullName || p?.email || '—';

export const usePm = () => useOutletContext();

// Aplica um movimento no quadro local (resposta imediata; a API devolve o quadro oficial)
/** Campos da tarefa sugeridos por uma história de usuário ou requisito do projeto ligado */
export function taskFromWorkItem(t, method, type, item) {
  if (!item) return {};
  const title = `${item.code} — ${item.title}`.slice(0, 200);
  if (type === 'requirement') return { title, description: item.description || '' };
  const story = [
    item.asA && `${t('sa.asA')} ${item.asA}`,
    item.iWant && `${t('sa.iWant').toLowerCase()} ${item.iWant}`,
    item.soThat && `${t('sa.soThat').toLowerCase()} ${item.soThat}`,
  ].filter(Boolean).join(', ');
  const description = [story && `${story}.`, item.acceptanceCriteria && `${t('pm.task.criteria')}:\n${item.acceptanceCriteria}`]
    .filter(Boolean).join('\n\n');
  const points = item.storyPoints == null ? '' : String(item.storyPoints);
  return { title, description, estimate: estimateCards(method).includes(points) ? points : '' };
}

/** Preenche só os campos vazios (nunca apaga o que a pessoa escreveu) */
export function fillEmpty(values, suggested) {
  const next = { ...values };
  let changed = false;
  for (const [k, v] of Object.entries(suggested)) {
    if (v && (next[k] === '' || next[k] == null)) {
      next[k] = v;
      changed = true;
    }
  }
  return changed ? next : values;
}

/** Opções "US1 — título (2 tarefas)", garantindo o item já ligado mesmo antes de a lista chegar */
function workItemOptions(t, rows, current) {
  const list = current && !rows.some((r) => r.id === current.id) ? [current, ...rows] : rows;
  return list.map((r) => ({
    value: r.id,
    label: `${r.code} — ${r.title}${r.taskCount ? ` (${t('pm.task.taskCount', { count: r.taskCount })})` : ''}`,
  }));
}

function WorkItemPreview({ type, item }) {
  const { t } = useI18n();
  if (!item || (!item.asA && !item.description)) return null;
  return (
    <div className="kt-pm-workitem-preview">
      <p className="fw-semibold mb-1">
        <i className={`bi bi-${SOURCE_ICON[type]} me-1`} aria-hidden="true" />{item.code} — {item.title}
      </p>
      {type === 'user_story' ? (
        <dl className="mb-0">
          {['asA', 'iWant', 'soThat'].filter((k) => item[k]).map((k) => (
            <div key={k}><dt>{t(`sa.${k}`)}</dt><dd>{item[k]}</dd></div>
          ))}
          {item.acceptanceCriteria && <div><dt>{t('pm.task.criteria')}</dt><dd className="kt-pre">{item.acceptanceCriteria}</dd></div>}
        </dl>
      ) : (
        <p className="mb-0 kt-pre">{item.description}</p>
      )}
    </div>
  );
}

export function moveTaskLocally(view, taskId, columnId, position) {
  let moving;
  const columns = view.columns.map((c) => {
    const tasks = c.tasks.filter((t) => {
      if (t.id !== taskId) return true;
      moving = t;
      return false;
    });
    return { ...c, tasks };
  });
  if (!moving) return view;
  return {
    ...view,
    columns: columns.map((c) => {
      if (c.id !== columnId) return c;
      const tasks = [...c.tasks];
      tasks.splice(Math.min(position, tasks.length), 0, { ...moving, columnId });
      return { ...c, tasks };
    }),
  };
}

// ---------------------------------------------------------------- formulário do quadro

function useLinkableProjects() {
  // projetos que posso ligar: os meus e os compartilhados comigo
  return useAsync(() => projectsApi.list({ pageSize: 100 }), []);
}

function boardFields(t, projects) {
  return [
    { name: 'name', label: 'pm.boardName', required: true, maxLength: 200, col: 'col-md-8' },
    { name: 'estimationMethod', label: 'pm.method', type: 'select', required: true, col: 'col-md-4',
      options: enumOptions(t, 'estimationMethod', ESTIMATION_METHODS), default: 'fibonacci' },
    { name: 'description', label: 'project.description', type: 'textarea', maxLength: 10000, rows: 3 },
    { name: 'projectId', label: 'pm.linkedProject', type: 'select', help: 'pm.linkedProjectHelp', col: 'col-md-8',
      options: projects.map((p) => ({ value: p.id, label: `${p.name} · ${t(`project.types.${p.type}`)}` })) },
    { name: 'attachmentMaxMb', label: 'pm.attachmentMaxMb', type: 'integer', min: 1, max: ATTACHMENT_MAX_MB, required: true,
      default: '10', help: 'pm.attachmentMaxMbHelp', col: 'col-md-4' },
  ];
}

function CreateBoardModal({ onClose }) {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const toast = useToast();
  const projects = useLinkableProjects();
  const fields = boardFields(t, projects.data?.data ?? []);
  const [values, setValues] = useState(() => toFormValues(fields, {}));
  const { submit, busy, errors } = useSubmit((body) => pmApi.create({ ...body, locale }), {
    onSuccess: (board) => {
      toast.success(board.imported ? t('pm.createdImported', { count: board.imported }) : t('pm.created'));
      onClose();
      navigate(`/pm/${board.id}`);
    },
  });
  return (
    <Modal title={t('pm.newBoard')} onClose={onClose} size="modal-lg"
      footer={
        <>
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>{t('common.cancel')}</button>
          <button type="submit" form="kt-pm-create" className="btn btn-primary" disabled={busy}>{busy ? t('common.saving') : t('pm.create')}</button>
        </>
      }>
      <form id="kt-pm-create" noValidate onSubmit={(e) => { e.preventDefault(); submit(toPayload(fields, values, t)); }}>
        <FieldGrid fields={fields} values={values} errors={errors} onChange={(n, v) => setValues((s) => ({ ...s, [n]: v }))} />
        <p className="small text-body-secondary mb-0">{t('pm.defaultColumnsNote')}</p>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------- lista de quadros

export function PmList() {
  const { t } = useI18n();
  const [scope, setScope] = useState('all');
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const list = useAsync(() => pmApi.list({ scope, page, pageSize: 12 }), [scope, page]);
  const data = list.data;
  return (
    <div className="container-xl px-3 mt-3">
      <ContentCard icon="kanban-fill" as="h1" title={t('pm.title')}
        actions={data?.canCreate && (
          <button type="button" className="btn btn-accent fw-bold" onClick={() => setCreating(true)}>
            <i className="bi bi-plus-lg me-1" aria-hidden="true" />{t('pm.newBoard')}
          </button>
        )}>
        <p className="text-body-secondary">{t('pm.lead')}</p>
        {data && !data.canCreate && (
          <div className="alert alert-info d-flex flex-wrap align-items-center gap-2" role="note">
            <i className="bi bi-info-circle" aria-hidden="true" />
            <span className="flex-grow-1">{t('pm.freeNote')}</span>
            <Link to="/plans" className="btn btn-sm btn-primary">{t('billing.seePlans')}</Link>
          </div>
        )}
        <div className="kt-segmented mb-3" role="group" aria-label={t('pm.scopeLabel')}>
          {['all', 'owned', 'shared'].map((s) => (
            <button key={s} type="button" className={`btn btn-sm ${scope === s ? 'active' : ''}`} aria-pressed={scope === s}
              onClick={() => { setScope(s); setPage(1); }}>
              {t(`pm.scope.${s}`)}
            </button>
          ))}
        </div>
        {list.loading && !data ? <Loading /> : !data?.data.length ? (
          <EmptyState>{t(scope === 'shared' ? 'pm.emptyShared' : 'pm.empty')}</EmptyState>
        ) : (
          <ul className="row g-3 list-unstyled mb-3">
            {data.data.map((b) => {
              const pct = b.taskCount ? Math.round((b.doneCount / b.taskCount) * 100) : 0;
              return (
                <li key={b.id} className="col-md-6 col-xl-4">
                  <article className="card h-100 kt-pm-tile">
                    <div className="card-body">
                      <h2 className="h4 mb-1"><Link to={`/pm/${b.id}`} className="stretched-link text-decoration-none">{b.name}</Link></h2>
                      <div className="d-flex flex-wrap gap-1 mb-2">
                        <span className="badge text-bg-light border">{t(`enums.estimationMethod.${b.estimationMethod}`)}</span>
                        <span className={`badge ${b.access === 'owner' ? 'text-bg-primary' : 'text-bg-secondary'}`}>{t(`pm.access.${b.access}`)}</span>
                        {b.readOnlyReason === 'owner-plan' && <span className="badge text-bg-warning">{t('pm.readOnly')}</span>}
                      </div>
                      {b.project && (
                        <p className="small mb-1">
                          <i className={`bi bi-${b.project.type === 'software' ? 'diagram-3' : 'bar-chart-steps'} me-1`} aria-hidden="true" />
                          {b.project.name}
                        </p>
                      )}
                      {b.ownerEmail && <p className="small text-body-secondary mb-1">{t('share.sharedBy', { email: b.ownerEmail })}</p>}
                      <div className="progress mt-2" role="progressbar" aria-label={t('pm.progress')} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} style={{ height: 6 }}>
                        <div className="progress-bar bg-success" style={{ width: `${pct}%` }} />
                      </div>
                      <p className="small text-body-secondary mt-1 mb-0">{t('pm.doneOf', { done: b.doneCount, total: b.taskCount })}</p>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        )}
        {data && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />}
      </ContentCard>
      {creating && <CreateBoardModal onClose={() => setCreating(false)} />}
    </div>
  );
}

// ---------------------------------------------------------------- layout do quadro

export function PmLayout() {
  const { t } = useI18n();
  const { boardId } = useParams();
  const view = useAsync(() => pmApi.board(boardId), [boardId]);
  const [sharing, setSharing] = useState(false);
  const toast = useToast();
  useCrumbLabel('pmBoard', view.data?.board.name);
  const imported = view.data?.imported;
  useEffect(() => {
    if (imported) toast.success(t('pm.syncedFromKanban', { count: imported }));
  }, [imported, toast, t]);
  if (view.loading && !view.data) return <Loading />;
  if (!view.data) return <div className="container-xl px-3 mt-3"><EmptyState>{t('pm.notFound')}</EmptyState></div>;
  const v = view.data;
  const b = v.board;
  const base = `/pm/${b.id}`;
  const tabs = [
    ['', 'board', 'kanban'],
    ['poker', 'poker', 'suit-spade'],
    ...(v.canManage ? [['settings', 'settings', 'gear']] : []),
  ];
  return (
    <div className="container-xl px-3 mt-3">
      <ContentCard icon="kanban-fill" as="h1" title={b.name}
        actions={
          <button type="button" className="btn btn-sm btn-outline-light" onClick={() => setSharing(true)}
            aria-label={t('pm.share.title')} title={t('pm.share.title')} aria-haspopup="dialog">
            <i className="bi bi-people" aria-hidden="true" />
          </button>
        }
        footer={[
          t('sections.project-management.name'),
          t(`enums.estimationMethod.${b.estimationMethod}`),
          t('pm.attachmentLimit', { mb: b.attachmentMaxMb }),
          v.access !== 'owner' && b.ownerEmail && t('share.sharedBy', { email: b.ownerEmail }),
        ].filter(Boolean).join(' · ')}>
        {b.description && <p className="text-body-secondary kt-prewrap">{b.description}</p>}
        {v.project ? (
          <p className="small">
            <i className="bi bi-link-45deg me-1" aria-hidden="true" />{t('pm.linkedTo')}{' '}
            <Link to={`/projects/${v.project.id}`}>{v.project.name}</Link>
            <span className="text-body-secondary"> · {t(`project.types.${v.project.type}`)} · {t('pm.autoSyncNote')}</span>
          </p>
        ) : b.projectId ? null : (
          v.canManage && <p className="small text-body-secondary"><i className="bi bi-link me-1" aria-hidden="true" />{t('pm.noProject')}</p>
        )}
        {v.readOnlyReason && (
          <div className="alert alert-warning py-2 small" role="status">
            <i className="bi bi-eye me-1" aria-hidden="true" />{t(`pm.readOnlyReason.${v.readOnlyReason}`)}
          </div>
        )}
        <ul className="nav nav-underline kt-tabs mb-4">
          {tabs.map(([path, key, icon]) => (
            <li className="nav-item" key={key}>
              <NavLink to={path ? `${base}/${path}` : base} end={!path} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <i className={`bi bi-${icon} me-1`} aria-hidden="true" />{t(`pm.nav.${key}`)}
              </NavLink>
            </li>
          ))}
        </ul>
        <Outlet context={{ view: v, reload: view.reload, setView: view.setData }} />
      </ContentCard>
      {sharing && <ShareBoardModal view={v} onClose={() => setSharing(false)} onChanged={view.reload} />}
    </div>
  );
}

// ---------------------------------------------------------------- compartilhamento

function RoleSelect({ id, value, onChange, disabled }) {
  const { t } = useI18n();
  return (
    <select id={id} className="form-select form-select-sm" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
      {['editor', 'viewer'].map((r) => <option key={r} value={r}>{t(`pm.access.${r}`)}</option>)}
    </select>
  );
}

function ShareBoardModal({ view, onClose, onChanged }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const boardId = view.board.id;
  const people = useAsync(() => pmApi.members(boardId), [boardId]);
  const [form, setForm] = useState({ email: '', role: 'editor' });
  const [busyId, setBusyId] = useState(null);
  const invite = useSubmit((body) => pmApi.addMember(boardId, body), {
    onSuccess: (m) => {
      toast.success(t('share.invited', { email: m.email }));
      setForm((f) => ({ ...f, email: '' }));
      people.reload();
      onChanged();
    },
  });
  const run = async (id, action, message, after) => {
    setBusyId(id);
    try {
      await action();
      if (message) toast.success(message);
      if (after) after();
      else {
        people.reload();
        onChanged();
      }
    } catch (err) {
      toast.fromError(err);
    } finally {
      setBusyId(null);
    }
  };
  const data = people.data;
  return (
    <Modal title={t('pm.share.title')} onClose={onClose} size="modal-lg"
      footer={<button type="button" className="btn btn-outline-secondary" onClick={onClose}>{t('common.close')}</button>}>
      <p className="small text-body-secondary">{t('pm.share.lead')}</p>
      {view.canManage && (
        <form className="row g-2 align-items-end mb-4" noValidate onSubmit={(e) => { e.preventDefault(); invite.submit(form); }}>
          <div className="col-sm-6">
            <label className="form-label small mb-1" htmlFor="kt-pm-share-email">{t('share.email')}</label>
            <input id="kt-pm-share-email" type="email" autoComplete="off" required aria-required="true"
              className={`form-control form-control-sm ${invite.errors.email ? 'is-invalid' : ''}`}
              value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
            {invite.errors.email && <div className="invalid-feedback">{invite.errors.email}</div>}
          </div>
          <div className="col-sm-3">
            <label className="form-label small mb-1" htmlFor="kt-pm-share-role">{t('share.accessLabel')}</label>
            <RoleSelect id="kt-pm-share-role" value={form.role} onChange={(role) => setForm((f) => ({ ...f, role }))} />
          </div>
          <div className="col-sm-3 d-grid">
            <button type="submit" className="btn btn-sm btn-primary" disabled={invite.busy || !form.email.trim()}>
              <i className="bi bi-person-plus me-1" aria-hidden="true" />{t('share.invite')}
            </button>
          </div>
          <div className="col-12 form-text">{t('pm.share.freeNote')}</div>
        </form>
      )}
      {!data ? <Loading small /> : (
        <ul className="list-group">
          <li className="list-group-item d-flex flex-wrap align-items-center gap-2">
            <i className="bi bi-person-badge" aria-hidden="true" />
            <span className="flex-grow-1">{personName(data.owner)}{data.owner?.fullName && <span className="text-body-secondary small ms-1">{data.owner.email}</span>}</span>
            <span className="badge text-bg-primary">{t('pm.access.owner')}</span>
            <span className="badge text-bg-light">{t(`plans.${data.owner?.plan}`)}</span>
          </li>
          {data.members.map((m) => {
            const self = m.userId === user?.id;
            return (
              <li key={m.id} className="list-group-item d-flex flex-wrap align-items-center gap-2">
                <i className="bi bi-person" aria-hidden="true" />
                <span className="flex-grow-1 text-break">{personName(m)}{m.fullName && <span className="text-body-secondary small ms-1">{m.email}</span>}</span>
                <span className="badge text-bg-light">{t(`plans.${m.plan}`)}</span>
                {view.canManage ? (
                  <>
                    <div style={{ minWidth: 150 }}>
                      <label className="visually-hidden" htmlFor={`kt-pm-role-${m.id}`}>{t('share.accessFor', { email: m.email })}</label>
                      <RoleSelect id={`kt-pm-role-${m.id}`} value={m.role} disabled={busyId === m.id}
                        onChange={(role) => run(m.id, () => pmApi.updateMember(boardId, m.id, role), t('common.saved'))} />
                    </div>
                    <button type="button" className="btn btn-sm btn-outline-danger" disabled={busyId === m.id}
                      aria-label={t('share.remove', { email: m.email })} title={t('share.remove', { email: m.email })}
                      onClick={() => window.confirm(t('share.confirmRemove', { email: m.email })) &&
                        run(m.id, () => pmApi.removeMember(boardId, m.id), t('share.removed'))}>
                      <i className="bi bi-person-dash" aria-hidden="true" />
                    </button>
                  </>
                ) : (
                  <span className="badge text-bg-secondary">{t(`pm.access.${m.role}`)}</span>
                )}
                {self && !view.canManage && (
                  <button type="button" className="btn btn-sm btn-outline-danger" disabled={busyId === m.id}
                    onClick={() => window.confirm(t('pm.share.confirmLeave', { name: view.board.name })) &&
                      run(m.id, () => pmApi.removeMember(boardId, m.id), t('share.left'), () => navigate('/pm'))}>
                    <i className="bi bi-box-arrow-right me-1" aria-hidden="true" />{t('share.leave')}
                  </button>
                )}
              </li>
            );
          })}
          {data.members.length === 0 && <li className="list-group-item text-body-secondary small">{t('share.empty')}</li>}
        </ul>
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------- colunas

function ColumnModal({ boardId, column, onClose, onSaved }) {
  const { t } = useI18n();
  const fields = [
    { name: 'name', label: 'kb.columnName', required: true, maxLength: 60, col: 'col-md-6' },
    { name: 'kind', label: 'pm.columnKind', type: 'select', required: true, default: 'custom', help: 'pm.columnKindHelp', col: 'col-md-3',
      options: enumOptions(t, 'columnKind', COLUMN_KINDS) },
    { name: 'wipLimit', label: 'kb.wipLimit', type: 'integer', min: 1, max: 999, help: 'kb.wipHelp', col: 'col-md-3' },
  ];
  const [values, setValues] = useState(() => toFormValues(fields, column ?? {}));
  const { submit, busy, errors } = useSubmit(
    (body) => (column ? pmApi.updateColumn(boardId, column.id, body) : pmApi.createColumn(boardId, body)),
    { onSuccess: onSaved },
  );
  return (
    <Modal title={t(column ? 'kb.editColumn' : 'kb.newColumn')} onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>{t('common.cancel')}</button>
          <button type="submit" form="kt-pm-column" className="btn btn-primary" disabled={busy}>{busy ? t('common.saving') : t('common.save')}</button>
        </>
      }>
      <form id="kt-pm-column" noValidate onSubmit={(e) => { e.preventDefault(); submit(toPayload(fields, values, t)); }}>
        <FieldGrid fields={fields} values={values} errors={errors} onChange={(n, v) => setValues((s) => ({ ...s, [n]: v }))} />
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------- anexos

function Attachments({ view, task }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const id = useId();
  const inputRef = useRef(null);
  const boardId = view.board.id;
  const limit = view.board.attachmentMaxMb;
  const list = useAsync(() => pmApi.attachments(boardId, task.id), [boardId, task.id]);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);

  const upload = async (files) => {
    const chosen = [...(files ?? [])];
    if (!chosen.length) return;
    const tooBig = chosen.filter((f) => f.size > limit * 1024 * 1024);
    if (tooBig.length) toast.error(t('pm.attach.tooLarge', { name: tooBig.map((f) => f.name).join(', '), mb: limit }));
    const ok = chosen.filter((f) => f.size <= limit * 1024 * 1024);
    if (!ok.length) return;
    setBusy(true);
    try {
      for (const f of ok) await pmApi.attach(boardId, task.id, f);
      toast.success(t('pm.attach.sent', { count: ok.length }));
    } catch (err) {
      toast.fromError(err);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
      list.reload();
    }
  };
  const download = async (a) => {
    try {
      saveBlob(await pmApi.attachment(boardId, task.id, a.id), a.fileName);
    } catch (err) {
      toast.fromError(err);
    }
  };
  const remove = async (a) => {
    if (!window.confirm(t('common.confirmDelete', { name: a.fileName }))) return;
    try {
      await pmApi.removeAttachment(boardId, task.id, a.id);
      toast.success(t('common.deleted'));
      list.reload();
    } catch (err) {
      toast.fromError(err);
    }
  };
  const items = list.data ?? [];
  return (
    <section aria-labelledby={`${id}-title`} className="mt-3">
      <h3 id={`${id}-title`} className="h5"><i className="bi bi-paperclip me-1" aria-hidden="true" />{t('pm.attach.title', { count: items.length })}</h3>
      {view.canEdit && (
        <div className={`kt-file-drop py-2 mb-2 ${over ? 'is-over' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); upload(e.dataTransfer.files); }}>
          <label htmlFor={`${id}-file`} className="btn btn-sm btn-outline-primary">
            <i className="bi bi-upload me-1" aria-hidden="true" />{busy ? t('files.sending') : t('pm.attach.choose')}
          </label>
          <input ref={inputRef} id={`${id}-file`} type="file" multiple className="visually-hidden" disabled={busy}
            aria-describedby={`${id}-help`} onChange={(e) => upload(e.target.files)} />
          <div id={`${id}-help`} className="small text-body-secondary mt-1">{t('pm.attach.help', { mb: limit })}</div>
        </div>
      )}
      {list.loading && !list.data ? <Loading small /> : items.length === 0 ? (
        <p className="small text-body-secondary mb-0">{t('pm.attach.none')}</p>
      ) : (
        <ul className="list-group list-group-flush">
          {items.map((a) => (
            <li key={a.id} className="list-group-item px-0 d-flex flex-wrap align-items-center gap-2">
              <i className="bi bi-file-earmark" aria-hidden="true" />
              <span className="flex-grow-1 text-break">
                {a.fileName}
                <span className="small text-body-secondary ms-2">{formatBytes(a.fileSize)} · {formatDate(a.createdAt, locale)}</span>
              </span>
              <button type="button" className="btn btn-sm btn-link px-1" onClick={() => download(a)} aria-label={`${t('files.download')} ${a.fileName}`}>
                <i className="bi bi-download" aria-hidden="true" />
              </button>
              {view.canEdit && (
                <button type="button" className="btn btn-sm btn-link px-1 text-danger" onClick={() => remove(a)} aria-label={`${t('common.delete')} ${a.fileName}`}>
                  <i className="bi bi-trash" aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- tarefas

function TaskModal({ view, task, columnId, preset, onClose, onSaved, onDelete }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const toast = useToast();
  const boardId = view.board.id;
  const people = [view.people.owner, ...view.people.members].filter(Boolean);
  const readOnly = !view.canEdit;
  const fields = [
    { name: 'title', label: 'sa.title', required: true, maxLength: 200 },
    { name: 'description', label: 'project.description', type: 'textarea', maxLength: 20000, rows: 5 },
    { name: 'columnId', label: 'kb.column', type: 'select', required: true, col: 'col-md-4',
      options: view.columns.map((c) => ({ value: c.id, label: c.name })) },
    { name: 'priority', label: 'sa.priority', type: 'select', col: 'col-md-4', options: enumOptions(t, 'cardPriority', TASK_PRIORITIES) },
    { name: 'estimate', label: 'pm.task.estimate', type: 'select', col: 'col-md-4', help: 'pm.task.estimateHelp',
      options: estimateCards(view.deck.method).map((c) => ({ value: c, label: c === '1/2' ? '½' : c })) },
    { name: 'dueDate', label: 'kb.dueDate', type: 'date', col: 'col-md-6' },
    { name: 'assigneeId', label: 'kb.assignee', type: 'select', col: 'col-md-6',
      options: people.map((p) => ({ value: p.userId, label: personName(p) })) },
    // quem só lê vê os campos desabilitados (fieldset) e sem a ajuda da IA
  ].map((f) => (readOnly ? { ...f, ai: false } : f));

  // história de usuário / requisito do projeto ligado que a tarefa desenvolve
  const linkable = Boolean(view.project) || Boolean(task?.userStoryId || task?.requirementId);
  const sources = useAsync(() => (view.project ? pmApi.sources(boardId) : Promise.resolve(null)), [boardId, view.project?.id]);
  const stories = sources.data?.userStories ?? [];
  const requirements = sources.data?.requirements ?? [];
  const linkFields = linkable ? [
    { name: 'userStoryId', label: 'pm.task.userStory', type: 'select', col: 'col-md-6',
      options: workItemOptions(t, stories, task?.userStory ?? (preset?.type === 'user_story' ? preset.item : null)) },
    { name: 'requirementId', label: 'pm.task.requirement', type: 'select', col: 'col-md-6',
      options: workItemOptions(t, requirements, task?.requirement ?? (preset?.type === 'requirement' ? preset.item : null)) },
  ] : [];
  const [values, setValues] = useState(() => {
    const base = toFormValues([...linkFields, ...fields], task ?? { columnId });
    if (task || !preset) return base;
    const field = preset.type === 'user_story' ? 'userStoryId' : 'requirementId';
    return fillEmpty({ ...base, [field]: preset.item.id }, taskFromWorkItem(t, view.deck.method, preset.type, preset.item));
  });
  const [filledFrom, setFilledFrom] = useState(!task && preset ? preset.item.code : null);
  const onChange = (name, value) => {
    const type = { userStoryId: 'user_story', requirementId: 'requirement' }[name];
    const item = type && (type === 'user_story' ? stories : requirements).find((r) => r.id === value);
    setValues((v) => {
      const next = { ...v, [name]: value };
      if (!item) return next;
      const filled = fillEmpty(next, taskFromWorkItem(t, view.deck.method, type, item));
      if (filled !== next) setFilledFrom(item.code);
      return filled;
    });
  };
  const story = stories.find((r) => r.id === values.userStoryId);
  const requirement = requirements.find((r) => r.id === values.requirementId);

  const { submit, busy, errors } = useSubmit(async ({ columnId: target, ...body }) => {
    if (!task) return pmApi.createTask(boardId, { ...body, columnId: target });
    await pmApi.updateTask(boardId, task.id, body);
    if (target && target !== task.columnId) await pmApi.moveTask(boardId, task.id, target, Number.MAX_SAFE_INTEGER);
    return null;
  }, { onSuccess: onSaved });

  const estimateInPoker = async () => {
    try {
      const table = await pmApi.createPoker(boardId, { taskId: task.id });
      onClose();
      navigate(`/pm/${boardId}/poker/${table.session.id}`);
    } catch (err) {
      toast.fromError(err);
    }
  };

  return (
    <Modal
      title={task ? `#${task.number} · ${t(readOnly ? 'pm.task.view' : 'pm.task.edit')}` : preset ? t('pm.task.newFor', { code: preset.item.code }) : t('pm.task.new')}
      onClose={onClose}
      size="modal-lg"
      footer={
        <>
          {task && view.canEdit && (
            <button type="button" className="btn btn-outline-danger me-auto" onClick={() => onDelete(task)}>
              <i className="bi bi-trash me-1" aria-hidden="true" />{t('common.delete')}
            </button>
          )}
          {task && view.canEdit && (
            <button type="button" className="btn btn-outline-primary" onClick={estimateInPoker}>
              <i className="bi bi-suit-spade me-1" aria-hidden="true" />{t('pm.task.estimateInPoker')}
            </button>
          )}
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>{t(readOnly ? 'common.close' : 'common.cancel')}</button>
          {!readOnly && (
            <button type="submit" form="kt-pm-task" className="btn btn-primary" disabled={busy}>{busy ? t('common.saving') : t('common.save')}</button>
          )}
        </>
      }
    >
      {task?.sourceType && (
        <p className="kt-kb-linked">
          <i className={`bi bi-${SOURCE_ICON[task.sourceType]} me-1`} aria-hidden="true" />{t(`pm.source.${task.sourceType}`)}
        </p>
      )}
      <form id="kt-pm-task" noValidate onSubmit={(e) => { e.preventDefault(); if (!readOnly) submit(toPayload([...linkFields, ...fields], values, t)); }}>
        {linkable ? (
          <fieldset disabled={readOnly} className="kt-pm-workitems mb-3">
            <legend className="h6 mb-1">
              <i className="bi bi-diagram-3 me-1" aria-hidden="true" />{t('pm.task.workItems')}
            </legend>
            <p className="small text-body-secondary mb-2">{t('pm.task.workItemsHelp')}</p>
            <FieldGrid fields={linkFields} values={values} errors={errors} onChange={onChange} />
            <WorkItemPreview type="user_story" item={story} />
            <WorkItemPreview type="requirement" item={requirement} />
            <p className="small text-success mb-0" role="status" aria-live="polite">
              {filledFrom && !readOnly && <><i className="bi bi-magic me-1" aria-hidden="true" />{t('pm.task.autoFilled', { code: filledFrom })}</>}
            </p>
          </fieldset>
        ) : view.canEdit && (
          <p className="small text-body-secondary"><i className="bi bi-info-circle me-1" aria-hidden="true" />{t('pm.task.noProjectLink')}</p>
        )}
        <fieldset disabled={readOnly}>
          <FieldGrid fields={fields} values={values} errors={errors} onChange={onChange} />
        </fieldset>
      </form>
      {task ? <Attachments view={view} task={task} /> : <p className="small text-body-secondary mb-0">{t('pm.attach.afterCreate')}</p>}
    </Modal>
  );
}

function TaskCard({ view, task, prev, next, onOpen, onMove, dragging, dragProps }) {
  const { t, locale } = useI18n();
  const people = [view.people.owner, ...view.people.members].filter(Boolean);
  const assignee = people.find((p) => p.userId === task.assigneeId);
  const overdue = task.dueDate && task.dueDate < today();
  return (
    <li className={`kt-kb-card ${task.priority ? `is-${task.priority}` : ''} ${dragging ? 'is-dragging' : ''}`} {...dragProps}>
      <div className="d-flex align-items-start gap-2">
        <button type="button" className="kt-kb-card-title flex-grow-1" onClick={() => onOpen(task)}>
          <span className="kt-pm-number">#{task.number}</span> {task.title}
        </button>
        <EstimateChip method={view.deck.method} value={task.estimate} />
      </div>
      <div className="kt-kb-meta">
        {[task.userStory, task.requirement].filter(Boolean).map((w) => (
          <span key={w.id} className="badge kt-pm-workitem" title={t('pm.task.develops', { code: w.code, title: w.title })}>
            {w.code}<span className="visually-hidden"> — {t('pm.task.develops', { code: w.code, title: w.title })}</span>
          </span>
        ))}
        {task.sourceType && !task.userStory && !task.requirement && (
          <span title={t(`pm.source.${task.sourceType}`)}>
            <i className={`bi bi-${SOURCE_ICON[task.sourceType]}`} aria-hidden="true" />
            <span className="visually-hidden">{t(`pm.source.${task.sourceType}`)}</span>
          </span>
        )}
        {task.priority && <span className={`badge ${PRIORITY_CLASS[task.priority]}`}>{t(`enums.cardPriority.${task.priority}`)}</span>}
        {task.dueDate && (
          <span className={overdue ? 'text-danger fw-semibold' : ''} title={overdue ? t('kb.overdue') : t('kb.dueDate')}>
            <i className={`bi ${overdue ? 'bi-exclamation-circle' : 'bi-calendar-event'} me-1`} aria-hidden="true" />
            {formatDate(task.dueDate, locale)}
            {overdue && <span className="visually-hidden"> ({t('kb.overdue')})</span>}
          </span>
        )}
        {assignee && <span><i className="bi bi-person me-1" aria-hidden="true" />{personName(assignee)}</span>}
        {task.attachmentCount > 0 && (
          <span title={t('pm.attach.title', { count: task.attachmentCount })}>
            <i className="bi bi-paperclip" aria-hidden="true" />{task.attachmentCount}
            <span className="visually-hidden"> {t('pm.attach.title', { count: task.attachmentCount })}</span>
          </span>
        )}
      </div>
      {view.canEdit && (
        <div className="kt-kb-arrows">
          <button type="button" className="btn btn-sm btn-link" disabled={!prev} onClick={() => onMove(task, prev)}
            aria-label={`${t('kb.moveLeft')}: ${task.title}`} title={t('kb.moveLeft')}>
            <i className="bi bi-arrow-left" aria-hidden="true" />
          </button>
          <button type="button" className="btn btn-sm btn-link" disabled={!next} onClick={() => onMove(task, next)}
            aria-label={`${t('kb.moveRight')}: ${task.title}`} title={t('kb.moveRight')}>
            <i className="bi bi-arrow-right" aria-hidden="true" />
          </button>
        </div>
      )}
    </li>
  );
}

// ---------------------------------------------------------------- importar do projeto

const SOURCE_TABS = [
  ['userStories', 'user_story'],
  ['requirements', 'requirement'],
  ['scrumItems', 'scrum_item'],
];

function ImportModal({ view, onClose, onImported, onCreateFor }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const boardId = view.board.id;
  const sources = useAsync(() => pmApi.sources(boardId), [boardId]);
  const [tab, setTab] = useState('userStories');
  const [selected, setSelected] = useState(() => new Set());
  const backlog = view.columns.find((c) => c.kind === 'backlog') ?? view.columns[0];
  const [columnId, setColumnId] = useState(backlog?.id ?? '');
  const [busy, setBusy] = useState(false);
  const rows = sources.data?.[tab] ?? [];
  const sourceType = SOURCE_TABS.find(([k]) => k === tab)[1];
  const available = rows.filter((r) => !r.imported);

  const toggle = (id) => setSelected((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  });
  const switchTab = (k) => {
    setTab(k);
    setSelected(new Set());
  };
  const run = async () => {
    setBusy(true);
    try {
      const r = await pmApi.import(boardId, { sourceType, ids: [...selected], columnId, locale });
      toast.success(t('pm.import.done', { count: r.created }));
      onImported();
      onClose();
    } catch (err) {
      toast.fromError(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title={t('pm.import.title')} onClose={onClose} size="modal-lg"
      footer={
        <>
          <div className="me-auto d-flex align-items-center gap-2">
            <label className="small" htmlFor="kt-pm-import-col">{t('pm.import.into')}</label>
            <select id="kt-pm-import-col" className="form-select form-select-sm" value={columnId} onChange={(e) => setColumnId(e.target.value)}>
              {view.columns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>{t('common.cancel')}</button>
          <button type="button" className="btn btn-primary" disabled={busy || !selected.size} onClick={run}>
            <i className="bi bi-box-arrow-in-down me-1" aria-hidden="true" />{t('pm.import.run', { count: selected.size })}
          </button>
        </>
      }>
      {sources.loading && !sources.data ? <Loading small /> : !sources.data?.project ? (
        <EmptyState>{t('pm.import.noProject')}</EmptyState>
      ) : (
        <>
          <p className="small text-body-secondary">{t('pm.import.lead', { project: sources.data.project.name })}</p>
          <div className="kt-segmented mb-3" role="tablist" aria-label={t('pm.import.title')}>
            {SOURCE_TABS.map(([k]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} className={`btn btn-sm ${tab === k ? 'active' : ''}`} onClick={() => switchTab(k)}>
                {t(`pm.import.${k}`)} <span className="badge text-bg-light border ms-1">{sources.data[k].length}</span>
              </button>
            ))}
          </div>
          {rows.length === 0 ? <EmptyState>{t('common.empty')}</EmptyState> : (
            <>
              <div className="form-check mb-2">
                <input id="kt-pm-import-all" type="checkbox" className="form-check-input" disabled={!available.length}
                  checked={available.length > 0 && available.every((r) => selected.has(r.id))}
                  onChange={(e) => setSelected(e.target.checked ? new Set(available.map((r) => r.id)) : new Set())} />
                <label className="form-check-label small" htmlFor="kt-pm-import-all">{t('pm.import.all', { count: available.length })}</label>
              </div>
              <ul className="list-group kt-pm-import-list">
                {rows.map((r) => (
                  <li key={r.id} className="list-group-item d-flex align-items-start gap-2">
                    <div className="form-check mb-0 flex-grow-1">
                      <input id={`kt-imp-${r.id}`} type="checkbox" className="form-check-input" disabled={r.imported}
                        checked={r.imported || selected.has(r.id)} onChange={() => toggle(r.id)} />
                      <label className="form-check-label" htmlFor={`kt-imp-${r.id}`}>
                        <strong>{r.code}</strong> — {r.title}
                        {r.storyPoints != null && <span className="badge text-bg-light border ms-2">{r.storyPoints} pts</span>}
                        {r.imported && <span className="badge text-bg-success ms-2">{t('pm.import.already')}</span>}
                        {r.taskCount > 0 && <span className="badge kt-pm-workitem ms-2">{t('pm.task.taskCount', { count: r.taskCount })}</span>}
                      </label>
                    </div>
                    {sourceType !== 'scrum_item' && (
                      <button type="button" className="btn btn-sm btn-outline-primary text-nowrap" onClick={() => onCreateFor({ type: sourceType, item: r })}>
                        <i className="bi bi-plus-lg me-1" aria-hidden="true" />{t('pm.task.add')}
                        <span className="visually-hidden">: {r.code}</span>
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------- quadro

export function PmBoardPage() {
  const { t } = useI18n();
  const toast = useToast();
  const { view, reload, setView } = usePm();
  const boardId = view.board.id;
  const [editingColumn, setEditingColumn] = useState(null);
  const [editingTask, setEditingTask] = useState(null);
  const [importing, setImporting] = useState(false);
  const [dragId, setDragId] = useState(null);
  const [drop, setDrop] = useState(null);
  const [filter, setFilter] = useState({ assigneeId: '', priority: '', workItem: '' });
  const people = useMemo(() => [view.people.owner, ...view.people.members].filter(Boolean), [view.people]);
  const columns = view.columns;
  const method = view.deck.method;
  // histórias e requisitos que alguma tarefa do quadro desenvolve
  const workItems = useMemo(() => {
    const seen = new Map();
    for (const task of columns.flatMap((c) => c.tasks)) {
      if (task.userStory) seen.set(`us:${task.userStory.id}`, task.userStory);
      if (task.requirement) seen.set(`rq:${task.requirement.id}`, task.requirement);
    }
    return [...seen].sort(([, a], [, b]) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  }, [columns]);
  const developsFilter = (x) => {
    if (!filter.workItem) return true;
    const [kind, id] = filter.workItem.split(':');
    return (kind === 'us' ? x.userStoryId : x.requirementId) === id;
  };
  const filtered = (tasks) =>
    tasks.filter((x) => (!filter.assigneeId || x.assigneeId === filter.assigneeId) && (!filter.priority || x.priority === filter.priority) && developsFilter(x));

  const afterSave = () => {
    toast.success(t('common.saved'));
    setEditingColumn(null);
    setEditingTask(null);
    reload();
  };
  const run = async (action, optimistic) => {
    if (optimistic) setView(optimistic);
    try {
      const result = await action();
      if (result?.columns) setView(result);
      else reload();
    } catch (err) {
      toast.fromError(err);
      reload();
    }
  };
  const moveTask = (taskId, columnId, position) =>
    run(() => pmApi.moveTask(boardId, taskId, columnId, position), moveTaskLocally(view, taskId, columnId, position));
  const removeColumn = (c) => {
    if (!window.confirm(t('kb.deleteColumn', { name: c.name, count: c.tasks.length }))) return;
    run(async () => {
      await pmApi.removeColumn(boardId, c.id);
      toast.success(t('common.deleted'));
    });
  };
  const removeTask = (task) => {
    if (!window.confirm(t('common.confirmDelete', { name: task.title }))) return;
    setEditingTask(null);
    run(async () => {
      await pmApi.removeTask(boardId, task.id);
      toast.success(t('common.deleted'));
    });
  };
  const overTask = (columnId, index) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    const { top, height } = e.currentTarget.getBoundingClientRect();
    const at = e.clientY < top + height / 2 ? index : index + 1;
    if (drop?.columnId !== columnId || drop.index !== at) setDrop({ columnId, index: at });
  };
  const onDrop = (column) => (e) => {
    e.preventDefault();
    const taskId = dragId ?? e.dataTransfer.getData('text/plain');
    const target = drop?.columnId === column.id ? drop.index : column.tasks.length;
    setDragId(null);
    setDrop(null);
    if (!taskId) return;
    const from = column.tasks.findIndex((c) => c.id === taskId);
    const position = from !== -1 && from < target ? target - 1 : target;
    if (from === position) return;
    moveTask(taskId, column.id, position);
  };
  const filtering = Boolean(filter.assigneeId || filter.priority || filter.workItem);
  const totalPoints = sumPoints(method, columns.flatMap((c) => c.tasks));
  const donePoints = sumPoints(method, columns.filter((c) => c.kind === 'done').flatMap((c) => c.tasks));

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-3">
        <div className="d-flex flex-wrap gap-2 align-items-end">
          <div>
            <label className="form-label small mb-1" htmlFor="kt-pm-f-assignee">{t('kb.assignee')}</label>
            <select id="kt-pm-f-assignee" className="form-select form-select-sm" value={filter.assigneeId}
              onChange={(e) => setFilter((f) => ({ ...f, assigneeId: e.target.value }))}>
              <option value="">{t('common.all')}</option>
              {people.map((p) => <option key={p.userId} value={p.userId}>{personName(p)}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label small mb-1" htmlFor="kt-pm-f-priority">{t('sa.priority')}</label>
            <select id="kt-pm-f-priority" className="form-select form-select-sm" value={filter.priority}
              onChange={(e) => setFilter((f) => ({ ...f, priority: e.target.value }))}>
              <option value="">{t('common.all')}</option>
              {TASK_PRIORITIES.map((p) => <option key={p} value={p}>{t(`enums.cardPriority.${p}`)}</option>)}
            </select>
          </div>
          {workItems.length > 0 && (
            <div>
              <label className="form-label small mb-1" htmlFor="kt-pm-f-workitem">{t('pm.task.filterWorkItem')}</label>
              <select id="kt-pm-f-workitem" className="form-select form-select-sm kt-pm-f-workitem" value={filter.workItem}
                onChange={(e) => setFilter((f) => ({ ...f, workItem: e.target.value }))}>
                <option value="">{t('common.all')}</option>
                {workItems.map(([key, w]) => <option key={key} value={key}>{w.code} — {w.title}</option>)}
              </select>
            </div>
          )}
          <p className="small text-body-secondary mb-1">
            <i className="bi bi-graph-up me-1" aria-hidden="true" />{t('pm.pointsSummary', { done: donePoints, total: totalPoints })}
          </p>
        </div>
        {view.canEdit && (
          <div className="d-flex flex-wrap gap-2">
            {view.project && (
              <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setImporting(true)}>
                <i className="bi bi-box-arrow-in-down me-1" aria-hidden="true" />{t('pm.import.button')}
              </button>
            )}
            <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setEditingColumn('new')}>
              <i className="bi bi-plus-lg me-1" aria-hidden="true" />{t('kb.newColumn')}
            </button>
          </div>
        )}
      </div>
      {view.canEdit && <p className="small text-body-secondary"><i className="bi bi-arrows-move me-1" aria-hidden="true" />{t('kb.dragHint')}</p>}

      <div className="kt-kanban">
        {columns.map((column, ci) => {
          const overWip = column.wipLimit != null && column.tasks.length > column.wipLimit;
          const titleId = `kt-pm-col-${column.id}`;
          const showDrop = (index) => dragId && drop?.columnId === column.id && drop.index === index;
          const tasks = filtered(column.tasks);
          const points = sumPoints(method, column.tasks);
          return (
            <section key={column.id} aria-labelledby={titleId}
              className={`kt-kb-col is-kind-${column.kind} ${overWip ? 'is-over' : ''} ${drop?.columnId === column.id ? 'is-target' : ''}`}>
              <header className="kt-kb-col-header">
                <h3 id={titleId} className="h4 mb-0 text-truncate" title={column.name}>{column.name}</h3>
                <span className={`badge ${overWip ? 'text-bg-danger' : 'text-bg-light border'}`}
                  title={overWip ? t('kb.overWip') : t('kb.cards', { count: column.tasks.length })}>
                  {column.tasks.length}{column.wipLimit != null && ` / ${column.wipLimit}`}
                  {overWip && <span className="visually-hidden"> — {t('kb.overWip')}</span>}
                </span>
                {points > 0 && <span className="badge text-bg-light border" title={t('pm.columnPoints')}>Σ {points}</span>}
                {view.canEdit && (
                  <div className="kt-kb-col-actions ms-auto" role="group" aria-label={`${t('kb.columnActions')}: ${column.name}`}>
                    <button type="button" className="btn btn-sm btn-link" disabled={ci === 0}
                      onClick={() => run(() => pmApi.moveColumn(boardId, column.id, ci - 1))} aria-label={t('kb.columnLeft')} title={t('kb.columnLeft')}>
                      <i className="bi bi-chevron-left" aria-hidden="true" />
                    </button>
                    <button type="button" className="btn btn-sm btn-link" disabled={ci === columns.length - 1}
                      onClick={() => run(() => pmApi.moveColumn(boardId, column.id, ci + 1))} aria-label={t('kb.columnRight')} title={t('kb.columnRight')}>
                      <i className="bi bi-chevron-right" aria-hidden="true" />
                    </button>
                    <button type="button" className="btn btn-sm btn-link" onClick={() => setEditingColumn(column)} aria-label={t('kb.editColumn')} title={t('kb.editColumn')}>
                      <i className="bi bi-pencil" aria-hidden="true" />
                    </button>
                    <button type="button" className="btn btn-sm btn-link text-danger" onClick={() => removeColumn(column)} aria-label={t('common.delete')} title={t('common.delete')}>
                      <i className="bi bi-trash" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </header>
              <ol className="kt-kb-list"
                onDragOver={(e) => {
                  if (!view.canEdit) return;
                  e.preventDefault();
                  if (drop?.columnId !== column.id) setDrop({ columnId: column.id, index: column.tasks.length });
                }}
                onDrop={view.canEdit ? onDrop(column) : undefined}>
                {tasks.map((task, i) => (
                  <TaskSlot key={task.id} show={!filtering && showDrop(i)}>
                    <TaskCard view={view} task={task} prev={columns[ci - 1]} next={columns[ci + 1]}
                      dragging={dragId === task.id}
                      onOpen={(x) => setEditingTask({ task: x })}
                      onMove={(x, target) => moveTask(x.id, target.id, target.tasks.length)}
                      dragProps={view.canEdit && !filtering ? {
                        draggable: true,
                        onDragStart: (e) => {
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', task.id);
                          setDragId(task.id);
                        },
                        onDragEnd: () => { setDragId(null); setDrop(null); },
                        onDragOver: overTask(column.id, i),
                      } : {}} />
                  </TaskSlot>
                ))}
                {!filtering && showDrop(column.tasks.length) && <li className="kt-kb-drop" aria-hidden="true" />}
              </ol>
              {view.canEdit && (
                <button type="button" className="btn btn-sm kt-kb-add" onClick={() => setEditingTask({ columnId: column.id })}>
                  <i className="bi bi-plus-lg me-1" aria-hidden="true" />{t('pm.task.add')}
                </button>
              )}
            </section>
          );
        })}
      </div>

      {editingColumn && (
        <ColumnModal boardId={boardId} column={editingColumn === 'new' ? null : editingColumn}
          onClose={() => setEditingColumn(null)} onSaved={afterSave} />
      )}
      {editingTask && (
        <TaskModal view={view} task={editingTask.task} columnId={editingTask.columnId} preset={editingTask.preset}
          onClose={() => { setEditingTask(null); reload(); }} onSaved={afterSave} onDelete={removeTask} />
      )}
      {importing && (
        <ImportModal view={view} onClose={() => setImporting(false)} onImported={reload}
          onCreateFor={(preset) => {
            setImporting(false);
            const backlog = columns.find((c) => c.kind === 'backlog') ?? columns[0];
            setEditingTask({ task: null, columnId: backlog?.id, preset });
          }} />
      )}
    </>
  );
}

function TaskSlot({ show, children }) {
  return (
    <>
      {show && <li className="kt-kb-drop" aria-hidden="true" />}
      {children}
    </>
  );
}

// ---------------------------------------------------------------- configurações (dono)

export function PmSettings() {
  const { t } = useI18n();
  const toast = useToast();
  const navigate = useNavigate();
  const { view, reload } = usePm();
  const projects = useLinkableProjects();
  const b = view.board;
  if (!view.canManage) return <EmptyState>{t('pm.onlyOwner')}</EmptyState>;
  if (projects.loading && !projects.data) return <Loading small />;
  const list = projects.data?.data ?? [];
  // o projeto ligado pode não estar na minha lista (ex.: excluído); mantém a opção visível
  const options = b.projectId && !list.some((p) => p.id === b.projectId) && view.project ? [...list, view.project] : list;
  const remove = async () => {
    if (!window.confirm(t('pm.confirmDelete', { name: b.name }))) return;
    try {
      await pmApi.remove(b.id);
      toast.success(t('common.deleted'));
      navigate('/pm');
    } catch (err) {
      toast.fromError(err);
    }
  };
  return (
    <div className="row g-4">
      <div className="col-lg-8">
        <BoardForm board={b} projects={options} onSaved={(r) => {
          toast.success(r.imported ? t('pm.createdImported', { count: r.imported }) : t('common.saved'));
          reload();
        }} />
      </div>
      <div className="col-lg-4">
        <div className="card border-danger">
          <div className="card-body">
            <h3 className="h5 text-danger">{t('pm.dangerZone')}</h3>
            <p className="small">{t('pm.deleteHelp')}</p>
            <button type="button" className="btn btn-outline-danger btn-sm" onClick={remove}>
              <i className="bi bi-trash me-1" aria-hidden="true" />{t('pm.deleteBoard')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function BoardForm({ board, projects, onSaved }) {
  const { t } = useI18n();
  const fields = boardFields(t, projects);
  const [values, setValues] = useState(() => toFormValues(fields, board));
  const { submit, busy, errors } = useSubmit((body) => pmApi.update(board.id, body), { onSuccess: onSaved });
  const changedMethod = values.estimationMethod !== board.estimationMethod;
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); submit(toPayload(fields, values, t)); }}>
      <FieldGrid fields={fields} values={values} errors={errors} onChange={(n, v) => setValues((s) => ({ ...s, [n]: v }))} />
      {changedMethod && <div className="alert alert-warning small py-2" role="status">{t('pm.methodChangeWarning')}</div>}
      <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? t('common.saving') : t('common.save')}</button>
    </form>
  );
}
