document.addEventListener('DOMContentLoaded', start);

async function start() {
  const date = UI.id('date');
  const filter = UI.id('competition');
  const list = UI.id('matches');
  const status = UI.id('status');
  if (!list) return;

  const now = new Date();
  const today = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  date.value = today;
  date.addEventListener('change', load);
  filter.addEventListener('change', () => load(false));
  UI.id('refresh').addEventListener('click', () => load(true));
  renderFavourites();
  await load();

  async function load(force = false) {
    const requestedDate = date.value;
    const key = `af_matches_${requestedDate}`;
    const saved = !force && Store.fresh(key);
    if (saved) {
      render(saved.data, saved.dateUsed || requestedDate);
      UI.status(
        status,
        `${sourceName(saved.source)} · ${saved.data.length} ${I18n.t(saved.data.length === 1 ? 'match' : 'matches')} · ${I18n.t('saved {date}', { date: UI.date(saved.savedAt) })}.${saved.note ? ` ${saved.note}` : ''}`,
      );
      return;
    }

    UI.status(status, I18n.t('Loading fixtures and scores…'));
    list.innerHTML = `<p class="glass empty">${I18n.t('Loading matches…')}</p>`;

    try {
      let response = await API.matches(requestedDate);
      let data = response.matches || [];
      let source = response.source || 'ESPN';
      let dateUsed = requestedDate;
      let note = response.note || '';

      if (!data.length && requestedDate === today) {
        const previousDate = shiftDate(requestedDate, -1);
        try {
          const recent = await API.matches(previousDate);
          if (recent.matches?.length) {
            data = recent.matches;
            source = recent.source || source;
            dateUsed = previousDate;
            note = I18n.t('No matches on {date}; showing the latest matches from {recent}.', { date: requestedDate, recent: previousDate });
            if (recent.note) note += ` ${recent.note}`;
          } else {
            note = I18n.t('No matches were listed for {date} or {recent}.', { date: requestedDate, recent: previousDate });
          }
        } catch (error) {
          note = I18n.t('No matches were listed for {date}; recent results could not be loaded ({error}).', { date: requestedDate, error: error.message });
        }
      }

      data.forEach(match => {
        if (match.source === 'ESPN') {
          Store.set(`af_match_espn_${match.id}`, {
            data: match,
            savedAt: Date.now(),
            source: 'ESPN',
          });
        }
      });

      const cache = { data, source, dateUsed, note, savedAt: Date.now() };
      Store.set(key, cache);
      render(data, dateUsed);

      const count = `${data.length} ${I18n.t(data.length === 1 ? 'match' : 'matches')}`;
      const dateMessage = dateUsed === requestedDate
        ? ''
        : ` ${I18n.t('No matches on {date}; showing recent matches from {recent}.', { date: requestedDate, recent: dateUsed })}`;
      UI.status(
        status,
        `${sourceName(source)} · ${count} · ${I18n.t('updated {date}', { date: UI.date(cache.savedAt) })}.${dateMessage}${note && dateUsed === requestedDate ? ` ${note}` : ''}`,
        data.length ? 'success' : '',
      );
    } catch (error) {
      const old = Store.get(key);
      if (old?.data) {
        render(old.data, old.dateUsed || requestedDate);
        UI.status(
          status,
          `${UI.esc(explainError(error))} ${I18n.t('Showing saved {source} data from {date}.', { source: sourceName(old.source), date: UI.date(old.savedAt) })}`,
          'error',
        );
      } else {
        list.innerHTML = `<p class="glass empty">${UI.esc(explainError(error))}<br><br>${I18n.t('Check your connection and refresh to try again.')}</p>`;
        UI.status(status, I18n.t('No live match response.'), 'error');
      }
    }
  }

  function render(data, dateUsed) {
    const code = filter.value;
    const items = code === 'all'
      ? data
      : data.filter(match => match.competition?.code === code);
    if (!items.length) {
      const competition = code === 'all' ? '' : I18n.t(' in {code}', { code: UI.esc(code) });
      list.innerHTML = `<p class="glass empty">${UI.esc(I18n.t('No matches found for {date}{competition}. Choose another date or competition.', { date: UI.esc(dateUsed), competition }))}</p>`;
      return;
    }

    const groups = {};
    items.forEach(match => {
      const name = match.competition?.name || 'Competition not supplied';
      (groups[name] ||= []).push(match);
    });
    list.innerHTML = Object.entries(groups)
      .map(([name, matches]) => `<section class="competition"><div class="competition-title">${UI.esc(I18n.t('{name} · {count} matches', { name, count: matches.length }))}</div>${matches.map(UI.card).join('')}</section>`)
      .join('');
  }

  function renderFavourites() {
    const element = UI.id('favourites');
    if (!element) return;
    const favourites = Store.favourites();
    element.innerHTML = favourites.length
      ? favourites.map(team => `<p>${UI.esc(team.name)}</p>`).join('')
      : `<p class="muted">${I18n.t('No favourites saved yet. Save teams from Explore.')}</p>`;
  }
}

function sourceName(source) {
  return source === 'ESPN' ? I18n.t('ESPN scoreboard') : source || I18n.t('Football data');
}

function shiftDate(value, days) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + days);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}
