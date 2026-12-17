// Cartas do Scrum Poker. Partem do modelo "Scrum Poker Cards" (Figma): frente branca com borda azul, o valor
// nos quatro cantos, dois marcadores da marca e o valor grande num círculo colorido pela faixa (verde, mostarda,
// vermelho; azul para ? e café); verso azul com "Scrum Poker". Melhorias: contraste AA no círculo, foco
// visível, estado selecionado, rótulo acessível (café = "Pausa"), tamanhos e virada animada ao revelar
// (desligada com "reduzir movimento").
import { useI18n } from '../i18n/I18nProvider.jsx';
import { cardText, cardTone } from '../lib/estimation.js';

function Face({ method, value, size }) {
  const tone = cardTone(method, value);
  const coffee = value === 'coffee';
  const text = cardText(value);
  const corner = coffee ? <i className="bi bi-cup-hot-fill" aria-hidden="true" /> : text;
  return (
    <span className={`kt-pcard-face is-${tone} is-${size}`}>
      <span className="kt-pcard-corner is-tl" aria-hidden="true">{corner}</span>
      <span className="kt-pcard-corner is-tr" aria-hidden="true">{corner}</span>
      <span className="kt-pcard-corner is-bl" aria-hidden="true">{corner}</span>
      <span className="kt-pcard-corner is-br" aria-hidden="true">{corner}</span>
      <span className="kt-pcard-dot is-top" aria-hidden="true" />
      <span className="kt-pcard-dot is-bottom" aria-hidden="true" />
      <span className={`kt-pcard-value ${text.length > 2 ? 'is-long' : ''}`} aria-hidden="true">
        {coffee ? <i className="bi bi-cup-hot-fill" /> : text}
      </span>
    </span>
  );
}

function Back({ size }) {
  return (
    <span className={`kt-pcard-back is-${size}`} aria-hidden="true">
      <span className="kt-pcard-brand">KonekTron</span>
      <span className="kt-pcard-emblem"><i className="bi bi-suit-spade-fill" /></span>
      <span className="kt-pcard-brand">Scrum Poker</span>
    </span>
  );
}

export const cardLabel = (t, value) =>
  value === 'coffee' ? t('pm.poker.coffee') : value === '?' ? t('pm.poker.unsure') : cardText(value);

/**
 * Carta da mão (botão de voto). Use dentro de um grupo com rótulo.
 * @param {boolean} selected  é o voto atual
 */
export function PokerCardButton({ method, value, selected, disabled, onSelect, size = 'md' }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      className={`kt-pcard ${selected ? 'is-selected' : ''}`}
      aria-pressed={selected}
      disabled={disabled}
      onClick={() => onSelect(value)}
      aria-label={t('pm.poker.voteFor', { card: cardLabel(t, value) })}
    >
      <Face method={method} value={value} size={size} />
    </button>
  );
}

/**
 * Carta na mesa: de costas enquanto a votação está aberta (ou sem voto), de frente ao revelar.
 * @param {string|null} value   voto (null = oculto ou sem voto)
 * @param {boolean} voted       já votou
 * @param {boolean} revealed    rodada revelada
 */
export function TableCard({ method, value, voted, revealed, size = 'sm' }) {
  const { t } = useI18n();
  const faceUp = value != null && (revealed || voted);
  const label = !voted
    ? t('pm.poker.notVoted')
    : value == null
      ? t('pm.poker.hiddenVote')
      : cardLabel(t, value);
  return (
    <span className={`kt-pcard-slot ${voted ? '' : 'is-empty'}`} role="img" aria-label={label}>
      {voted ? (
        <span className={`kt-pcard-flip ${faceUp ? 'is-up' : ''}`}>
          <Back size={size} />
          {value != null && <Face method={method} value={value} size={size} />}
        </span>
      ) : (
        <span className={`kt-pcard-placeholder is-${size}`} aria-hidden="true"><i className="bi bi-hourglass-split" /></span>
      )}
    </span>
  );
}

/** Estimativa pequena num cartão do quadro */
export function EstimateChip({ method, value }) {
  const { t } = useI18n();
  if (value == null) return null;
  return (
    <span className={`kt-pcard-chip is-${cardTone(method, value)}`} title={t('pm.task.estimate')}>
      <span className="visually-hidden">{t('pm.task.estimate')}: </span>{cardText(value)}
    </span>
  );
}
