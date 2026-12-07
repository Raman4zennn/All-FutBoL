document.addEventListener('DOMContentLoaded', load);

async function load() {
  const params = new URLSearchParams(location.search);
  const type = params.get('type');
  const id = params.get('id');
  const league = params.get('league');
  const target = UI.id('profile');
  const status = UI.id('status');
  if (!id || !['team', 'competition'].includes(type)) {
    UI.status(status, I18n.t('Choose a team or competition from Explore.'), 'error');
    return;
  }

  const key = `af_profile_${type}_${id}_${league || ''}`;
  let data = Store.fresh(key)?.data;
  try {
    if (!data) {
      data = type === 'team'
        ? await API.team(id, league)
        : await API.competition(id);
      Store.set(key, { data, source: data.source, savedAt: Date.now() });
    }
    UI.status(
      status,
      `Source: ${data.source || 'football-data.org'} · loaded ${UI.date(Date.now())}${data.note ? `. ${data.note}` : ''}`,
      'success',
    );
    render(data);
  } catch (error) {
    const old = Store.get(key);
    if (old?.data) {
      data = old.data;
      UI.status(
        status,
        `${I18n.t(explainError(error))} ${I18n.t('Showing saved {source} profile.', { source: old.source || I18n.t('Football data') })}`,
        'error',
      );
      render(data);
    } else {
      UI.status(status, I18n.t(explainError(error)), 'error');
      target.innerHTML = `<p class="glass empty">${I18n.t('Profile unavailable from this provider.')}</p>`;
    }
  }

  function render(profile) {
    const isTeam = type === 'team';
    const facts = isTeam
      ? [
      [I18n.t('Short name'), profile.shortName],
      [I18n.t('Standing'), profile.standing],
      [I18n.t('Club colours'), profile.clubColors],
      [I18n.t('Founded'), profile.founded],
      [I18n.t('Venue'), profile.venue],
      [I18n.t('Website'), profile.website],
      ]
      : [
      [I18n.t('Area'), profile.area?.name],
      [I18n.t('Type'), profile.type],
      [I18n.t('Code'), profile.code],
      [I18n.t('Current season'), profile.currentSeason?.startDate],
      ];
    const squad = profile.squad || [];

    target.innerHTML = `<section class="glass profile"><small class="eyebrow">${isTeam ? 'CLUB' : 'COMPETITION'} PROFILE</small>${profile.crest ? UI.crest(profile.crest, profile.name) : ''}<h1>${UI.esc(profile.name || 'Profile')}</h1><p class="muted">${UI.esc(profile.area?.name || profile.country || '')}</p></section><div class="profile-grid"><section class="glass profile"><h2>Basic information</h2>${facts.filter(([, value]) => value).map(([label, value]) => `<div class="fact"><span class="muted">${UI.esc(label)}</span><b>${UI.esc(value)}</b></div>`).join('') || '<p class="muted">Provider has not supplied these fields.</p>'}</section><section class="glass profile"><h2>${isTeam ? 'Squad' : 'Competition information'}</h2>${squad.length ? squad.slice(0, 30).map(player => `<div class="player"><span>${UI.esc(player.name)}</span><span>${UI.esc(player.position || '')}</span></div>`).join('') : '<p class="muted">Squad or player details are not available in this data response.</p>'}</section><section class="glass profile"><h2>Career, contracts & season stats</h2><p class="muted">Advanced player histories and season statistics depend on the data provider and competition.</p></section><section class="glass profile"><h2>Recent related news</h2><p class="muted">Search for “${UI.esc(profile.name)}” in the RSS news hub. Publisher and publication time are preserved.</p><a class="more" href="news.html">Open news hub →</a></section></div>`;
  }
}
