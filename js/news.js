document.addEventListener('DOMContentLoaded', initNews);

async function initNews() {
  const list = UI.id('news-list');
  const transfer = UI.id('transfers');
  const status = UI.id('status');
  const search = UI.id('search');
  let articles = [];
  let filter = 'all';

  UI.id('refresh-news').addEventListener('click', () => load(true));
  document.querySelector('.filters').addEventListener('click', event => {
    const button = event.target.closest('[data-filter]');
    if (!button) return;
    filter = button.dataset.filter;
    document.querySelectorAll('.filter').forEach(item => {
      item.classList.toggle('active', item === button);
    });
    render();
  });
  search.addEventListener('input', render);
  await load();

  async function load(force = false) {
    const cache = !force && Store.fresh('af_news');
    if (cache) {
      articles = cache.data;
      UI.status(status, `RSS cache · ${I18n.t('saved {date}', { date: UI.date(cache.savedAt) })} · ${[...new Set(articles.map(item => item.source))].join(', ')}`);
      render();
      return;
    }

    UI.status(status, I18n.t('Fetching publisher RSS feeds…'));
    try {
      articles = await API.news();
      Store.set('af_news', { data: articles, savedAt: Date.now(), source: 'RSS' });
      UI.status(status, `Sources: ${[...new Set(articles.map(item => item.source))].join(', ')} · ${I18n.t('updated {date}', { date: UI.date(Date.now()) })}`, 'success');
      render();
    } catch (error) {
      const old = Store.get('af_news');
      if (old?.data) {
        articles = old.data;
        UI.status(status, `${I18n.t(explainError(error))} ${I18n.t('Showing saved news from {date}.', { date: UI.date(old.savedAt) })}`, 'error');
        render();
      } else {
        list.innerHTML = `<p class="empty">${UI.esc(I18n.t(explainError(error)))}</p>`;
        transfer.textContent = I18n.t('No verified transfer headlines available.');
        UI.status(status, I18n.t('No live RSS response.'), 'error');
      }
    }
  }

  function render() {
    const query = search.value.toLowerCase();
    const items = articles.filter(article =>
      (filter === 'all' || article.category === filter)
      && `${article.title} ${article.source}`.toLowerCase().includes(query),
    );
    list.innerHTML = items.length
      ? items.map(article => {
        const url = /^https?:\/\//i.test(article.link) ? article.link : '#';
        const category = article.category === 'transfer' ? 'Transfer' : 'Match news';
        return `<article class="article"><span class="source">${UI.esc(article.source)}</span><h3><a href="${UI.esc(url)}" target="_blank" rel="noopener">${UI.esc(article.title)}</a></h3><p>${UI.esc((article.description || '').replace(/<[^>]*>/g, '').slice(0, 145))}</p><div class="meta"><span>${I18n.t(category)}</span><time>${UI.esc(UI.date(article.date))}</time></div></article>`;
      }).join('')
      : `<p class="empty">${I18n.t('No sourced headlines match this filter.')}</p>`;

    const transferArticles = articles.filter(article => article.category === 'transfer').slice(0, 6);
    transfer.innerHTML = transferArticles.length
      ? transferArticles.map(article => `<p class="fact"><a href="${UI.esc(article.link)}" target="_blank" rel="noopener">${UI.esc(article.title)}</a><span class="muted">${UI.esc(article.source)}</span></p>`).join('')
      : `<p class="muted">${I18n.t('No transfer headlines identified in current feeds.')}</p>`;
  }
}
