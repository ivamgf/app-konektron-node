// Painel em cartão que abre e fecha como acordeão (cabeçalho com título, ações e botão de seta).
// O conteúdo fechado continua montado, só escondido: o que foi digitado não se perde, a exportação
// (PDF/DOCX/CSV) lê todos os painéis e a impressão mostra tudo aberto. Cada painel lembra se ficou
// aberto ou fechado (por id, no localStorage) e abre sozinho quando um link do índice aponta para ele.
import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider.jsx';

const STORAGE_PREFIX = 'kt.panel.';

function readOpen(key, fallback) {
  try {
    const v = localStorage.getItem(STORAGE_PREFIX + key);
    return v === null ? fallback : v === '1';
  } catch {
    return fallback;
  }
}

function saveOpen(key, open) {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, open ? '1' : '0');
  } catch {
    // sem armazenamento: o estado vale só enquanto a página estiver aberta
  }
}

/**
 * id: identifica o painel (âncora, aria e chave do estado salvo)
 * as / titleClassName: nível e estilo do título (o título fica fora do botão, para a exportação lê-lo)
 * actions: botões extras no cabeçalho (ex.: importar CSV)
 */
export default function CollapsibleCard({
  id,
  title,
  as: Heading = 'h3',
  titleClassName = 'h4 mb-0',
  actions,
  className = 'mb-4',
  bodyClassName = '',
  defaultOpen = true,
  storageKey = id,
  children,
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(() => readOpen(storageKey, defaultOpen));
  const headingId = `${id}-h`;
  const bodyId = `${id}-body`;

  const toggle = useCallback(() => {
    setOpen((o) => {
      saveOpen(storageKey, !o);
      return !o;
    });
  }, [storageKey]);

  // link para o painel (#id), pelo índice ou pela barra de endereço, abre o painel fechado
  useEffect(() => {
    const target = `#${id}`;
    const reveal = () => {
      setOpen(true);
      saveOpen(storageKey, true);
    };
    if (window.location.hash === target) reveal();
    const onHash = () => window.location.hash === target && reveal();
    const onClick = (e) => e.target.closest?.(`a[href="${target}"]`) && reveal();
    window.addEventListener('hashchange', onHash);
    document.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('hashchange', onHash);
      document.removeEventListener('click', onClick);
    };
  }, [id, storageKey]);

  return (
    <section className={`card kt-collapsible ${open ? 'is-open' : 'is-closed'} ${className}`} id={id} aria-labelledby={headingId}>
      <div className="card-header d-flex flex-wrap align-items-center gap-2">
        <button type="button" className="btn btn-sm btn-link kt-collapsible-toggle" aria-expanded={open} aria-controls={bodyId}
          aria-label={`${open ? t('common.collapse') : t('common.expand')}: ${typeof title === 'string' ? title : ''}`.replace(/: $/, '')}
          onClick={toggle}>
          <i className="bi bi-chevron-down" aria-hidden="true" />
        </button>
        <Heading className={`${titleClassName} me-auto kt-collapsible-title`} id={headingId} onClick={toggle}>{title}</Heading>
        {actions}
      </div>
      <div id={bodyId} className={`card-body kt-collapsible-body ${bodyClassName}`} role="region" aria-labelledby={headingId}>
        {children}
      </div>
    </section>
  );
}
