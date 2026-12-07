document.addEventListener('DOMContentLoaded', init);

async function init() {
  const kind = UI.id('kind');
  const search = UI.id('search');
  const list = UI.id('directory');
  const status = UI.id('status');
  let items = [];
  UI.id('load').addEventListener('click', load);
  kind.addEventListener('change', load);
  search.addEventListener('input', render);
  await load();

  async function load() {
    const key = `af_dir_${kind.value}`;
    UI.status(status, I18n.t('Loading football directory…'));

    try {
      const response = kind.value === 'teams'
        ? await API.teams()
        : await API.competitions();
      items = kind.value === 'teams'
        ? response.teams || []
        : response.competitions || [];
      Store.set(key, {
        data: items,
        source: response.source,
        savedAt: Date.now(),
      });
      UI.status(
        status,
        `${response.source || I18n.t('Football data')} · ${items.length} ${I18n.t('records')} · ${UI.date(Date.now())}${response.note ? `. ${response.note}` : ''}`,
        'success',
      );
      render();
    } catch (error) {
      const old = Store.get(key);
      if (old?.data) {
        items = old.data;
        UI.status(
          status,
          `${I18n.t(explainError(error))} ${I18n.t('Showing saved {source} directory.', { source: old.source || I18n.t('Football data') })}`,
          'error',
        );
        render();
      } else {
        items = [];
        list.innerHTML = `<p class="empty">${UI.esc(I18n.t(explainError(error)))}</p>`;
        UI.status(status, I18n.t('Directory unavailable.'), 'error');
      }
    }
  }

  function render() {
    const query = search.value.toLowerCase();
    const isTeamList = kind.value === 'teams';
    const filtered = items.filter(item => (item.name || '').toLowerCase().includes(query));

    list.innerHTML = filtered.length
      ? filtered.map(item => {
        const params = new URLSearchParams({
          type: isTeamList ? 'team' : 'competition',
          id: item.id,
        });
        if (isTeamList && item.leagueSlug) params.set('league', item.leagueSlug);
        const location = item.area?.name || item.country || '';
        return `<article class="directory-card"><div class="crest">${UI.esc((item.name || '?').slice(0, 2).toUpperCase())}</div><div><h3>${UI.esc(item.name)}</h3><p>${UI.esc(location)}</p><a class="more" href="profile.html?${params.toString()}">Open profile →</a>${isTeamList ? ` <button class="filter" data-save="${UI.esc(item.id)}" data-name="${UI.esc(item.name)}">☆ Favourite</button>` : ''}</div></article>`;
      }).join('')
      : `<p class="empty">${I18n.t('No matching records.')}</p>`;

    list.querySelectorAll('[data-save]').forEach(button => {
      button.addEventListener('click', () => {
        Store.addFavourite({ id: button.dataset.save, name: button.dataset.name });
        button.textContent = I18n.t('✓ Saved');
      });
    });
  }
}
