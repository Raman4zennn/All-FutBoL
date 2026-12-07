document.addEventListener('DOMContentLoaded', loadMatch);

async function loadMatch() {
  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  const target = UI.id('match-centre');
  const status = UI.id('status');
  if (!id) {
    UI.status(status, I18n.t('No match ID. Open a match from the Matches page.'), 'error');
    return;
  }

  if (params.get('source') === 'espn') {
    await loadEspnMatch(id, params.get('league'), target, status);
    return;
  }

  const key = `af_match_${id}`;
  let data = Store.fresh(key)?.data;
  try {
    if (!data) {
      data = await API.match(id);
      Store.set(key, { data, savedAt: Date.now(), source: 'football-data.org' });
    }
    UI.status(status, I18n.t('Source: football-data.org · match record loaded.'), 'success');
    renderFootballData(data, target);
  } catch (error) {
    const old = Store.get(key);
    if (old?.data) {
      data = old.data;
      UI.status(status,       `${I18n.t(explainError(error))} ${I18n.t('Showing saved record from {date}.', { date: UI.date(old.savedAt) })}`, 'error');
      renderFootballData(data, target);
    } else {
      UI.status(status, I18n.t(explainError(error)), 'error');
      target.innerHTML = `<p class="glass empty">${I18n.t('Match information is unavailable. Try again from the Matches page.')}</p>`;
    }
  }
}

async function loadEspnMatch(id, league, target, status) {
  const cached = Store.fresh(`af_match_espn_${id}`);
  try {
    const result = await API.espnMatch(id, league);
    UI.status(status, I18n.t('Source: ESPN · match summary loaded.'), 'success');
    renderEspnMatch(result.match, result.summary, target);
  } catch (error) {
    if (cached?.data) {
      UI.status(
        status,
        `${I18n.t(explainError(error))} ${I18n.t('Showing the saved scorecard; detailed match data is unavailable.')}`,
        'error',
      );
      renderEspnMatch(cached.data, null, target);
    } else {
      UI.status(status, I18n.t(explainError(error)), 'error');
      target.innerHTML = `<p class="glass empty">${I18n.t('Match information is unavailable. Return to the Matches page and try again.')}</p>`;
    }
  }
}

function renderEspnMatch(match, summary, target) {
  const home = match.homeTeam || {};
  const away = match.awayTeam || {};
  const score = match.score?.fullTime || {};
  const scoreLine = score.home != null && score.away != null
    ? `${UI.esc(score.home)} : ${UI.esc(score.away)}`
    : 'vs';

  target.innerHTML = `<section class="glass match-card"><p class="eyebrow">${UI.esc(match.competition?.name || 'Competition not supplied')}</p><p class="match-meta">${UI.date(match.utcDate)} · ${UI.esc(match.statusDetail || match.status || 'Status unavailable')}</p><div class="match-teams"><div class="big-team">${UI.crest(home.crest, home.name)}${UI.esc(home.name || 'Home')}</div><strong class="big-score">${scoreLine}</strong><div class="big-team">${UI.crest(away.crest, away.name)}${UI.esc(away.name || 'Away')}</div></div><p class="muted">Score and match details supplied by ESPN.</p></section><div class="glass tabs"><button class="tab active" data-tab="facts">Facts</button><button class="tab" data-tab="lineups">Lineups</button><button class="tab" data-tab="stats">Stats</button><button class="tab" data-tab="commentary">Commentary</button></div><section class="glass tab-content" id="tab-content"></section>`;

  const box = UI.id('tab-content');
  target.querySelectorAll('[data-tab]').forEach(button => {
    button.addEventListener('click', () => {
      target.querySelectorAll('.tab').forEach(tab => {
        tab.classList.toggle('active', tab === button);
      });
      renderEspnTab(button.dataset.tab, match, summary, box);
    });
  });
  renderEspnTab('facts', match, summary, box);
}

