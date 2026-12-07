/* Shared rendering and formatting helpers. */
window.UI = {
  id(id) {
    return document.getElementById(id);
  },

  esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[character]));
  },

  date(value) {
    if (!value) return 'Not supplied';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? I18n.t('Not supplied') : date.toLocaleString(I18n.locale());
  },

  status(element, message, type = '') {
    element.textContent = message;
    element.className = `status ${type}`;
  },

  crest(url, name) {
    return url
      ? `<img src="${this.esc(url)}" alt="" onerror="this.hidden=true">`
      : `<span class="badge">${this.esc((name || '?')[0])}</span>`;
  },

  card(match) {
    const home = match.homeTeam || {};
    const away = match.awayTeam || {};
    const score = match.score?.fullTime || {};
    const hasScore = score.home != null && score.away != null;
    const live = ['IN_PLAY', 'PAUSED'].includes(match.status);
    const timeLabel = live
      ? I18n.t(match.status === 'PAUSED' ? 'HT' : 'LIVE')
      : match.status === 'FINISHED'
        ? (match.statusDetail || 'FT')
        : match.utcDate
        ? new Date(match.utcDate).toLocaleTimeString(I18n.locale(), { hour: '2-digit', minute: '2-digit' })
        : I18n.t('TBD');
    const query = match.source === 'ESPN'
      ? `id=${encodeURIComponent(match.id)}&source=espn&league=${encodeURIComponent(match.espnLeague)}`
      : `id=${encodeURIComponent(match.id)}`;

    return `<a class="fixture" href="match.html?${query}"><span class="time ${live ? 'live' : ''}">${UI.esc(timeLabel)}</span><span class="teams"><span class="team">${UI.crest(home.crest, home.name)}${UI.esc(home.name || I18n.t('Home'))}</span><span class="team">${UI.crest(away.crest, away.name)}${UI.esc(away.name || I18n.t('Away'))}</span></span><span class="score">${hasScore ? `${UI.esc(score.home)}<br>${UI.esc(score.away)}` : '–<br>–'}</span><span class="fixture-arrow">›</span></a>`;
  },
};

document.addEventListener('DOMContentLoaded', () => {
  const button = document.querySelector('.menu');
  const navigation = document.querySelector('nav');
  button?.addEventListener('click', () => navigation.classList.toggle('open'));
});
