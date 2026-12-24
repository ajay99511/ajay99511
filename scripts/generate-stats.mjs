// Generates the profile's live GitHub stats card (assets/github-stats.svg) and
// the project cards (assets/cards/*.svg). Runs in GitHub Actions every 6h.
//
// Output is deterministic: identical stats produce byte-identical SVGs, so the
// workflow only commits when a number actually changes.
import fs from 'node:fs';
import path from 'node:path';

const USERNAME = process.env.GITHUB_USERNAME || 'ajay99511';
const TOKEN = process.env.GITHUB_TOKEN || '';
const OUT_DIR = path.resolve('assets');
const CARDS_DIR = path.resolve('assets/cards');
const BACKGROUND_IMG = path.resolve('assets/characters/pain.jpg');

const README_PATH = path.resolve('README.md');

// Markup, styling and notebook output inflate byte counts without reflecting
// the code that was written, so they're left out of the language breakdown.
// Liquid comes from imported Shopify theme code rather than original work.
const EXCLUDED_LANGUAGES = new Set(['Jupyter Notebook', 'HTML', 'CSS', 'SCSS', 'Less', 'Liquid']);
const MAX_UPSTREAM_PRS = 8;
const TOP_LANGUAGES = 4;

// Card palette (always-dark surface). The language colors are categorical
// slots validated for this surface: lightness band, chroma, CVD separation,
// and >= 3:1 contrast all pass.
const C = {
  surface: '#0e0a14',
  border: '#2a2233',
  tile: '#17121f',
  tileBorder: '#2c2538',
  ink: '#f5f3f7',
  inkMuted: '#a59fb0',
  inkFaint: '#6f6879',
  accent: '#f43f5e',
  grid: '#2a2233',
  langs: ['#3987e5', '#d95926', '#199e70', '#c98500'],
  other: '#6b6573',
};

async function fetchGraphQLStats(username) {
  const query = `
    query($login: String!, $upstreamPrs: String!) {
      upstream: search(query: $upstreamPrs, type: ISSUE, first: ${MAX_UPSTREAM_PRS}) {
        issueCount
        nodes {
          ... on PullRequest {
            title
            url
            mergedAt
            repository { nameWithOwner stargazerCount }
          }
        }
      }
      user(login: $login) {
        followers { totalCount }
        repositoriesContributedTo(first: 1, includeUserRepositories: false,
          contributionTypes: [COMMIT, PULL_REQUEST, PULL_REQUEST_REVIEW]) { totalCount }
        contributionsCollection {
          totalCommitContributions
          totalPullRequestContributions
          totalPullRequestReviewContributions
          totalIssueContributions
          restrictedContributionsCount
          contributionCalendar {
            totalContributions
            weeks { contributionDays { contributionCount date } }
          }
        }
        repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
          totalCount
          nodes {
            name
            stargazerCount
            forkCount
            languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
              edges { size node { name } }
            }
          }
        }
      }
    }
  `;
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      'User-Agent': `${USERNAME}-profile-stats`,
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query,
      variables: {
        login: username,
        // Merged PRs to repositories the user doesn't own, newest first.
        upstreamPrs: `author:${username} is:pr is:merged -user:${username} sort:updated-desc`,
      },
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (json.errors?.length) throw new Error(json.errors.map((e) => e.message).join('; '));
  const user = json?.data?.user;
  return user ? { ...user, upstream: json.data.upstream } : null;
}

// Current streak: consecutive days with contributions ending today, or ending
// yesterday when today has none yet (the day isn't over).
function computeStreaks(days) {
  let current = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].contributionCount > 0) current++;
    else if (i === days.length - 1) continue;
    else break;
  }
  let longest = 0;
  let run = 0;
  for (const d of days) {
    run = d.contributionCount > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return { current, longest };
}

function computeLanguages(repoNodes) {
  const bytes = {};
  for (const r of repoNodes) {
    for (const e of r.languages?.edges ?? []) {
      if (EXCLUDED_LANGUAGES.has(e.node.name)) continue;
      bytes[e.node.name] = (bytes[e.node.name] || 0) + e.size;
    }
  }
  const total = Object.values(bytes).reduce((a, b) => a + b, 0);
  if (!total) return [];
  const sorted = Object.entries(bytes).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const top = sorted.slice(0, TOP_LANGUAGES).map(([name, size]) => ({ name, share: size / total }));
  const rest = sorted.slice(TOP_LANGUAGES).reduce((a, [, size]) => a + size, 0);
  if (rest > 0) top.push({ name: 'Other', share: rest / total });
  return top;
}

