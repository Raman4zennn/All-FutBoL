/* Central place for network requests and provider response mapping. */
const ESPN_LEAGUES = [
  { slug: 'eng.1', name: 'English Premier League', code: 'PL' },
  { slug: 'esp.1', name: 'Spanish LaLiga', code: 'PD' },
  { slug: 'ger.1', name: 'German Bundesliga', code: 'BL1' },
  { slug: 'ita.1', name: 'Italian Serie A', code: 'SA' },
  { slug: 'fra.1', name: 'French Ligue 1', code: 'FL1' },
  { slug: 'uefa.champions', name: 'UEFA Champions League', code: 'CL' },
];

const ESPN_BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';

function normalizeEspnEvent(event, league) {
  const competition = event.competitions?.[0] || {};
  const competitors = competition.competitors || [];
  const home = competitors.find(team => team.homeAway === 'home') || {};
  const away = competitors.find(team => team.homeAway === 'away') || {};
  const type = event.status?.type || competition.status?.type || {};
  const state = type.state;
  const detail = `${type.name || ''} ${type.detail || ''} ${type.shortDetail || ''}`;
  const status = state === 'post'
    ? 'FINISHED'
    : state === 'in'
      ? (/half.?time|halftime|break/i.test(detail) ? 'PAUSED' : 'IN_PLAY')
      : 'SCHEDULED';
  const score = value => state !== 'pre' && value !== '' && value != null && Number.isFinite(Number(value))
    ? Number(value)
    : null;
  const homeTeam = home.team || {};
  const awayTeam = away.team || {};

  return {
    id: String(event.id),
    source: 'ESPN',
    espnLeague: league.slug,
    utcDate: event.date || competition.date || null,
    status,
    statusDetail: state === 'pre'
      ? type.description || 'Scheduled'
      : type.shortDetail || type.detail || type.description || '',
    competition: { name: league.name, code: league.code },
    homeTeam: {
      id: homeTeam.id || null,
      name: homeTeam.displayName || homeTeam.name || 'Home',
      crest: homeTeam.logo || homeTeam.logos?.[0]?.href || null,
    },
    awayTeam: {
      id: awayTeam.id || null,
      name: awayTeam.displayName || awayTeam.name || 'Away',
      crest: awayTeam.logo || awayTeam.logos?.[0]?.href || null,
    },
    score: {
      fullTime: { home: score(home.score), away: score(away.score) },
    },
  };
}

async function fetchEspnJson(path) {
  const response = await fetch(`${ESPN_BASE}/${path}`);
  if (!response.ok) throw Error(`ESPN_HTTP_${response.status}`);
  return response.json();
}

