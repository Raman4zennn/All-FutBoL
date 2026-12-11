const NEPAL_CLUBS = [
  { id: 'kathmandu-rayzrs-fc', name: 'Kathmandu Rayzrs FC', city: 'Kathmandu', province: 'Bagmati', nickname: 'The capital club', achievement: '2021 NSL champions', slug: 'kathmandu-rayzrs-fc' },
  { id: 'lalitpur-city-fc', name: 'Lalitpur City FC', city: 'Lalitpur', province: 'Bagmati', nickname: 'The Lakhey', achievement: '2023 & 2025 NSL champions', slug: 'lalitpur-city-fc' },
  { id: 'fc-chitwan', name: 'FC Chitwan', city: 'Chitwan', province: 'Bagmati', nickname: 'The Panthers', achievement: '2025 playoff debut', slug: 'fc-chitwan' },
  { id: 'pokhara-thunders-fc', name: 'Pokhara Thunders FC', city: 'Pokhara', province: 'Gandaki', nickname: 'The Thunders', achievement: '2025 NSL runners-up', slug: 'pokhara-thunders-fc' },
  { id: 'butwal-lumbini-fc', name: 'Butwal Lumbini FC', city: 'Butwal', province: 'Lumbini', nickname: 'The Monks', achievement: '2021 playoffs · Fair Play award', slug: 'butwal-lumbini-fc' },
  { id: 'dhangadhi-fc', name: 'Dhangadhi FC', city: 'Dhangadhi', province: 'Sudurpashchim', nickname: 'Go Dreamers', achievement: 'Two-time NSL finalist', slug: 'dhangadhi-fc' },
  { id: 'jhapa-fc', name: 'Jhapa FC', city: 'Jhapa', province: 'Koshi', nickname: 'The Elephants', achievement: 'Women’s team promoted in 2025', slug: 'jhapa-fc' },
  { id: 'birgunj-allstars-fc', name: 'Birgunj Allstars FC', city: 'Birgunj', province: 'Madhesh', nickname: 'New franchise club', achievement: 'Founding season 2027', slug: 'birgunj-allstars-fc' },
  { id: 'karnali-surkhet-fc', name: 'Karnali Surkhet FC', city: 'Surkhet', province: 'Karnali', nickname: 'New franchise club', achievement: 'Founding season 2027', slug: 'karnali-surkhet-fc' },
  { id: 'dharan-bulls-fc', name: 'Dharan Bulls FC', city: 'Dharan', province: 'Koshi', nickname: 'New franchise club', achievement: 'Founding season 2027', slug: 'dharan-bulls-fc' },
];

document.addEventListener('DOMContentLoaded', () => {
  const content = document.getElementById('league-content');
  const tabs = [...document.querySelectorAll('[data-tab]')];

  function show(tab) {
    tabs.forEach(item => item.classList.toggle('active', item.dataset.tab === tab));
    if (tab === 'clubs') {
      content.innerHTML = `<div class="cards nepal-clubs">${NEPAL_CLUBS.map(club => `
        <article class="directory-card">
          <div class="crest">${club.name.split(' ').map(word => word[0]).join('').slice(0, 3)}</div>
          <div>
            <h3>${UI.esc(club.name)}</h3>
            <p>${UI.esc(club.city)} · ${UI.esc(club.province)} Province</p>
            <p>${UI.esc(club.achievement)}</p>
            <a class="more" href="nepal-club.html?id=${encodeURIComponent(club.id)}">Explore club →</a>
          </div>
        </article>`).join('')}</div>`;
      return;
    }

    if (tab === 'fixtures') {
      content.innerHTML = `<section class="glass panel league-detail">
        <small class="eyebrow">SEASON FORMAT</small>
        <h2>Fixture programme</h2>
        <p>Season one uses a double-leg league followed by a proposed top-four playoff. The 90 regular-season matches and 4 proposed playoff matches will be published when the league announces the official schedule.</p>
        <div class="league-facts">
          <div><strong>90</strong><span>Double-leg league matches</span></div>
          <div><strong>18</strong><span>Matches per club</span></div>
          <div><strong>3</strong><span>Proposed playoff rounds</span></div>
          <div><strong>1</strong><span>Final in Kathmandu</span></div>
        </div>
        <p class="muted-note">No official match fixtures, kick-off times or results are published yet. All-FutboL does not invent them.</p>
      </section>`;
      return;
    }

    if (tab === 'players') {
      content.innerHTML = `<section class="glass panel league-detail">
        <small class="eyebrow">CLUB SQUADS</small>
        <h2>Players</h2>
        <input id="player-search" type="search" placeholder="Search club for squad information…" />
        <p id="player-message" class="muted-note">Official club squads have not been published by the league. Search is ready for verified player records as soon as they are announced.</p>
      </section>`;
      document.getElementById('player-search').addEventListener('input', event => {
        const query = event.target.value.trim().toLower();
        const matches = NEPAL_CLUBS.filter(club => `${club.name} ${club.city}`.toLower().includes(query));
        document.getElementById('player-message').textContent = query
          ? matches.length
            ? `Squad rosters for ${matches.map(club => club.name).join(', ')} are not published yet.`
            : 'No club matches that search.'
          : 'Official club squads have not been published by the league.';
      });
      return;
    }

    content.innerHTML = `<section class="glass panel league-detail">
      <small class="eyebrow">VERIFIED CLUB RECORDS</small>
      <h2>Stats &amp; achievements</h2>
      <div class="league-facts">
        ${NEPAL_CLUBS.map(club => `<div><strong>${UI.esc(club.name)}</strong><span>${UI.esc(club.achievement)}</span></div>`).join('')}
      </div>
      <p class="muted-note">Season stats, player awards and match records require an official competition schedule and verified match data.</p>
    </section>`;
  }

  tabs.forEach(tab => tab.addEventListener('click', () => show(tab.dataset.tab)));
  show('fixtures');
});
