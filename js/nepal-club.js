const CLUBS = {
  'kathmandu-rayzrs-fc': { name: 'Kathmandu Rayzrs FC', city: 'Kathmandu', province: 'Bagmati', nickname: 'The capital club', achievements: ['2021 NSL champions'] },
  'lalitpur-city-fc': { name: 'Lalitpur City FC', city: 'Lalitpur', province: 'Bagmati', nickname: 'The Lakhey', achievements: ['2023 NSL champions', '2025 NSL champions'] },
  'fc-chitwan': { name: 'FC Chitwan', city: 'Chitwan', province: 'Bagmati', nickname: 'The Panthers', achievements: ['2025 playoff debut'] },
  'pokhara-thunders-fc': { name: 'Pokhara Thunders FC', city: 'Pokhara', province: 'Gandaki', nickname: 'The Thunders', achievements: ['2025 NSL runners-up'] },
  'butwal-lumbini-fc': { name: 'Butwal Lumbini FC', city: 'Butwal', province: 'Lumbini', nickname: 'The Monks', achievements: ['2021 playoffs', 'Fair Play award'] },
  'dhangadhi-fc': { name: 'Dhangadhi FC', city: 'Dhangadhi', province: 'Sudurpashchim', nickname: 'Go Dreamers', achievements: ['Two-time NSL finalist'] },
  'jhapa-fc': { name: 'Jhapa FC', city: 'Jhapa', province: 'Koshi', nickname: 'The Elephants', achievements: ['Women’s team promoted in 2025'] },
  'birgunj-allstars-fc': { name: 'Birgunj Allstars FC', city: 'Birgunj', province: 'Madhesh', nickname: 'New franchise club', achievements: ['Season one founding club'] },
  'karnali-surkhet-fc': { name: 'Karnali Surkhet FC', city: 'Surkhet', province: 'Karnali', nickname: 'New franchise club', achievements: ['Season one founding club'] },
  'dharan-bulls-fc': { name: 'Dharan Bulls FC', city: 'Dharan', province: 'Koshi', nickname: 'New franchise club', achievements: ['Season one founding club'] },
};

document.addEventListener('DOMContentLoaded', () => {
  const id = new URLSearchParams(location.search).get('id');
  const club = CLUBS[id];
  const target = document.getElementById('club-profile');
  if (!club) {
    target.innerHTML = '<p class="glass empty">Club not found.</p>';
    return;
  }
  target.innerHTML = `
    <section class="glass profile club-hero">
      <small class="eyebrow">NEPAL FOOTBALL LEAGUE · CLUB</small>
      <h1>${UI.esc(club.name)}</h1>
      <p class="muted">${UI.esc(club.nickname)} · ${UI.esc(club.city)}, ${UI.esc(club.province)} Province</p>
    </section>
    <div class="profile-grid">
      <section class="glass profile"><h2>Club information</h2>
        <div class="fact"><span class="muted">City</span><b>${UI.esc(club.city)}</b></div>
        <div class="fact"><span class="muted">Province</span><b>${UI.esc(club.province)}</b></div>
        <div class="fact"><span class="muted">Nickname</span><b>${UI.esc(club.nickname)}</b></div>
      </section>
      <section class="glass profile"><h2>Achievements</h2>
        ${club.achievements.map(item => `<div class="fact"><span>★</span><b>${UI.esc(item)}</b></div>`).join('')}
      </section>
      <section class="glass profile"><h2>Squad</h2>
        <p class="muted">Official player names and squad numbers have not been published for this future season.</p>
      </section>
      <section class="glass profile"><h2>Season 2027 stats</h2>
        <p class="muted">Fixtures and match records are not available before the season begins.</p>
      </section>
    </div>`;
});