window.API = {
  async request(path) {
    if (!APP_CONFIG.apiKey.trim()) throw Error('API_KEY_MISSING');
    const response = await fetch(`${APP_CONFIG.apiBase}${path}`, {
      headers: { 'X-Auth-Token': APP_CONFIG.apiKey },
    });
    if (!response.ok) {
      throw Error(
        response.status === 429
          ? 'RATE_LIMITED'
          : response.status === 403
            ? 'PLAN_RESTRICTED'
            : `HTTP_${response.status}`,
      );
    }
    return response.json();
  },

  async matches(date) {
    if (!APP_CONFIG.apiKey.trim()) return this.scoreboardMatches(date);

    try {
      const response = await this.request(
        `/matches?dateFrom=${encodeURIComponent(date)}&dateTo=${encodeURIComponent(date)}`,
      );
      const matches = response.matches || [];
      if (matches.length) return { matches, source: 'football-data.org' };

      try {
        const scoreboard = await this.scoreboardMatches(date);
        if (scoreboard.matches.length) {
          return {
            ...scoreboard,
            note: 'football-data.org returned no matches; showing ESPN scoreboard data instead.',
          };
        }
      } catch (error) {
        return {
          matches,
          source: 'football-data.org',
          note: `ESPN scoreboard unavailable (${error.message}).`,
        };
      }

      return { matches, source: 'football-data.org', note: 'No matches were listed for this date.' };
    } catch (primaryError) {
      try {
        const scoreboard = await this.scoreboardMatches(date);
        return {
          ...scoreboard,
          note: `football-data.org was unavailable (${primaryError.message}); showing ESPN data.`,
        };
      } catch (fallbackError) {
        throw Error(
          `football-data.org: ${primaryError.message}; ESPN: ${fallbackError.message}`,
        );
      }
    }
  },

  async scoreboardMatches(date) {
    const dateParam = date.replace(/-/g, '');
    const responses = await Promise.allSettled(
      ESPN_LEAGUES.map(async league => {
        const data = await fetchEspnJson(
          `${league.slug}/scoreboard?dates=${encodeURIComponent(dateParam)}`,
        );
        return (data.events || []).map(event => normalizeEspnEvent(event, league));
      }),
    );
    const matches = responses.flatMap(result =>
      result.status === 'fulfilled' ? result.value : [],
    );
    const failures = responses.filter(result => result.status === 'rejected').length;

    if (failures === ESPN_LEAGUES.length) throw Error('ESPN_UNAVAILABLE');

    return {
      matches: matches.sort((a, b) => new Date(a.utcDate) - new Date(b.utcDate)),
      source: 'ESPN',
      note: failures ? `ESPN could not load ${failures} competition(s).` : '',
    };
  },

  async espnMatch(id, leagueSlug) {
    const league = ESPN_LEAGUES.find(item => item.slug === leagueSlug);
    if (!league) throw Error('ESPN_LEAGUE_UNKNOWN');
    const summary = await fetchEspnJson(
      `${league.slug}/summary?event=${encodeURIComponent(id)}`,
    );
    const competition = summary.header?.competitions?.[0];
    if (!competition) throw Error('ESPN_MATCH_UNAVAILABLE');
    const event = {
      id,
      date: competition.date || summary.header.date,
      status: competition.status || summary.header.status,
      competitions: [competition],
    };
    return {
      match: normalizeEspnEvent(event, league),
      summary,
    };
  },

  match(id) {
    return this.request(`/matches/${encodeURIComponent(id)}`);
  },

  async teams() {
    if (APP_CONFIG.apiKey.trim()) {
      try {
        return { ...(await this.request('/competitions/PL/teams')), source: 'football-data.org' };
      } catch (primaryError) {
        const fallback = await this.espnTeams();
        fallback.note = `football-data.org was unavailable (${primaryError.message}); showing ESPN data.`;
        return fallback;
      }
    }

    return this.espnTeams();
  },

  async espnTeams() {
    const responses = await Promise.allSettled(
      ESPN_LEAGUES.map(async league => {
        const data = await fetchEspnJson(`${league.slug}/teams?limit=1000`);
        const entries = data.sports?.[0]?.leagues?.[0]?.teams || [];
        return entries.map(entry => {
          const team = entry.team || entry;
          return {
            id: String(team.id),
            name: team.displayName || team.name || 'Team',
            shortName: team.shortDisplayName || team.abbreviation || '',
            crest: team.logos?.[0]?.href || null,
            area: { name: league.name },
            country: league.name,
            leagueSlug: league.slug,
            source: 'ESPN',
          };
        });
      }),
    );
    const teams = responses.flatMap(result =>
      result.status === 'fulfilled' ? result.value : [],
    );
    const failures = responses.filter(result => result.status === 'rejected').length;
    if (failures === ESPN_LEAGUES.length) throw Error('ESPN_UNAVAILABLE');
    return {
      teams,
      source: 'ESPN',
      note: failures ? `ESPN could not load ${failures} competition(s).` : '',
    };
  },

  async competitions() {
    if (APP_CONFIG.apiKey.trim()) {
      try {
        return {
          ...(await this.request('/competitions')),
          source: 'football-data.org',
        };
      } catch (primaryError) {
        return {
          competitions: ESPN_LEAGUES.map(league => ({
            id: league.slug,
            name: league.name,
            code: league.code,
            area: { name: league.name },
            source: 'ESPN',
          })),
          source: 'ESPN',
          note: `football-data.org was unavailable (${primaryError.message}); showing ESPN competitions.`,
        };
      }
    }

    return {
      competitions: ESPN_LEAGUES.map(league => ({
        id: league.slug,
        name: league.name,
        code: league.code,
        area: { name: league.name },
        source: 'ESPN',
      })),
      source: 'ESPN',
    };
  },

  async team(id, leagueSlug) {
    if (APP_CONFIG.apiKey.trim()) {
      try {
        return {
          ...(await this.request(`/teams/${encodeURIComponent(id)}`)),
          source: 'football-data.org',
        };
      } catch (primaryError) {
        const profile = await this.espnTeam(id, leagueSlug);
        profile.note = `football-data.org was unavailable (${primaryError.message}); showing ESPN data.`;
        return profile;
      }
    }

    return this.espnTeam(id, leagueSlug);
  },

  async espnTeam(id, leagueSlug) {
    const leagues = leagueSlug
      ? ESPN_LEAGUES.filter(league => league.slug === leagueSlug)
      : ESPN_LEAGUES;
    const responses = await Promise.allSettled(
      leagues.map(league => fetchEspnJson(`${league.slug}/teams/${encodeURIComponent(id)}`)),
    );
    const result = responses.find(
      response => response.status === 'fulfilled' && response.value.team,
    );
    if (!result) throw Error('ESPN_TEAM_UNAVAILABLE');

    const team = result.value.team;
    const league = leagues[responses.indexOf(result)];
    return {
      id: String(team.id),
      name: team.displayName || team.name || 'Team',
      shortName: team.shortDisplayName || team.abbreviation || '',
      crest: team.logos?.[0]?.href || null,
      area: { name: league.name },
      country: league.name,
      clubColors: team.color ? `#${team.color}` : '',
      standing: team.standingSummary || '',
      squad: [],
      leagueSlug: league.slug,
      source: 'ESPN',
    };
  },

  async competition(id) {
    if (APP_CONFIG.apiKey.trim()) {
      try {
        return {
          ...(await this.request(`/competitions/${encodeURIComponent(id)}`)),
          source: 'football-data.org',
        };
      } catch (primaryError) {
        const league = ESPN_LEAGUES.find(item => item.slug === id || item.code === id);
        if (!league) throw primaryError;
        return {
          id: league.slug,
          name: league.name,
          code: league.code,
          area: { name: league.name },
          source: 'ESPN',
          note: `football-data.org was unavailable (${primaryError.message}); showing ESPN data.`,
        };
      }
    }

    const league = ESPN_LEAGUES.find(item => item.slug === id || item.code === id);
    if (!league) throw Error('ESPN_LEAGUE_UNKNOWN');
    return {
      id: league.slug,
      name: league.name,
      code: league.code,
      area: { name: league.name },
      source: 'ESPN',
    };
  },

  async news() {
    const feeds = await Promise.allSettled(
      APP_CONFIG.feeds.map(async feed => {
        const url = `${APP_CONFIG.rssProxy}?rss_url=${encodeURIComponent(feed.url)}`;
        const response = await fetch(url);
        if (!response.ok) throw Error('RSS_HTTP');
        const data = await response.json();
        if (data.status !== 'ok') throw Error('RSS_ERROR');
        return (data.items || []).map(item => ({
          title: item.title || 'Untitled',
          link: item.link || '',
          source: feed.name,
          date: item.pubDate || '',
          description: item.description || '',
          category: /transfer|signing|loan|deal|contract/i.test(item.title || '')
            ? 'transfer'
            : 'match',
        }));
      }),
    );
    const all = feeds.flatMap(result =>
      result.status === 'fulfilled' ? result.value : [],
    );
    if (!all.length) throw Error('RSS_UNAVAILABLE');
    return all.sort((a, b) => new Date(b.date) - new Date(a.date));
  },
};

window.explainError = error => ({
  API_KEY_MISSING: 'No API token is configured.',
  RATE_LIMITED: 'The football-data.org rate limit was reached. Wait and refresh.',
  PLAN_RESTRICTED: 'This endpoint or competition is not included in the football-data.org plan.',
  RSS_UNAVAILABLE: 'The RSS feeds or RSS-to-JSON helper could not be reached. Try again later.',
  ESPN_UNAVAILABLE: 'The ESPN scoreboard could not be reached. Check your internet connection and try again.',
  ESPN_MATCH_UNAVAILABLE: 'ESPN did not return details for this match.',
  ESPN_TEAM_UNAVAILABLE: 'ESPN did not return a profile for this team.',
  ESPN_LEAGUE_UNKNOWN: 'The competition for this match was not recognized.',
}[error.message] || `The data source returned an error (${error.message}). Check your connection and API access.`);