// Returns null when live data is unavailable. The caller then leaves the
// previously generated SVGs untouched instead of publishing invented numbers.
async function gatherGitHubStats() {
  if (!TOKEN) {
    console.warn('GITHUB_TOKEN not set: contribution stats need the GraphQL API.');
    return null;
  }

  let gql;
  try {
    gql = await fetchGraphQLStats(USERNAME);
  } catch (err) {
    console.warn(`GitHub GraphQL fetch failed: ${err.message}`);
    return null;
  }
  const contrib = gql?.contributionsCollection;
  if (!gql || !contrib?.contributionCalendar) {
    console.warn('GitHub GraphQL returned no contribution data.');
    return null;
  }

  const repoNodes = gql.repositories?.nodes ?? [];
  const repoMap = {};
  let totalStars = 0;
  for (const r of repoNodes) {
    repoMap[r.name.toLowerCase()] = { stars: r.stargazerCount, forks: r.forkCount };
    totalStars += r.stargazerCount;
  }

  const weeks = contrib.contributionCalendar.weeks;
  const days = weeks.flatMap((w) => w.contributionDays);
  const weekly = weeks.slice(-52).map((w) => ({
    start: w.contributionDays[0]?.date ?? '',
    count: w.contributionDays.reduce((a, d) => a + d.contributionCount, 0),
  }));

  return {
    username: USERNAME,
    publicRepos: gql.repositories.totalCount,
    followers: gql.followers.totalCount,
    totalStars,
    contributions: contrib.contributionCalendar.totalContributions,
    commits: contrib.totalCommitContributions,
    prs: contrib.totalPullRequestContributions,
    reviews: contrib.totalPullRequestReviewContributions,
    issues: contrib.totalIssueContributions,
    privateContributions: contrib.restrictedContributionsCount,
    contributedTo: gql.repositoriesContributedTo.totalCount,
    upstreamMerged: gql.upstream?.issueCount ?? 0,
    upstreamPrs: (gql.upstream?.nodes ?? [])
      .filter((n) => n?.url)
      .map((n) => ({
        title: n.title,
        url: n.url,
        repo: n.repository.nameWithOwner,
        repoStars: n.repository.stargazerCount,
        mergedAt: (n.mergedAt ?? '').slice(0, 10),
      })),
    streaks: computeStreaks(days),
    weekly,
    languages: computeLanguages(repoNodes),
    repoMap,
  };
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function compact(n) {
  if (n < 10000) return n.toLocaleString('en-US');
  if (n < 1e6) return `${(n / 1e3).toFixed(1).replace(/\.0$/, '')}K`;
  return `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
}

function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

// --- Stats card ------------------------------------------------------------

const W = 1200;
const H = 580;
const PAD = 40;
const CONTENT_W = 712; // left column; the background art owns the right side

function renderTile(x, y, w, h, label, value) {
  return `<g transform="translate(${x}, ${y})">
    <rect width="${w}" height="${h}" rx="10" fill="${C.tile}" fill-opacity="0.92" stroke="${C.tileBorder}"/>
    <text x="18" y="32" class="label">${escapeXml(label)}</text>
    <text x="18" y="72" class="value">${escapeXml(value)}</text>
  </g>`;
}

function renderTiles(stats, top) {
  const cols = 4;
  const gap = 14;
  const w = (CONTENT_W - gap * (cols - 1)) / cols;
  const h = 92;
  const tiles = [
    ['Contributions', compact(stats.contributions)],
    ['Commits', compact(stats.commits)],
    ['Pull requests', compact(stats.prs)],
    ['Code reviews', compact(stats.reviews)],
    ['Current streak', plural(stats.streaks.current, 'day')],
    ['Longest streak', plural(stats.streaks.longest, 'day')],
    ['Merged OSS PRs', compact(stats.upstreamMerged)],
    ['Stars earned', compact(stats.totalStars)],
  ];
  return tiles
    .map(([label, value], i) =>
      renderTile(PAD + (i % cols) * (w + gap), top + Math.floor(i / cols) * (h + gap), w, h, label, value)
    )
    .join('\n  ');
}

// Single-series bar chart: one hue, thin bars, rounded data end only, a
// recessive baseline, quarterly month ticks and one direct label (the peak).
function renderWeeklyChart(weekly, top) {
  const chartH = 84;
  const base = top + 30 + chartH;
  const n = weekly.length;
  const pitch = CONTENT_W / n;
  const barW = Math.max(2, pitch - 2); // 2px surface gap between bars
  const max = Math.max(1, ...weekly.map((w) => w.count));
  const peakIdx = weekly.findIndex((w) => w.count === max);

  const bars = weekly
    .map((w, i) => {
      if (w.count === 0) return '';
      const h = Math.max(2, (w.count / max) * chartH);
      const x = PAD + i * pitch;
      const r = Math.min(4, barW / 2, h);
      // flat on the baseline, rounded at the data end
      return `<path d="M${x.toFixed(1)},${base} v${-(h - r).toFixed(1)} q0,${-r} ${r},${-r} h${(barW - 2 * r).toFixed(1)} q${r},0 ${r},${r} v${(h - r).toFixed(1)} z" fill="${C.accent}"/>`;
    })
    .join('');

  const months = [];
  let lastMonth = '';
  weekly.forEach((w, i) => {
    const m = w.start.slice(0, 7);
    if (m && m !== lastMonth) {
      const month = Number(m.slice(5, 7));
      if (lastMonth && [1, 4, 7, 10].includes(month)) {
        const label = new Date(`${m}-01T00:00:00Z`).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
        months.push(`<text x="${(PAD + i * pitch).toFixed(1)}" y="${base + 22}" class="tick">${label}</text>`);
      }
      lastMonth = m;
    }
  });

  const peakX = PAD + peakIdx * pitch + barW / 2;
  const peakAnchor = peakX > PAD + CONTENT_W - 60 ? 'end' : peakX < PAD + 60 ? 'start' : 'middle';
  const peakLabel =
    max > 0 && weekly[peakIdx].count > 0
      ? `<text x="${peakX.toFixed(1)}" y="${base - chartH - 8}" text-anchor="${peakAnchor}" class="tick">Peak ${max}</text>`
      : '';

  return `<text x="${PAD}" y="${top + 6}" class="section">Weekly contributions · last 52 weeks</text>
  ${peakLabel}
  ${bars}
  <line x1="${PAD}" y1="${base + 0.5}" x2="${PAD + CONTENT_W}" y2="${base + 0.5}" stroke="${C.grid}"/>
  ${months.join('')}`;
}

// Part-to-whole: thin segmented bar with a 2px surface gap between parts, and
// a legend that carries name + share so identity is never color alone.
function renderLanguages(languages, top) {
  if (!languages.length) return '';
  const barY = top + 22;
  const gap = 2;
  const usable = CONTENT_W - gap * (languages.length - 1);
  let x = PAD;
  const segs = languages
    .map((l, i) => {
      const w = Math.max(1, l.share * usable);
      const color = l.name === 'Other' ? C.other : C.langs[i];
      const seg = `<rect x="${x.toFixed(1)}" y="${barY}" width="${w.toFixed(1)}" height="8" rx="4" fill="${color}"/>`;
      x += w + gap;
      return seg;
    })
    .join('');

  const itemW = CONTENT_W / languages.length;
  const legend = languages
    .map((l, i) => {
      const color = l.name === 'Other' ? C.other : C.langs[i];
      const lx = PAD + i * itemW;
      return `<circle cx="${lx + 5}" cy="${barY + 37}" r="5" fill="${color}"/>
    <text x="${lx + 16}" y="${barY + 42}" class="legend">${escapeXml(l.name)} <tspan fill="${C.inkMuted}">${(l.share * 100).toFixed(1)}%</tspan></text>`;
    })
    .join('\n    ');

  return `<text x="${PAD}" y="${top + 6}" class="section">Languages · by code size across public repos</text>
  ${segs}
  ${legend}`;
}

function renderStatsCardSVG(stats, bgDataUri) {
  const langSummary = stats.languages.map((l) => `${l.name} ${(l.share * 100).toFixed(0)}%`).join(', ');
  const alt =
    `GitHub stats for ${stats.username} over the last 12 months: ${stats.contributions} contributions, ` +
    `${stats.commits} commits, ${stats.prs} pull requests, ${stats.reviews} code reviews, ${stats.issues} issues. ` +
    `Current streak ${stats.streaks.current} days, longest ${stats.streaks.longest} days. ` +
    `${stats.upstreamMerged} pull requests merged into other projects; contributed to ${stats.contributedTo} other repositories. ` +
    `${stats.publicRepos} public repos, ${stats.totalStars} stars, ${stats.followers} followers. ` +
    (stats.privateContributions ? `Plus ${stats.privateContributions} private contributions. ` : '') +
    `Languages: ${langSummary}.`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t d">
  <title id="t">GitHub stats for @${escapeXml(stats.username)}</title>
  <desc id="d">${escapeXml(alt)}</desc>
  <defs>
    <clipPath id="frame"><rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="16"/></clipPath>
    <linearGradient id="fadeX" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#fff" stop-opacity="0"/>
      <stop offset="0.45" stop-color="#fff" stop-opacity="0.85"/>
      <stop offset="1" stop-color="#fff" stop-opacity="1"/>
    </linearGradient>
    <mask id="artMask"><rect x="600" y="0" width="${W - 600}" height="${H}" fill="url(#fadeX)"/></mask>
    <radialGradient id="glow" cx="78%" cy="42%" r="45%">
      <stop offset="0" stop-color="${C.accent}" stop-opacity="0.16"/>
      <stop offset="1" stop-color="${C.accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <style>
    text { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; fill: ${C.ink}; }
    .title { font-size: 28px; font-weight: 700; }
    .sub { font-size: 16px; fill: ${C.inkMuted}; }
    .label { font-size: 15px; fill: ${C.inkMuted}; }
    .value { font-size: 32px; font-weight: 600; }
    .section { font-size: 16px; font-weight: 600; }
    .tick { font-size: 13px; fill: ${C.inkMuted}; }
    .legend { font-size: 15px; }
    .tag { font-size: 13px; font-weight: 600; letter-spacing: 3px; fill: ${C.accent}; }
  </style>

  <g clip-path="url(#frame)">
    <rect width="${W}" height="${H}" fill="${C.surface}"/>
    <rect width="${W}" height="${H}" fill="url(#glow)"/>
    <image href="${bgDataUri}" x="${W - H - 10}" y="0" width="${H}" height="${H}" preserveAspectRatio="xMidYMid slice" mask="url(#artMask)"/>
  </g>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16" fill="none" stroke="${C.border}"/>

  <text x="${PAD}" y="58" class="title">GitHub activity</text>
  <text x="${PAD}" y="86" class="sub">@${escapeXml(stats.username)} · ${plural(stats.publicRepos, 'public repo')} · ${plural(stats.followers, 'follower')} · contributed to ${plural(stats.contributedTo, 'other repo')}</text>

  ${renderTiles(stats, 110)}
  ${renderWeeklyChart(stats.weekly, 336)}
  ${renderLanguages(stats.languages, 498)}

  <text x="${W - 28}" y="${H - 24}" text-anchor="end" class="tag">PAIN · DEVA PATH</text>
  <text x="${PAD + CONTENT_W}" y="56" text-anchor="end" class="tick">Last 12 months${stats.privateContributions ? ` · +${compact(stats.privateContributions)} private` : ''}</text>
</svg>
`;
}

// --- Project cards -----------------------------------------------------------

function renderProjectCardSVG(card, stats) {
  const palette = {
    ai: { accent: '#f43f5e', accent2: '#c084fc', bg1: '#160612', bg2: '#08040c' },
    mobile: { accent: '#38bdf8', accent2: '#8b5cf6', bg1: '#050b1f', bg2: '#040612' },
    web: { accent: '#34d399', accent2: '#38bdf8', bg1: '#041614', bg2: '#030812' },
  };
  const { accent, accent2, bg1, bg2 } = palette[card.faction] || palette.mobile;
  const repoInfo = card.repoKey ? stats.repoMap[card.repoKey.toLowerCase()] || null : null;
  const starBadge = repoInfo ? `★ ${repoInfo.stars}` : card.rank;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 385 205" width="385" height="205" role="img" aria-label="${escapeXml(card.title)}">
  <defs>
    <linearGradient id="cbg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </linearGradient>
    <filter id="cg" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="2" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <style>
    .t { font-family: 'Segoe UI', system-ui, sans-serif; font-weight: 800; }
    .s { font-family: 'Segoe UI', system-ui, sans-serif; font-weight: 500; }
    .m { font-family: 'JetBrains Mono', 'Fira Code', monospace; }
  </style>

  <polygon points="16,4 369,4 381,16 381,189 369,201 16,201 4,189 4,16" fill="url(#cbg)" stroke="${accent}" stroke-width="1.6"/>
  <polygon points="20,9 365,9 376,20 376,185 365,196 20,196 9,185 9,20" fill="none" stroke="${accent2}" stroke-opacity="0.35" stroke-width="0.9"/>

  <!-- Animated Top Energy Bar -->
  <rect x="20" y="16" width="60" height="3" rx="1.5" fill="${accent}" filter="url(#cg)">
    <animate attributeName="width" values="40;88;40" dur="3.2s" repeatCount="indefinite"/>
  </rect>

  <text x="20" y="42" fill="#f8fafc" font-size="16" class="t">${escapeXml(card.title)}</text>
  <rect x="292" y="24" width="74" height="22" rx="4" fill="#020617" stroke="${accent}" stroke-opacity="0.7"/>
  <text x="329" y="39" text-anchor="middle" fill="${accent}" font-size="10.5" class="m" font-weight="700">${escapeXml(starBadge)}</text>

  <text x="20" y="62" fill="${accent2}" font-size="11" class="m">${escapeXml(card.subtitle)}</text>
  <text x="20" y="84" fill="${accent}" font-size="10.5" class="m" font-weight="700">${escapeXml(card.pattern)}</text>

  <text x="20" y="110" fill="#cbd5e1" font-size="12" class="s">${escapeXml(card.line1)}</text>
  <text x="20" y="130" fill="#cbd5e1" font-size="12" class="s">${escapeXml(card.line2)}</text>

  <rect x="20" y="154" width="345" height="28" rx="5" fill="#020617" fill-opacity="0.82" stroke="${accent}" stroke-opacity="0.35"/>
  <text x="30" y="172" fill="#e2e8f0" font-size="10.5" class="m">${escapeXml(card.stack)}</text>
</svg>
`;
}

const PROJECT_CARDS = [
  // AI, AGENTS & ML. Only public repositories get a card; private work is
  // listed (unlinked) in the README architecture table instead.
  {
    file: 'paw.svg',
    repoKey: 'PAW',
    faction: 'ai',
    rank: 'S-RANK',
    title: '🤖 PAW',
    subtitle: '[SYSTEM] LOCAL-FIRST MULTI-AGENT ASSISTANT',
    pattern: 'ARCH: Agent Crew · Layered Memory · Gateway',
    line1: 'Personal agent workbench: desktop app, API,',
    line2: 'vector memory and pluggable local/cloud LLMs.',
    stack: 'FastAPI · LiteLLM · Qdrant · Ollama · Tauri',
  },
  {
    file: 'agent-cinema.svg',
    repoKey: 'agent-cinema',
    faction: 'ai',
    rank: 'S-RANK',
    title: '🎞️ Agentic Cinema',
    subtitle: '[SYSTEM] SCREENPLAY ANALYSIS AGENT',
    pattern: 'ARCH: ADK Agent · ClickHouse MCP · Cloud Run',
    line1: 'Maps a draft against a film corpus; every',
    line2: 'number comes from live SQL, never the LLM.',
    stack: 'Gemini (Vertex ADK) · ClickHouse · MCP',
  },
  {
    file: 'dtriage.svg',
    repoKey: 'dtriage',
    faction: 'ai',
    rank: 'A-RANK',
    title: '🗂️ dtriage',
    subtitle: '[SYSTEM] DOWNLOADS TRIAGE DAEMON',
    pattern: 'ARCH: Local Daemon · Dry-Run by Default',
    line1: 'Rust background agent that sorts downloads',
    line2: 'with rules + optional LLM suggestions.',
    stack: 'Rust · SQLite · OS Keyring · LLM',
  },
  {
    file: 'dl-algorithms.svg',
    repoKey: 'DL_Algorithms',
    faction: 'ai',
    rank: 'S-RANK',
    title: '🧮 DL_Algorithms',
    subtitle: '[SCROLL] DEEP LEARNING FROM SCRATCH',
    pattern: 'PATTERN: Manual Backprop · Vectorized Math',
    line1: 'Core neural architectures & optimizers',
    line2: 'implemented from scratch without frameworks.',
    stack: 'Python · NumPy · Jupyter',
  },

  // MOBILE & DESKTOP
  {
    file: 'fastbeat.svg',
    repoKey: 'FastBeat',
    faction: 'mobile',
    rank: 'S-RANK',
    title: '🎵 FastBeat',
    subtitle: '[QUEST] OFFLINE ANDROID MEDIA PLAYER',
    pattern: 'ARCH: MVVM · Clean Arch · Hilt DI · UDF',
    line1: 'Low-latency offline video/audio player with',
    line2: 'PiP, analytics, ringtone maker & Media3.',
    stack: 'Kotlin 2.2 · Compose · Media3 · Room',
  },
  {
    file: 'chronos-planner.svg',
    repoKey: 'chronos_planner',
    faction: 'mobile',
    rank: 'S-RANK',
    title: '⏱️ Chronos Planner',
    subtitle: '[QUEST] ENERGY-AWARE TIME MANAGER',
    pattern: 'ARCH: Clean Arch · Drift DAO · 21 ADRs',
    line1: 'Cross-platform planner with OS alarms,',
    line2: 'energy time-blocking & receipt OCR returns.',
    stack: 'Flutter 3 · Dart · Provider · Drift',
  },
  {
    file: 'dayvault.svg',
    repoKey: 'DayVault',
    faction: 'mobile',
    rank: 'S-RANK',
    title: '🔐 DayVault',
    subtitle: '[QUEST] LOCAL-FIRST ENCRYPTED JOURNAL',
    pattern: 'ARCH: Feature-Layered · AES-256-GCM',
    line1: 'Journal sealed with AES-GCM under PBKDF2',
    line2: 'PIN keys; biometric PIN recovery; ObjectBox.',
    stack: 'Flutter 3 · Riverpod 3 · ObjectBox · Crypto',
  },
  {
    file: 'universal-remote.svg',
    repoKey: 'remoteControl',
    faction: 'mobile',
    rank: 'S-RANK',
    title: '📺 Universal Remote',
    subtitle: '[QUEST] WI-FI SMART-TV CONTROLLER',
    pattern: 'ARCH: Protocol Adapter · TOFU TLS Pinning',
    line1: 'Discovers Roku, Samsung, LG & Vizio TVs via',
    line2: 'mDNS/SSDP and speaks native ECP/WS protocols.',
    stack: 'Flutter 3 · Riverpod 3 · mDNS · WebSockets',
  },
  {
    file: 'filmrave.svg',
    repoKey: 'Film_Rave',
    faction: 'mobile',
    rank: 'S-RANK',
    title: '🎬 FilmRave',
    subtitle: '[QUEST] CONSENT-FIRST MOVIE CIRCLES',
    pattern: 'ARCH: Multi-Client · Modular Monolith API',
    line1: 'Private movie circles, ratings & live chat',
    line2: 'backed by NestJS, Prisma & GCP Cloud Run.',
    stack: 'Flutter · Next.js · NestJS · Prisma · Socket.IO',
  },
  {
    file: 'md-explorer.svg',
    repoKey: 'md_doc_viewer',
    faction: 'mobile',
    rank: 'A-RANK',
    title: '📄 MD Explorer',
    subtitle: '[QUEST] MARKDOWN LIBRARY & READER',
    pattern: 'ARCH: Reactive State · Local File Index',
    line1: 'Distraction-free cross-platform Markdown',
    line2: 'document organizer and fast local reader.',
    stack: 'Flutter 3 · Dart · Riverpod 2',
  },

  // WEB
  {
    file: 'portifolio.svg',
    repoKey: 'portifolio',
    faction: 'web',
    rank: 'S-RANK',
    title: '🌐 Engineering Portfolio',
    subtitle: '[WEB] PORTFOLIO & TECHNICAL BLOG',
    pattern: 'ARCH: Next.js App Router · Content SSG',
    line1: 'Interactive showcase with algorithmic UI',
    line2: 'replicas, system design blogs & Vitest.',
    stack: 'Next.js 16 · React 19 · Tailwind v4 · Vitest',
  },
  {
    file: 'repopulse.svg',
    repoKey: 'RepoPulse',
    faction: 'web',
    rank: 'A-RANK',
    title: '📊 RepoPulse',
    subtitle: '[WEB] GITHUB REPOSITORY DASHBOARD',
    pattern: 'ARCH: Next.js SSR · OAuth · Zustand Store',
    line1: 'Personal GitHub telemetry & repository',
    line2: 'health dashboard with OAuth integration.',
    stack: 'Next.js 14 · NextAuth · Zustand',
  },
];

// --- README: open-source contributions ------------------------------------

const OSS_START = '<!-- OSS:START -->';
const OSS_END = '<!-- OSS:END -->';

function escapeMd(str) {
  return String(str).replace(/[|[\]<>`*_\\]/g, (c) => `\\${c}`);
}

