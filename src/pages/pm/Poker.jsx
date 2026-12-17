// Scrum Poker do quadro: a equipe vota com as cartas do baralho; os votos ficam ocultos até revelar.
// A mesa se atualiza sozinha (a cada poucos segundos, só com a aba visível).
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router';
import { pmApi } from '../../api/endpoints.js';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { useCrumbLabel } from '../../components/Layout.jsx';
import { cardLabel, PokerCardButton, TableCard } from '../../components/PokerCard.jsx';
import { useToast } from '../../components/Toasts.jsx';
import { EmptyState, Loading } from '../../components/ui.jsx';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { cardText } from '../../lib/estimation.js';
import { formatDate, useAsync } from '../../lib/hooks.js';

export const POLL_MS = 3000;
const personName = (p) => p?.fullName || p?.email || '—';

/** Chama `tick` a cada `ms` enquanto `active` e a aba estiver visível */
export function usePolling(tick, ms, active) {
  const ref = useRef(tick);
  useEffect(() => {
    ref.current = tick;
  });
  useEffect(() => {
    if (!active) return undefined;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') ref.current();
    }, ms);
    return () => clearInterval(id);
  }, [ms, active]);
}

export function PmPoker() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const navigate = useNavigate();
  const { view } = useOutletContext();
  const boardId = view.board.id;
  const sessions = useAsync(() => pmApi.pokerSessions(boardId), [boardId]);
  const [taskId, setTaskId] = useState('');
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const tasks = view.columns.flatMap((c) => c.tasks.map((x) => ({ ...x, columnName: c.name, kind: c.kind })));
  // primeiro as tarefas ainda sem estimativa e fora de "Concluído"
  const sorted = [...tasks].sort((a, b) => (a.estimate == null) - (b.estimate == null) || (a.kind === 'done') - (b.kind === 'done')).reverse();

  const open = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const table = await pmApi.createPoker(boardId, taskId ? { taskId } : { title });
      navigate(`/pm/${boardId}/poker/${table.session.id}`);
    } catch (err) {
      toast.fromError(err);
    } finally {
      setBusy(false);
    }
  };
  const remove = async (s) => {
    if (!window.confirm(t('common.confirmDelete', { name: s.title }))) return;
    try {
      await pmApi.removePoker(boardId, s.id);
      sessions.reload();
    } catch (err) {
      toast.fromError(err);
    }
  };
  const list = sessions.data ?? [];
  return (
    <div className="row g-4">
      <div className="col-lg-5">
        <section className="card kt-pm-poker-intro">
          <div className="card-body">
            <h2 className="h4"><i className="bi bi-suit-spade-fill me-1" aria-hidden="true" />{t('pm.poker.title')}</h2>
            <p className="small">{t('pm.poker.lead', { method: t(`enums.estimationMethod.${view.deck.method}`) })}</p>
            {view.canEdit ? (
              <form onSubmit={open} noValidate>
                <label className="form-label small mb-1" htmlFor="kt-poker-task">{t('pm.poker.task')}</label>
                <select id="kt-poker-task" className="form-select form-select-sm mb-2" value={taskId} onChange={(e) => setTaskId(e.target.value)}>
                  <option value="">{t('pm.poker.noTask')}</option>
                  {sorted.map((x) => (
                    <option key={x.id} value={x.id}>
                      #{x.number} {x.title}{x.estimate ? ` (${cardText(x.estimate)})` : ''} · {x.columnName}
                    </option>
                  ))}
                </select>
                {!taskId && (
                  <>
                    <label className="form-label small mb-1" htmlFor="kt-poker-title">{t('pm.poker.topic')}</label>
                    <input id="kt-poker-title" className="form-control form-control-sm mb-2" maxLength={200} value={title}
                      required aria-required="true" onChange={(e) => setTitle(e.target.value)} />
                  </>
                )}
                <button type="submit" className="btn btn-primary btn-sm" disabled={busy || (!taskId && !title.trim())}>
                  <i className="bi bi-play-fill me-1" aria-hidden="true" />{t('pm.poker.start')}
                </button>
              </form>
            ) : (
              <p className="small text-body-secondary mb-0">{t('pm.poker.joinOnly')}</p>
            )}
          </div>
        </section>
      </div>
      <div className="col-lg-7">
        <h2 className="h4">{t('pm.poker.sessions')}</h2>
        {sessions.loading && !sessions.data ? <Loading small /> : list.length === 0 ? (
          <EmptyState>{t('pm.poker.none')}</EmptyState>
        ) : (
          <ul className="list-group">
            {list.map((s) => (
              <li key={s.id} className="list-group-item d-flex flex-wrap align-items-center gap-2">
                <Link to={`/pm/${boardId}/poker/${s.id}`} className="fw-semibold flex-grow-1 text-break">{s.title}</Link>
                <span className={`badge ${s.status === 'voting' ? 'text-bg-primary' : s.status === 'revealed' ? 'text-bg-warning' : 'text-bg-success'}`}>
                  {t(`pm.poker.status.${s.status}`)}
                </span>
                {s.result && <span className="badge text-bg-light border">{cardText(s.result)}</span>}
                <span className="small text-body-secondary">{t('pm.poker.roundN', { n: s.round })} · {formatDate(s.createdAt, locale)}</span>
                {view.canEdit && (
                  <button type="button" className="btn btn-sm btn-link text-danger px-1" onClick={() => remove(s)} aria-label={`${t('common.delete')} ${s.title}`}>
                    <i className="bi bi-trash" aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function PmPokerRoom() {
  const { t } = useI18n();
  const toast = useToast();
  const { user } = useAuth();
  const { view, reload: reloadBoard } = useOutletContext();
  const { sessionId } = useParams();
  const boardId = view.board.id;
  const table = useAsync(() => pmApi.poker(boardId, sessionId), [boardId, sessionId]);
  const [busy, setBusy] = useState(false);
  const [choice, setChoice] = useState('');
  const status = table.data?.session.status;
  useCrumbLabel('pmPoker', table.data?.session.title);
  usePolling(table.reload, POLL_MS, status === 'voting' || status === 'revealed');

  if (table.loading && !table.data) return <Loading small />;
  if (!table.data) return <EmptyState>{t('pm.poker.notFound')}</EmptyState>;
  const d = table.data;
  const s = d.session;
  const method = d.deck.method;
  const voting = s.status === 'voting';
  const revealed = s.status !== 'voting';
  const votedCount = d.participants.filter((p) => p.voted).length;
  const accepted = choice || d.stats?.suggestion || '';

  const act = async (action, message) => {
    setBusy(true);
    try {
      table.setData(await action());
      if (message) toast.success(message);
    } catch (err) {
      toast.fromError(err);
      table.reload();
    } finally {
      setBusy(false);
    }
  };
  const vote = (value) =>
    act(() => (d.myVote === value ? pmApi.withdraw(boardId, s.id) : pmApi.vote(boardId, s.id, value)));

  return (
    <article className="kt-poker">
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div>
          <h2 className="h3 mb-1">{s.title}</h2>
          <p className="small text-body-secondary mb-0">
            {t(`enums.estimationMethod.${method}`)} · {t('pm.poker.roundN', { n: s.round })} ·{' '}
            <span className="fw-semibold">{t(`pm.poker.status.${s.status}`)}</span>
            {s.taskEstimate && ` · ${t('pm.poker.currentEstimate', { value: cardText(s.taskEstimate) })}`}
          </p>
        </div>
        <Link to={`/pm/${boardId}/poker`} className="btn btn-sm btn-outline-secondary">
          <i className="bi bi-arrow-left me-1" aria-hidden="true" />{t('pm.poker.sessions')}
        </Link>
      </div>

      {/* Mesa: uma carta por participante */}
      <section className="kt-poker-table" aria-labelledby="kt-poker-table-title">
        <h3 id="kt-poker-table-title" className="visually-hidden">{t('pm.poker.table')}</h3>
        <p className="kt-poker-progress" aria-live="polite">
          {voting ? t('pm.poker.votedOf', { voted: votedCount, total: d.participants.length }) : t('pm.poker.revealedTitle')}
        </p>
        <ul className="kt-poker-seats">
          {d.participants.map((p) => (
            <li key={p.userId} className={`kt-poker-seat ${p.userId === user?.id ? 'is-me' : ''}`}>
              <TableCard method={method} value={p.value} voted={p.voted} revealed={revealed} />
              <span className="kt-poker-name text-truncate" title={p.email}>
                {personName(p)}{p.userId === user?.id && <span className="text-body-secondary"> ({t('pm.poker.you')})</span>}
              </span>
            </li>
          ))}
        </ul>
        {d.canFacilitate && s.status !== 'closed' && (
          <div className="d-flex flex-wrap justify-content-center gap-2 mt-3">
            {voting ? (
              <button type="button" className="btn btn-primary" disabled={busy || votedCount === 0} onClick={() => act(() => pmApi.reveal(boardId, s.id))}>
                <i className="bi bi-eye me-1" aria-hidden="true" />{t('pm.poker.reveal')}
              </button>
            ) : (
              <button type="button" className="btn btn-light" disabled={busy} onClick={() => { setChoice(''); act(() => pmApi.newRound(boardId, s.id)); }}>
                <i className="bi bi-arrow-repeat me-1" aria-hidden="true" />{t('pm.poker.newRound')}
              </button>
            )}
          </div>
        )}
        {d.canFacilitate && s.status === 'closed' && (
          <div className="text-center mt-3">
            <button type="button" className="btn btn-light btn-sm" disabled={busy} onClick={() => act(() => pmApi.newRound(boardId, s.id))}>
              <i className="bi bi-arrow-repeat me-1" aria-hidden="true" />{t('pm.poker.reopen')}
            </button>
          </div>
        )}
      </section>

      {/* Resultado */}
      {d.stats && (
        <section className="card mt-3" aria-labelledby="kt-poker-result">
          <div className="card-body">
            <h3 id="kt-poker-result" className="h5">
              {s.status === 'closed' ? t('pm.poker.closedWith', { value: cardText(s.result) }) : t('pm.poker.result')}
            </h3>
            <dl className="kt-poker-stats">
              <div><dt>{t('pm.poker.average')}</dt><dd>{d.stats.average ?? '—'}</dd></div>
              <div><dt>{t('pm.poker.range')}</dt><dd>{d.stats.min == null ? '—' : `${d.stats.min} – ${d.stats.max}`}</dd></div>
              <div><dt>{t('pm.poker.mostVoted')}</dt><dd>{d.stats.mostVoted.map((v) => cardLabel(t, v)).join(', ') || '—'}</dd></div>
              <div><dt>{t('pm.poker.suggestion')}</dt><dd>{d.stats.suggestion ? cardText(d.stats.suggestion) : '—'}</dd></div>
            </dl>
            <p className={`small mb-2 ${d.stats.consensus ? 'text-success' : 'text-warning-emphasis'}`}>
              <i className={`bi ${d.stats.consensus ? 'bi-check-circle' : 'bi-chat-dots'} me-1`} aria-hidden="true" />
              {d.stats.consensus ? t('pm.poker.consensus') : t('pm.poker.discuss')}
            </p>
            {d.canFacilitate && s.status === 'revealed' && (
              <form className="d-flex flex-wrap align-items-end gap-2" onSubmit={(e) => {
                e.preventDefault();
                act(async () => {
                  const r = await pmApi.accept(boardId, s.id, accepted);
                  reloadBoard();
                  return r;
                }, s.taskId ? t('pm.poker.savedOnTask', { value: cardText(accepted) }) : t('common.saved'));
              }}>
                <div>
                  <label className="form-label small mb-1" htmlFor="kt-poker-final">{t('pm.poker.final')}</label>
                  <select id="kt-poker-final" className="form-select form-select-sm" value={accepted} onChange={(e) => setChoice(e.target.value)}>
                    <option value="" disabled>—</option>
                    {d.deck.estimateCards.map((c) => <option key={c} value={c}>{cardText(c)}</option>)}
                  </select>
                </div>
                <button type="submit" className="btn btn-success btn-sm" disabled={busy || !accepted}>
                  <i className="bi bi-check2 me-1" aria-hidden="true" />{s.taskId ? t('pm.poker.acceptOnTask') : t('pm.poker.accept')}
                </button>
              </form>
            )}
          </div>
        </section>
      )}

      {/* Mão: as cartas para votar */}
      {d.canVote && voting && (
        <section className="mt-4" aria-labelledby="kt-poker-hand">
          <h3 id="kt-poker-hand" className="h5">{t('pm.poker.yourHand')}</h3>
          <p className="small text-body-secondary">{d.myVote ? t('pm.poker.changeVote') : t('pm.poker.pickCard')}</p>
          <div className="kt-poker-hand" role="group" aria-labelledby="kt-poker-hand">
            {d.deck.cards.map((c) => (
              <PokerCardButton key={c} method={method} value={c} selected={d.myVote === c} disabled={busy} onSelect={vote} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
