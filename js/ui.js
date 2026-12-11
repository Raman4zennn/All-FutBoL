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
  const backdropThemes = ['stadium', 'messi', 'night-match', 'ronaldo'];
  let backdropIndex = 0;
  try {
    backdropIndex = Number(localStorage.getItem('af_backdrop_index') || 0);
  } catch (error) {
    backdropIndex = 0;
  }
  const backdropTheme = backdropThemes[backdropIndex % backdropThemes.length];
  document.body.dataset.backdrop = backdropTheme;
  try {
    localStorage.setItem('af_backdrop_index', String((backdropIndex + 1) % backdropThemes.length));
  } catch (error) {
    // The page still gets a backdrop when local storage is unavailable.
  }

  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    try {
      let nextIndex = Number(localStorage.getItem('af_backdrop_index') || 0);
      document.body.dataset.backdrop = backdropThemes[nextIndex % backdropThemes.length];
      localStorage.setItem('af_backdrop_index', String((nextIndex + 1) % backdropThemes.length));
    } catch (error) {
      // The current backdrop remains visible if local storage is unavailable.
    }
  });

  const button = document.querySelector('.menu');
  const navigation = document.querySelector('nav');
  button?.addEventListener('click', () => navigation.classList.toggle('open'));

  if (window.matchMedia('(pointer: fine)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const ball = document.createElement('span');
    ball.className = 'football-cursor';
    ball.setAttribute('aria-hidden', 'true');
    ball.innerHTML = '<img src="assets/footbal-icon.webp" alt="" draggable="false">';
    document.body.appendChild(ball);

    let x = -40;
    let y = -40;
    let targetX = x;
    let targetY = y;

    document.addEventListener('mousemove', event => {
      targetX = event.clientX;
      targetY = event.clientY;
      ball.classList.add('visible');
      const interactive = event.target.closest('a, button, input, select, textarea, [role="button"]');
      ball.classList.toggle('hover', Boolean(interactive));
    });
    document.addEventListener('mouseleave', () => ball.classList.remove('visible'));
    document.addEventListener('mousedown', () => ball.classList.add('active'));
    document.addEventListener('mouseup', () => ball.classList.remove('active'));

    function animateCursor() {
      x += (targetX - x) * 0.22;
      y += (targetY - y) * 0.22;
      ball.style.transform = `translate3d(${x - 23}px, ${y - 23}px, 0)`;
      requestAnimationFrame(animateCursor);
    }
    requestAnimationFrame(animateCursor);
  }

  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });

    const revealTargets = document.querySelectorAll(
      '.hero, .nepal-league, .layout > section, .layout > aside, .glass.panel, .fixture, .article, .directory-card',
    );
    revealTargets.forEach((target, index) => {
      target.classList.add('scroll-reveal');
      target.style.setProperty('--reveal-delay', `${Math.min(index % 5, 4) * 55}ms`);
      observer.observe(target);
    });

    const dynamicObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (!(node instanceof HTMLElement)) return;
          const targets = node.matches('.fixture, .article, .directory-card')
            ? [node]
            : [...node.querySelectorAll('.fixture, .article, .directory-card')];
          targets.forEach((target) => {
            if (target.classList.contains('scroll-reveal')) return;
            target.classList.add('scroll-reveal');
            observer.observe(target);
          });
        });
      });
    });
    dynamicObserver.observe(document.body, { childList: true, subtree: true });
  }
});