// Rewrites only the text between the OSS markers. With no merged upstream PRs
// the block is left empty, so the section (heading included) disappears.
function updateReadmeContributions(stats) {
  if (!fs.existsSync(README_PATH)) return;
  const readme = fs.readFileSync(README_PATH, 'utf8');
  const a = readme.indexOf(OSS_START);
  const b = readme.indexOf(OSS_END);
  if (a === -1 || b === -1 || b < a) {
    console.warn('README has no OSS markers; skipping contributions section.');
    return;
  }
  let body = '';
  if (stats.upstreamPrs.length) {
    const rows = stats.upstreamPrs
      .map(
        (pr) =>
          `| [${escapeMd(pr.repo)}](https://github.com/${pr.repo}) | [${escapeMd(pr.title)}](${pr.url}) | ${pr.mergedAt} |`
      )
      .join('\n');
    const more =
      stats.upstreamMerged > stats.upstreamPrs.length
        ? `\n\n[All ${stats.upstreamMerged} merged pull requests →](https://github.com/search?q=${encodeURIComponent(
            `author:${stats.username} is:pr is:merged -user:${stats.username}`
          )}&type=pullrequests)`
        : '';
    body =
      '\n### `08. OPEN SOURCE CONTRIBUTIONS`\n\n' +
      '> Pull requests merged into projects I don\'t own. Updated automatically.\n\n' +
      '| Project | Pull request | Merged |\n|---|---|---|\n' +
      rows +
      more +
      '\n';
  }
  const next = readme.slice(0, a + OSS_START.length) + body + readme.slice(b);
  if (next !== readme) fs.writeFileSync(README_PATH, next, 'utf8');
}

function loadDataUri(filePath) {
  return `data:image/jpeg;base64,${fs.readFileSync(filePath).toString('base64')}`;
}

async function main() {
  const stats = await gatherGitHubStats();
  if (!stats) {
    // Keep the last published SVGs rather than overwrite them with guesses.
    console.warn('No live stats; leaving existing SVGs unchanged.');
    return;
  }

  fs.mkdirSync(CARDS_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(OUT_DIR, 'github-stats.svg'),
    renderStatsCardSVG(stats, loadDataUri(BACKGROUND_IMG)),
    'utf8'
  );
  for (const card of PROJECT_CARDS) {
    fs.writeFileSync(path.join(CARDS_DIR, card.file), renderProjectCardSVG(card, stats), 'utf8');
  }
  updateReadmeContributions(stats);

  console.log(
    `Stats for @${stats.username}: ${stats.contributions} contributions, ${stats.commits} commits, ` +
      `${stats.prs} PRs (${stats.upstreamMerged} merged upstream), ${stats.reviews} reviews, streak ${stats.streaks.current}/${stats.streaks.longest}d, ` +
      `${stats.publicRepos} repos, ${stats.totalStars} stars, ${stats.followers} followers`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