function renderEspnTab(name, match, summary, box) {
  if (name === 'facts') {
    const info = summary?.gameInfo || {};
    const venue = info.venue?.fullName || info.venue?.name || info.venue || '';
    const rows = [
      ['Competition', match.competition?.name],
      ['Kick-off', UI.date(match.utcDate)],
      ['Status', match.statusDetail || match.status],
      ['Venue', venue],
      ['Attendance', info.attendance],
    ].filter(([, value]) => value);
    box.innerHTML = `<h2>Match facts</h2>${rows.map(([label, value]) => `<div class="fact"><span class="muted">${UI.esc(label)}</span><b>${UI.esc(value)}</b></div>`).join('')}`;
    return;
  }

  if (name === 'lineups') {
    const rosters = summary?.rosters || [];
    const teams = rosters.map(team => {
      const players = team.roster || [];
      const lineup = players.map(player => {
        const athlete = player.athlete || {};
        const position = player.position?.abbreviation || player.position?.displayName || '';
        return `<div class="player"><span>${UI.esc(athlete.displayName || 'Player')}</span><span>${UI.esc(position)}</span></div>`;
      }).join('');
      return `<section><h3>${UI.esc(team.team?.displayName || 'Team')}${team.formation ? ` · ${UI.esc(team.formation)}` : ''}</h3>${lineup || '<p class="muted-note">Lineup not supplied.</p>'}</section>`;
    });
    box.innerHTML = `<h2>Squads & lineups</h2>${teams.length ? teams.join('') : '<p class="muted-note">ESPN did not provide lineups for this match.</p>'}`;
    return;
  }

  if (name === 'stats') {
    const teams = summary?.boxscore?.teams || [];
    const homeStats = teams[0]?.statistics || [];
    const awayStats = teams[1]?.statistics || [];
    const awayByName = new Map(awayStats.map(stat => [stat.name, stat]));
    const rows = homeStats.map(stat => {
      const other = awayByName.get(stat.name);
      if (!stat.displayValue && !other?.displayValue) return '';
      const label = stat.label || stat.name || 'Statistic';
      return `<div class="fact"><span>${UI.esc(stat.displayValue || '—')}</span><b>${UI.esc(label)}</b><span>${UI.esc(other?.displayValue || '—')}</span></div>`;
    }).filter(Boolean);
    box.innerHTML = `<h2>Match statistics</h2>${rows.length ? rows.join('') : '<p class="muted-note">Statistics are not available for this match.</p>'}`;
    return;
  }

  const events = summary?.keyEvents?.length
    ? summary.keyEvents
    : summary?.commentary || [];
  const rows = events.slice(0, 40).map(event => {
    const time = event.clock?.displayValue || event.time || '';
    const title = event.type?.text || event.type?.name || '';
    const text = event.text || event.description || title || '';
    if (!text) return '';
    return `<div class="fact"><span class="muted">${UI.esc(time)}</span><span>${UI.esc(title)}</span><b>${UI.esc(text)}</b></div>`;
  }).filter(Boolean);
  box.innerHTML = `<h2>Match timeline</h2>${rows.length ? rows.join('') : '<p class="muted-note">Commentary is not available for this match.</p>'}`;
}

function renderFootballData(match, target) {
  const home = match.homeTeam || {};
  const away = match.awayTeam || {};
  const score = match.score?.fullTime || {};
  const scoreLine = score.home != null ? `${score.home} : ${score.away}` : 'vs';
  target.innerHTML = `<section class="glass match-card"><p class="eyebrow">${UI.esc(match.competition?.name || 'Competition not supplied')}</p><p class="match-meta">${UI.date(match.utcDate)} · ${UI.esc(match.status || 'Status unavailable')}</p><div class="match-teams"><div class="big-team">${UI.crest(home.crest, home.name)}${UI.esc(home.name || 'Home')}</div><strong class="big-score">${UI.esc(scoreLine)}</strong><div class="big-team">${UI.crest(away.crest, away.name)}${UI.esc(away.name || 'Away')}</div></div><p class="muted">Match ID ${UI.esc(match.id)} · football-data.org</p></section><div class="glass tabs"><button class="tab active" data-tab="facts">Facts & events</button><button class="tab" data-tab="lineups">Lineups</button><button class="tab" data-tab="stats">Stats</button><button class="tab" data-tab="commentary">Commentary</button></div><section class="glass tab-content" id="tab-content"></section>`;

  const box = UI.id('tab-content');
  target.querySelectorAll('[data-tab]').forEach(button => {
    button.addEventListener('click', () => {
      target.querySelectorAll('.tab').forEach(tab => {
        tab.classList.toggle('active', tab === button);
      });
      renderFootballDataTab(button.dataset.tab, match, box);
    });
  });
  renderFootballDataTab('facts', match, box);
}

function renderFootballDataTab(name, match, box) {
  if (name === 'facts') {
    const score = match.score || {};
    const rows = [
      ['Status', match.status],
      ['Matchday', match.matchday],
      ['Stage', match.stage],
      ['Half-time', score.halfTime ? `${score.halfTime.home ?? '—'} : ${score.halfTime.away ?? '—'}` : null],
      ['Full-time', score.fullTime ? `${score.fullTime.home ?? '—'} : ${score.fullTime.away ?? '—'}` : null],
      ['Winner', score.winner],
    ].filter(([, value]) => value != null);
    box.innerHTML = `<h2>Match facts</h2>${rows.length ? rows.map(([label, value]) => `<div class="fact"><span class="muted">${UI.esc(label)}</span><b>${UI.esc(value)}</b></div>`).join('') : '<p class="muted-note">The provider has not supplied match facts for this record.</p>'}<p class="muted-note">Detailed goals, cards and substitutions require an endpoint that supplies event data.</p>`;
  } else if (name === 'lineups') {
    box.innerHTML = '<h2>Lineups</h2><p class="muted-note">Starting XI, substitutes and formations are not included in the basic match response used here.</p>';
  } else if (name === 'stats') {
    box.innerHTML = '<h2>Match statistics</h2><p class="muted-note">Possession, shots, xG, passes and corners are not exposed by this basic football-data.org match endpoint.</p>';
  } else {
    box.innerHTML = '<h2>Commentary timeline</h2><p class="muted-note">Live text commentary is not supplied by this endpoint.</p>';
  }
}
