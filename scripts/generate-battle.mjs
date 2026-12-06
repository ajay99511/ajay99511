import fs from 'node:fs';
import path from 'node:path';

const USERNAME = process.env.GITHUB_USERNAME || 'ajay99511';
const TOKEN = process.env.GITHUB_TOKEN || '';
const OUT_DIR = path.resolve('assets');
const CARDS_DIR = path.resolve('assets/cards');
const PAIN_IMG_PATH = path.resolve('assets/characters/pain.jpg');
const JINWOO_IMG_PATH = path.resolve('assets/characters/jinwoo.jpg');

const headers = {
  'User-Agent': 'ajay99511-profile-war-generator',
  Accept: 'application/vnd.github+json',
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
};

async function fetchJson(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status} for ${url}`);
  }
  return res.json();
}

async function fetchGraphQLStats(username) {
  if (!TOKEN) return null;
  const query = `
    query($login: String!) {
      user(login: $login) {
        contributionsCollection {
          totalCommitContributions
          totalPullRequestContributions
          totalIssueContributions
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                contributionCount
                date
              }
            }
          }
        }
        repositories(first: 100, ownerAffiliations: OWNER, isFork: false) {
          totalCount
          nodes {
            name
            stargazerCount
            forkCount
            primaryLanguage {
              name
            }
          }
        }
        followers {
          totalCount
        }
      }
    }
  `;
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query, variables: { login: username } }),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json?.data?.user || null;
}

function computeStreak(weeks) {
  if (!Array.isArray(weeks)) return 0;
  const days = weeks.flatMap((w) => w.contributionDays || []);
  let streak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].contributionCount > 0) {
      streak++;
    } else if (i < days.length - 1) {
      break;
    }
  }
  return streak;
}

async function gatherGitHubStats() {
  let user = null;
  let repos = [];
  let events = [];
  let gql = null;

  try {
    [user, repos, events, gql] = await Promise.all([
      fetchJson(`https://api.github.com/users/${USERNAME}`),
      fetchJson(`https://api.github.com/users/${USERNAME}/repos?per_page=100&type=owner`),
      fetchJson(`https://api.github.com/users/${USERNAME}/events/public?per_page=100`).catch(() => []),
      fetchGraphQLStats(USERNAME).catch(() => null),
    ]);
  } catch (err) {
    console.warn(`Warning: Live GitHub fetch failed (${err.message}). Using fallback stats.`);
  }

  const publicRepos = gql?.repositories?.totalCount ?? user?.public_repos ?? 52;
  const followers = gql?.followers?.totalCount ?? user?.followers ?? 13;

  const repoNodes = gql?.repositories?.nodes ?? repos ?? [];
  const repoMap = {};
  for (const r of repoNodes) {
    if (r?.name) {
      repoMap[r.name.toLowerCase()] = {
        stars: r.stargazerCount ?? r.stargazers_count ?? 0,
        forks: r.forkCount ?? r.forks_count ?? 0,
      };
    }
  }

  const totalStars = repoNodes.reduce(
    (sum, r) => sum + (r.stargazerCount ?? r.stargazers_count ?? 0),
    0
  );
  const totalForks = repoNodes.reduce(
    (sum, r) => sum + (r.forkCount ?? r.forks_count ?? 0),
    0
  );

  const langCounts = {};
  for (const r of repoNodes) {
    const lang = r.primaryLanguage?.name || r.language;
    if (lang) langCounts[lang] = (langCounts[lang] || 0) + 1;
  }
  const topLang =
    Object.entries(langCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Python';

  const recentPushCommits = Array.isArray(events)
    ? events
        .filter((e) => e.type === 'PushEvent')
        .reduce((sum, e) => sum + (e.payload?.commits?.length || 1), 0)
    : 0;

  const yearlyContributions =
    gql?.contributionsCollection?.contributionCalendar?.totalContributions ??
    Math.max(recentPushCommits * 6, publicRepos * 14);

  const commits =
    gql?.contributionsCollection?.totalCommitContributions ??
    Math.max(recentPushCommits, Math.round(yearlyContributions * 0.78));

  const prs =
    gql?.contributionsCollection?.totalPullRequestContributions ??
    (Array.isArray(events)
      ? events.filter((e) => e.type === 'PullRequestEvent').length
      : 4);

  const issues =
    gql?.contributionsCollection?.totalIssueContributions ??
    (Array.isArray(events)
      ? events.filter((e) => e.type === 'IssuesEvent').length
      : 3);

  const streak = gql
    ? computeStreak(gql.contributionsCollection?.contributionCalendar?.weeks)
    : Math.min(30, Math.max(3, Math.round(recentPushCommits / 2)));

  return {
    username: USERNAME,
    publicRepos,
    followers,
    totalStars,
    totalForks,
    topLang,
    yearlyContributions,
    commits,
    prs,
    issues,
    streak,
    repoMap,
    updatedAt: new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC',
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

function loadBase64Image(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing character image: ${filePath}`);
  }
  const buf = fs.readFileSync(filePath);
  return `data:image/jpeg;base64,${buf.toString('base64')}`;
}

function buildBattleMetrics(stats) {
  const painPower =
    stats.publicRepos * 42 +
    stats.totalStars * 65 +
    stats.totalForks * 35 +
    (stats.prs + stats.issues) * 28 +
    320;

  const jinwooPower =
    stats.yearlyContributions * 5 +
    stats.commits * 4 +
    stats.streak * 45 +
    stats.followers * 38 +
    320;

  const totalPower = Math.max(1, painPower + jinwooPower);
  const painShare = Math.min(72, Math.max(28, Math.round((painPower / totalPower) * 100)));
  const jinwooShare = 100 - painShare;

  const monarchLevel = Math.max(
    1,
    Math.min(999, Math.floor(stats.yearlyContributions / 4) + stats.publicRepos)
  );
  const shadowCount = Math.max(7, Math.min(999, stats.commits + stats.streak * 3));
  const pathsActive = Math.min(6, Math.max(1, Math.ceil(stats.publicRepos / 9)));

  const leader =
    jinwooShare > painShare
      ? 'SHADOW MONARCH SURGING'
      : painShare > jinwooShare
      ? 'CHIBAKU TENSEI DOMINATING'
      : 'QUANTUM EQUILIBRIUM';

  const battleLog =
    jinwooShare >= painShare
      ? `ARISE // ${shadowCount} Shadow Soldiers deployed (${stats.commits} commits, ${stats.streak}d streak) vs ${stats.publicRepos} Chibaku nodes.`
      : `SHINRA TENSEI // ${stats.publicRepos} repos &amp; ${stats.totalStars} stars amplify Rinnegan gravity vs ${shadowCount} shadows.`;

  return {
    painPower,
    jinwooPower,
    painShare,
    jinwooShare,
    monarchLevel,
    shadowCount,
    pathsActive,
    leader,
    battleLog,
  };
}

function generateRainLines() {
  const drops = [];
  for (let i = 0; i < 24; i++) {
    const x = 35 + ((i * 23) % 480);
    const y = 95 + ((i * 47) % 360);
    const len = 14 + (i % 4) * 6;
    const dur = (1.1 + (i % 5) * 0.25).toFixed(2);
    const delay = ((i % 7) * 0.22).toFixed(2);
    drops.push(
      `<line x1="${x}" y1="${y}" x2="${x - 6}" y2="${y + len}" stroke="#fda4af" stroke-width="1" stroke-opacity="0.22">
        <animate attributeName="y1" values="${y};${y + 85};${y}" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/>
        <animate attributeName="y2" values="${y + len};${y + len + 85};${y + len}" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/>
        <animate attributeName="stroke-opacity" values="0;0.32;0" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/>
      </line>`
    );
  }
  return drops.join('\n      ');
}

function generateShadowEmbers() {
  const embers = [];
  for (let i = 0; i < 24; i++) {
    const cx = 680 + ((i * 23) % 480);
    const cy = 470 - ((i * 37) % 320);
    const r = (1.4 + (i % 3) * 0.9).toFixed(1);
    const dur = (2.1 + (i % 5) * 0.45).toFixed(2);
    const delay = ((i % 6) * 0.32).toFixed(2);
    const color = i % 3 === 0 ? '#38bdf8' : '#a855f7';
    embers.push(
      `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}" opacity="0.75">
        <animate attributeName="cy" values="${cy};${cy - 75}" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0;0.9;0" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/>
      </circle>`
    );
  }
  return embers.join('\n      ');
}

function generateSixPathsNodes(activeCount) {
  const coords = [
    [400, 145],
    [432, 200],
    [445, 265],
    [435, 330],
    [405, 390],
    [365, 435],
  ];
  return coords
    .map(([x, y], idx) => {
      const active = idx < activeCount;
      const delay = (idx * 0.3).toFixed(2);
      return `<g transform="translate(${x}, ${y})">
        <circle r="9" fill="#09040f" stroke="${active ? '#f43f5e' : '#334155'}" stroke-width="1.4">
          <animate attributeName="r" values="8;10.5;8" dur="2.6s" begin="${delay}s" repeatCount="indefinite"/>
        </circle>
        <circle r="4.5" fill="none" stroke="${active ? '#c084fc' : '#334155'}" stroke-width="0.9"/>
        <circle r="2" fill="${active ? '#fb7185' : '#475569'}"/>
      </g>`;
    })
    .join('\n      ');
}

function renderHeroBattleSVG(stats, metrics, painDataUri, jinwooDataUri) {
  const clashX = Math.round(470 + ((metrics.painShare - 28) / 44) * 260);
  const rainSvg = generateRainLines();
  const emberSvg = generateShadowEmbers();
  const pathsSvg = generateSixPathsNodes(metrics.pathsActive);

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1200 620" width="1200" height="620" role="img" aria-label="Futuristic Pain vs Sung Jin-Woo Live GitHub War for ${escapeXml(stats.username)}">
  <defs>
    <linearGradient id="bgArena" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#09030a"/>
      <stop offset="48%" stop-color="#110618"/>
      <stop offset="52%" stop-color="#07081c"/>
      <stop offset="100%" stop-color="#030612"/>
    </linearGradient>

    <radialGradient id="painGlow" cx="20%" cy="50%" r="42%">
      <stop offset="0%" stop-color="#f43f5e" stop-opacity="0.34"/>
      <stop offset="50%" stop-color="#9333ea" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#09030a" stop-opacity="0"/>
    </radialGradient>

    <radialGradient id="jinwooGlow" cx="80%" cy="50%" r="42%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.30"/>
      <stop offset="50%" stop-color="#7c3aed" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#030612" stop-opacity="0"/>
    </radialGradient>

    <radialGradient id="clashCore" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="1"/>
      <stop offset="22%" stop-color="#f472b6" stop-opacity="0.92"/>
      <stop offset="55%" stop-color="#38bdf8" stop-opacity="0.52"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </radialGradient>

    <linearGradient id="painBar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#991b1b"/>
      <stop offset="60%" stop-color="#e11d48"/>
      <stop offset="100%" stop-color="#fb7185"/>
    </linearGradient>

    <linearGradient id="jinwooBar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="50%" stop-color="#7c3aed"/>
      <stop offset="100%" stop-color="#4c1d95"/>
    </linearGradient>

    <linearGradient id="hudGlass" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#0f172a" stop-opacity="0.86"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="0.95"/>
    </linearGradient>

    <linearGradient id="scanlineGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0"/>
      <stop offset="50%" stop-color="#38bdf8" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
    </linearGradient>

    <filter id="glowStrong" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="5.5" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>

    <filter id="glowSoft" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="2.5" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>

    <clipPath id="frameClip">
      <rect x="6" y="6" width="1188" height="608" rx="18"/>
    </clipPath>

    <clipPath id="painPortraitClip">
      <polygon points="82,118 312,118 342,148 342,418 312,448 82,448 52,418 52,148"/>
    </clipPath>

    <clipPath id="jinwooPortraitClip">
      <polygon points="888,118 1118,118 1148,148 1148,418 1118,448 888,448 858,418 858,148"/>
    </clipPath>
  </defs>

  <style>
    .title { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; font-weight: 800; letter-spacing: 1.6px; }
    .mono { font-family: 'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace; }
    .pulse-ring { animation: pulseRing 2.5s ease-out infinite; transform-origin: center; }
    .float-hud { animation: floatHud 3.8s ease-in-out infinite; }
    @keyframes pulseRing {
      0% { transform: scale(0.85); opacity: 0.9; }
      100% { transform: scale(1.65); opacity: 0; }
    }
    @keyframes floatHud {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-4px); }
    }
  </style>

  <g clip-path="url(#frameClip)">
    <rect x="0" y="0" width="1200" height="620" fill="url(#bgArena)"/>
    <rect x="0" y="0" width="1200" height="620" fill="url(#painGlow)"/>
    <rect x="0" y="0" width="1200" height="620" fill="url(#jinwooGlow)"/>

    <g stroke="#94a3b8" stroke-opacity="0.06" stroke-width="1">
      <line x1="0" y1="455" x2="1200" y2="455"/>
      <line x1="0" y1="485" x2="1200" y2="485"/>
      <line x1="0" y1="515" x2="1200" y2="515"/>
      <line x1="600" y1="360" x2="80" y2="530"/>
      <line x1="600" y1="360" x2="280" y2="530"/>
      <line x1="600" y1="360" x2="460" y2="530"/>
      <line x1="600" y1="360" x2="740" y2="530"/>
      <line x1="600" y1="360" x2="920" y2="530"/>
      <line x1="600" y1="360" x2="1120" y2="530"/>
    </g>

    <g>${rainSvg}</g>
    <g>${emberSvg}</g>

    <g>
      <circle cx="197" cy="283" r="172" fill="none" stroke="#f43f5e" stroke-width="1.2" stroke-opacity="0.35" stroke-dasharray="18 10 4 10">
        <animateTransform attributeName="transform" type="rotate" from="0 197 283" to="360 197 283" dur="22s" repeatCount="indefinite"/>
      </circle>
      <circle cx="197" cy="283" r="184" fill="none" stroke="#c084fc" stroke-width="1" stroke-opacity="0.25" stroke-dasharray="6 14">
        <animateTransform attributeName="transform" type="rotate" from="360 197 283" to="0 197 283" dur="30s" repeatCount="indefinite"/>
      </circle>

      <image href="${painDataUri}" x="52" y="118" width="290" height="330" preserveAspectRatio="xMidYMid slice" clip-path="url(#painPortraitClip)"/>

      <rect x="52" y="118" width="290" height="32" fill="url(#scanlineGrad)" clip-path="url(#painPortraitClip)" opacity="0.55">
        <animate attributeName="y" values="90;450;90" dur="4.8s" repeatCount="indefinite"/>
      </rect>

      <polygon points="82,118 312,118 342,148 342,418 312,448 82,448 52,418 52,148" fill="none" stroke="#f43f5e" stroke-width="2.2" filter="url(#glowSoft)"/>
      <polygon points="86,124 308,124 336,152 336,414 308,442 86,442 58,414 58,152" fill="none" stroke="#c084fc" stroke-width="0.9" stroke-opacity="0.6"/>

      <rect x="68" y="432" width="258" height="30" rx="5" fill="#09040e" fill-opacity="0.92" stroke="#f43f5e" stroke-width="1.2"/>
      <text x="197" y="451" text-anchor="middle" fill="#fda4af" font-size="11.5" class="mono" font-weight="700">DEVA PATH // CHIBAKU CORE</text>
    </g>

    <g>${pathsSvg}</g>

    <g>
      <circle cx="1003" cy="283" r="172" fill="none" stroke="#38bdf8" stroke-width="1.2" stroke-opacity="0.35" stroke-dasharray="18 10 4 10">
        <animateTransform attributeName="transform" type="rotate" from="360 1003 283" to="0 1003 283" dur="22s" repeatCount="indefinite"/>
      </circle>
      <circle cx="1003" cy="283" r="184" fill="none" stroke="#8b5cf6" stroke-width="1" stroke-opacity="0.28" stroke-dasharray="6 14">
        <animateTransform attributeName="transform" type="rotate" from="0 1003 283" to="360 1003 283" dur="30s" repeatCount="indefinite"/>
      </circle>

      <image href="${jinwooDataUri}" x="858" y="118" width="290" height="330" preserveAspectRatio="xMidYMid slice" clip-path="url(#jinwooPortraitClip)"/>

      <rect x="858" y="118" width="290" height="32" fill="url(#scanlineGrad)" clip-path="url(#jinwooPortraitClip)" opacity="0.55">
        <animate attributeName="y" values="450;90;450" dur="4.8s" repeatCount="indefinite"/>
      </rect>

      <polygon points="888,118 1118,118 1148,148 1148,418 1118,448 888,448 858,418 858,148" fill="none" stroke="#38bdf8" stroke-width="2.2" filter="url(#glowSoft)"/>
      <polygon points="892,124 1114,124 1142,152 1142,414 1114,442 892,442 864,414 864,152" fill="none" stroke="#8b5cf6" stroke-width="0.9" stroke-opacity="0.65"/>

      <rect x="874" y="432" width="258" height="30" rx="5" fill="#040817" fill-opacity="0.92" stroke="#38bdf8" stroke-width="1.2"/>
      <text x="1003" y="451" text-anchor="middle" fill="#7dd3fc" font-size="11.5" class="mono" font-weight="700">SHADOW MONARCH // ARISE</text>
    </g>

    <g transform="translate(650, 132)" class="float-hud">
      <rect x="0" y="0" width="195" height="58" rx="7" fill="#050b1f" fill-opacity="0.88" stroke="#38bdf8" stroke-width="1.2"/>
      <text x="12" y="21" fill="#38bdf8" font-size="10.5" class="mono" font-weight="700">[SYSTEM] MONARCH</text>
      <text x="12" y="42" fill="#e2e8f0" font-size="12" class="mono">LVL ${metrics.monarchLevel} · ARISE ${metrics.shadowCount}</text>
    </g>

    <g transform="translate(355, 132)" class="float-hud">
      <rect x="0" y="0" width="195" height="58" rx="7" fill="#140510" fill-opacity="0.88" stroke="#f43f5e" stroke-width="1.2"/>
      <text x="12" y="21" fill="#fb7185" font-size="10.5" class="mono" font-weight="700">[RINNEGAN] PATHS</text>
      <text x="12" y="42" fill="#f8fafc" font-size="12" class="mono">ACTIVE ${metrics.pathsActive}/6 · REPOS ${stats.publicRepos}</text>
    </g>

    <g transform="translate(${clashX}, 290)">
      <line x1="${344 - clashX}" y1="0" x2="0" y2="0" stroke="#f43f5e" stroke-width="4.5" stroke-opacity="0.8" filter="url(#glowStrong)">
        <animate attributeName="stroke-width" values="3.5;6.5;3.5" dur="1.3s" repeatCount="indefinite"/>
      </line>
      <line x1="${856 - clashX}" y1="0" x2="0" y2="0" stroke="#38bdf8" stroke-width="4.5" stroke-opacity="0.8" filter="url(#glowStrong)">
        <animate attributeName="stroke-width" values="6.5;3.5;6.5" dur="1.3s" repeatCount="indefinite"/>
      </line>

      <circle r="56" fill="url(#clashCore)">
        <animate attributeName="r" values="46;64;46" dur="1.5s" repeatCount="indefinite"/>
      </circle>
      <circle r="24" fill="none" stroke="#ffffff" stroke-width="1.6" class="pulse-ring"/>

      <polyline points="-18,-42 -4,-14 -22,10 6,42" fill="none" stroke="#fb7185" stroke-width="2" filter="url(#glowSoft)"/>
      <polyline points="22,-40 6,-12 24,12 -8,44" fill="none" stroke="#38bdf8" stroke-width="2" filter="url(#glowSoft)"/>

      <polygon points="0,-24 21,-12 21,12 0,24 -21,12 -21,-12" fill="#020617" stroke="#e2e8f0" stroke-width="1.8"/>
      <text x="0" y="5" text-anchor="middle" fill="#ffffff" font-size="13" class="title">VS</text>
    </g>

    <g transform="translate(24, 18)">
      <rect x="0" y="0" width="1152" height="76" rx="12" fill="url(#hudGlass)" stroke="#334155" stroke-width="1.2"/>

      <text x="22" y="28" fill="#fb7185" font-size="15" class="title">PAIN · DEVA PATH</text>
      <text x="22" y="48" fill="#cbd5e1" font-size="11" class="mono">PATHS: ${metrics.pathsActive}/6  •  PWR: ${metrics.painPower.toLocaleString()}</text>

      <text x="576" y="23" text-anchor="middle" fill="#f8fafc" font-size="12" class="title">@${escapeXml(stats.username)} · ${metrics.leader}</text>
      <rect x="336" y="33" width="480" height="14" rx="7" fill="#0f172a" stroke="#475569" stroke-width="1"/>
      <rect x="337" y="34" width="${Math.round((478 * metrics.painShare) / 100)}" height="12" rx="6" fill="url(#painBar)"/>
      <rect x="${337 + Math.round((478 * metrics.painShare) / 100)}" y="34" width="${478 - Math.round((478 * metrics.painShare) / 100)}" height="12" rx="6" fill="url(#jinwooBar)"/>
      <text x="336" y="63" fill="#fb7185" font-size="11" class="mono">${metrics.painShare}% GRAVITY</text>
      <text x="816" y="63" text-anchor="end" fill="#38bdf8" font-size="11" class="mono">${metrics.jinwooShare}% SHADOWS</text>

      <text x="1130" y="28" text-anchor="end" fill="#38bdf8" font-size="15" class="title">SUNG JIN-WOO · MONARCH</text>
      <text x="1130" y="48" text-anchor="end" fill="#cbd5e1" font-size="11" class="mono">STREAK: ${stats.streak}D  •  PWR: ${metrics.jinwooPower.toLocaleString()}</text>
    </g>

    <g transform="translate(24, 520)">
      <rect x="0" y="0" width="1152" height="80" rx="12" fill="url(#hudGlass)" stroke="#334155" stroke-width="1.2"/>

      <text x="22" y="24" fill="#f8fafc" font-size="12" class="mono">⚡ ${metrics.battleLog}</text>
      <text x="1130" y="24" text-anchor="end" fill="#94a3b8" font-size="10.5" class="mono">SYNCED: ${escapeXml(stats.updatedAt)}</text>

      <g transform="translate(22, 38)">
        <rect x="0" y="0" width="175" height="28" rx="6" fill="#1e293b" fill-opacity="0.7" stroke="#fb7185" stroke-opacity="0.5"/>
        <text x="12" y="18" fill="#cbd5e1" font-size="11" class="mono">REPOS: <tspan fill="#fb7185" font-weight="700">${stats.publicRepos}</tspan></text>

        <rect x="188" y="0" width="175" height="28" rx="6" fill="#1e293b" fill-opacity="0.7" stroke="#c084fc" stroke-opacity="0.5"/>
        <text x="200" y="18" fill="#cbd5e1" font-size="11" class="mono">STARS: <tspan fill="#c084fc" font-weight="700">${stats.totalStars}</tspan></text>

        <rect x="376" y="0" width="195" height="28" rx="6" fill="#1e293b" fill-opacity="0.7" stroke="#38bdf8" stroke-opacity="0.5"/>
        <text x="388" y="18" fill="#cbd5e1" font-size="11" class="mono">COMMITS: <tspan fill="#38bdf8" font-weight="700">${stats.commits}</tspan></text>

        <rect x="584" y="0" width="215" height="28" rx="6" fill="#1e293b" fill-opacity="0.7" stroke="#818cf8" stroke-opacity="0.5"/>
        <text x="596" y="18" fill="#cbd5e1" font-size="11" class="mono">CONTRIBS(1Y): <tspan fill="#818cf8" font-weight="700">${stats.yearlyContributions}</tspan></text>

        <rect x="812" y="0" width="160" height="28" rx="6" fill="#1e293b" fill-opacity="0.7" stroke="#34d399" stroke-opacity="0.5"/>
        <text x="824" y="18" fill="#cbd5e1" font-size="11" class="mono">FOLLOWERS: <tspan fill="#34d399" font-weight="700">${stats.followers}</tspan></text>

        <rect x="985" y="0" width="125" height="28" rx="6" fill="#1e293b" fill-opacity="0.7" stroke="#f59e0b" stroke-opacity="0.5"/>
        <text x="997" y="18" fill="#cbd5e1" font-size="11" class="mono">TOP: <tspan fill="#fbbf24" font-weight="700">${escapeXml(stats.topLang)}</tspan></text>
      </g>
    </g>

    <rect x="6" y="6" width="1188" height="608" rx="18" fill="none" stroke="#475569" stroke-opacity="0.6" stroke-width="1.5"/>
  </g>
</svg>
`;
}

function renderSystemIdentitySVG(stats, metrics) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 265" width="1200" height="265" role="img" aria-label="System Identity and Active Quests HUD">
  <defs>
    <linearGradient id="idBg" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#09030a"/>
      <stop offset="50%" stop-color="#0a0818"/>
      <stop offset="100%" stop-color="#030612"/>
    </linearGradient>
    <linearGradient id="idCardLeft" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#150712" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#070510" stop-opacity="0.98"/>
    </linearGradient>
    <linearGradient id="idCardRight" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#050b1f" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#040614" stop-opacity="0.98"/>
    </linearGradient>
    <filter id="idGlow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="2.5" result="blur"/>
      <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <style>
    .h { font-family: 'Segoe UI', system-ui, sans-serif; font-weight: 800; letter-spacing: 1.4px; }
    .b { font-family: 'Segoe UI', system-ui, sans-serif; font-weight: 500; }
    .m { font-family: 'JetBrains Mono', 'Fira Code', monospace; }
  </style>

  <rect x="4" y="4" width="1192" height="257" rx="16" fill="url(#idBg)" stroke="#334155" stroke-width="1.2"/>

  <!-- LEFT MODULE: RINNEGAN // ENGINEERING PHILOSOPHY -->
  <polygon points="24,20 568,20 584,36 584,230 568,245 24,245 14,235 14,30" fill="url(#idCardLeft)" stroke="#f43f5e" stroke-width="1.5"/>
  <rect x="28" y="34" width="6" height="22" rx="2" fill="#f43f5e" filter="url(#idGlow)"/>
  <text x="44" y="50" fill="#fb7185" font-size="14" class="m" font-weight="700">[RINNEGAN // CORE PHILOSOPHY]</text>
  <text x="566" y="49" text-anchor="end" fill="#c084fc" font-size="11" class="m">CLASS: AI SYSTEMS</text>

  <text x="32" y="88" fill="#f8fafc" font-size="14.5" class="b">CS graduate &amp; Software Engineer specializing in <tspan fill="#fb7185" font-weight="700">LLM systems</tspan>,</text>
  <text x="32" y="112" fill="#f8fafc" font-size="14.5" class="b"><tspan fill="#c084fc" font-weight="700">autonomous agents</tspan>, and <tspan fill="#38bdf8" font-weight="700">resilient full-stack architectures</tspan>.</text>

  <text x="32" y="152" fill="#cbd5e1" font-size="13.5" class="b">I care less about "calling an API" and more about <tspan fill="#f8fafc" font-weight="700">how models work</tspan></text>
  <text x="32" y="176" fill="#cbd5e1" font-size="13.5" class="b"><tspan fill="#f8fafc" font-weight="700">under the hood</tspan>, how they are orchestrated, and how they behave in prod.</text>

  <rect x="32" y="200" width="530" height="28" rx="6" fill="#1f0a18" stroke="#f43f5e" stroke-opacity="0.45"/>
  <text x="46" y="218" fill="#fda4af" font-size="11.5" class="m">DOMAIN: Transformer Math · Agentic Orchestration · Production Systems</text>

  <!-- RIGHT MODULE: [SYSTEM] // ACTIVE QUESTS -->
  <polygon points="616,20 1176,20 1186,30 1186,235 1176,245 616,245 600,230 600,36" fill="url(#idCardRight)" stroke="#38bdf8" stroke-width="1.5"/>
  <rect x="616" y="34" width="6" height="22" rx="2" fill="#38bdf8" filter="url(#idGlow)"/>
  <text x="632" y="50" fill="#38bdf8" font-size="14" class="m" font-weight="700">[SYSTEM // ACTIVE QUESTS]</text>
  <text x="1168" y="49" text-anchor="end" fill="#a855f7" font-size="11" class="m">LVL ${metrics.monarchLevel} · @${escapeXml(stats.username)}</text>

  <circle cx="626" cy="85" r="4" fill="#38bdf8"/>
  <text x="640" y="90" fill="#f8fafc" font-size="13.5" class="b"><tspan fill="#38bdf8" font-weight="700">Flagship Mobile:</tspan> FastBeat (Kotlin/Media3), Chronos, DayVault, Remote</text>

  <circle cx="626" cy="121" r="4" fill="#a855f7"/>
  <text x="640" y="126" fill="#f8fafc" font-size="13.5" class="b"><tspan fill="#c084fc" font-weight="700">Full-Stack &amp; Cloud:</tspan> FilmRave (NestJS/Prisma/Cloud Run), Next.js 16</text>

  <circle cx="626" cy="157" r="4" fill="#38bdf8"/>
  <text x="640" y="162" fill="#f8fafc" font-size="13.5" class="b"><tspan fill="#38bdf8" font-weight="700">AI &amp; LLM Systems:</tspan> Transformer math, agentic orchestration, MCP</text>

  <circle cx="626" cy="193" r="4" fill="#34d399"/>
  <text x="640" y="198" fill="#f8fafc" font-size="13.5" class="b"><tspan fill="#34d399" font-weight="700">Security &amp; Quality:</tspan> AES-256-GCM, TLS TOFU pinning, RLS, ADRs</text>

  <line x1="618" y1="224" x2="1166" y2="224" stroke="#38bdf8" stroke-opacity="0.25" stroke-dasharray="4 4"/>
  <text x="618" y="237" fill="#7dd3fc" font-size="10.5" class="m">STATUS: ACTIVE  •  SHADOWS: ${metrics.shadowCount}  •  PATHS: ${metrics.pathsActive}/6</text>
</svg>
`;
}

function renderProjectCardSVG(card, stats) {
  const palette = {
    pain: { accent: '#f43f5e', accent2: '#c084fc', bg1: '#160612', bg2: '#08040c' },
    jinwoo: { accent: '#38bdf8', accent2: '#8b5cf6', bg1: '#050b1f', bg2: '#040612' },
    web: { accent: '#34d399', accent2: '#38bdf8', bg1: '#041614', bg2: '#030812' },
  };
  const { accent, accent2, bg1, bg2 } = palette[card.faction] || palette.jinwoo;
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

function renderTechArsenalSVG() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 225" width="1200" height="225" role="img" aria-label="Core Toolbox Skill Tree HUD">
  <defs>
    <linearGradient id="taBg" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#09030a"/>
      <stop offset="50%" stop-color="#0b071a"/>
      <stop offset="100%" stop-color="#030612"/>
    </linearGradient>
  </defs>
  <style>
    .m { font-family: 'JetBrains Mono', 'Fira Code', monospace; }
    .b { font-family: 'Segoe UI', system-ui, sans-serif; font-weight: 500; }
  </style>

  <rect x="4" y="4" width="1192" height="217" rx="16" fill="url(#taBg)" stroke="#334155" stroke-width="1.2"/>
  <text x="26" y="34" fill="#f8fafc" font-size="13" class="m" font-weight="700">[MONARCH ARSENAL // CORE SKILL TREE]</text>
  <text x="1174" y="34" text-anchor="end" fill="#94a3b8" font-size="11" class="m">RANK: S-TIER ENGINEER</text>

  <!-- Module 1 -->
  <polygon points="24,52 384,52 396,64 396,195 384,207 24,207 14,197 14,62" fill="#130613" stroke="#f43f5e" stroke-width="1.4"/>
  <text x="30" y="78" fill="#fb7185" font-size="12.5" class="m" font-weight="700">01 // AI, LLMs &amp; DATA</text>
  <text x="30" y="106" fill="#e2e8f0" font-size="12.5" class="b">• Neural nets, backprop, attention math</text>
  <text x="30" y="130" fill="#e2e8f0" font-size="12.5" class="b">• Agentic workflows, MCP, scikit-learn</text>
  <text x="30" y="154" fill="#e2e8f0" font-size="12.5" class="b">• Python, NumPy, Pandas, FastAPI, Ollama</text>
  <text x="30" y="186" fill="#fda4af" font-size="11" class="m">AFFINITY: RINNEGAN // RESEARCH</text>

  <!-- Module 2 -->
  <polygon points="418,52 778,52 790,64 790,195 778,207 418,207 408,197 408,62" fill="#070a1c" stroke="#c084fc" stroke-width="1.4"/>
  <text x="424" y="78" fill="#c084fc" font-size="12.5" class="m" font-weight="700">02 // MOBILE &amp; DESKTOP</text>
  <text x="424" y="106" fill="#e2e8f0" font-size="12.5" class="b">• Kotlin 2.2, Jetpack Compose, Media3, Hilt</text>
  <text x="424" y="130" fill="#e2e8f0" font-size="12.5" class="b">• Flutter 3, Riverpod 3, Provider, Drift, ObjectBox</text>
  <text x="424" y="154" fill="#e2e8f0" font-size="12.5" class="b">• MVVM, Clean Arch, AES-GCM, mDNS/SSDP</text>
  <text x="424" y="186" fill="#d8b4fe" font-size="11" class="m">AFFINITY: SHADOW // EXECUTION</text>

  <!-- Module 3 -->
  <polygon points="812,52 1172,52 1184,64 1184,195 1172,207 812,207 802,197 802,62" fill="#050b1f" stroke="#38bdf8" stroke-width="1.4"/>
  <text x="818" y="78" fill="#38bdf8" font-size="12.5" class="m" font-weight="700">03 // FULL-STACK &amp; CLOUD</text>
  <text x="818" y="106" fill="#e2e8f0" font-size="12.5" class="b">• Next.js 16, React 19, Tailwind v4, Vitest</text>
  <text x="818" y="130" fill="#e2e8f0" font-size="12.5" class="b">• NestJS, Express 5, Prisma, Socket.IO, ffmpeg</text>
  <text x="818" y="154" fill="#e2e8f0" font-size="12.5" class="b">• Postgres, SQLite, Supabase RLS, Cloud Run</text>
  <text x="818" y="186" fill="#7dd3fc" font-size="11" class="m">AFFINITY: MONARCH // INFRA</text>
</svg>
`;
}

const PROJECT_CARDS = [
  // 02 // AI, ML & KNOWLEDGE SYSTEMS
  {
    file: 'dl-algorithms.svg',
    repoKey: 'DL_Algorithms',
    faction: 'pain',
    rank: 'S-RANK',
    title: '🧮 DL_Algorithms',
    subtitle: '[SCROLL] DEEP LEARNING FROM SCRATCH',
    pattern: 'PATTERN: Manual Backprop · Vectorized Math',
    line1: 'Core neural architectures & optimizers',
    line2: 'implemented from scratch without frameworks.',
    stack: 'Python · NumPy · Jupyter',
  },
  {
    file: 'icm-fraud.svg',
    repoKey: 'ICM_Fraud_Detection',
    faction: 'pain',
    rank: 'A-RANK',
    title: '💳 ICM_Fraud_Detection',
    subtitle: '[SCROLL] FINANCIAL FRAUD PIPELINE',
    pattern: 'PATTERN: Imbalanced Classification · Tuning',
    line1: 'End-to-end fraud detection pipeline with',
    line2: 'precision/recall trade-off optimization.',
    stack: 'Python · scikit-learn · Pandas',
  },
  {
    file: 'diabetes-prediction.svg',
    repoKey: 'Diabetes-Prediction',
    faction: 'pain',
    rank: 'A-RANK',
    title: '🩺 Diabetes-Prediction',
    subtitle: '[SCROLL] APPLIED HEALTHCARE ML',
    pattern: 'PATTERN: Feature Pipeline · Explainability',
    line1: 'Risk classification pipeline with class',
    line2: 'imbalance handling & model interpretability.',
    stack: 'Python · scikit-learn · EDA',
  },
  {
    file: 'aj-knowledge-repo.svg',
    repoKey: 'AJ_knowledge_repo',
    faction: 'pain',
    rank: 'S-RANK',
    title: '🧠 AJ_knowledge_repo',
    subtitle: '[SYSTEM] POLYGLOT LAB & DOCS OS',
    pattern: 'PATTERN: ADRs · Standardized Portfolio Spec',
    line1: 'Centralized AI/LLM research hub & engineering',
    line2: 'knowledge base across all product repos.',
    stack: 'Markdown · Python · Architecture ADRs',
  },

  // 03 // FLAGSHIP MOBILE & DESKTOP PRODUCTS
  {
    file: 'fastbeat.svg',
    repoKey: 'FastBeat',
    faction: 'jinwoo',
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
    faction: 'jinwoo',
    rank: 'S-RANK',
    title: '⏱️ Chronos Planner',
    subtitle: '[QUEST] ENERGY-AWARE TIME MANAGER',
    pattern: 'ARCH: Clean Arch · Drift DAO · 17 ADRs',
    line1: 'Cross-platform planner with OS alarms,',
    line2: 'energy time-blocking & receipt OCR returns.',
    stack: 'Flutter 3 · Dart · Provider · Drift',
  },
  {
    file: 'dayvault.svg',
    repoKey: 'DayVault',
    faction: 'jinwoo',
    rank: 'S-RANK',
    title: '🔐 DayVault',
    subtitle: '[QUEST] ZERO-KNOWLEDGE JOURNAL OS',
    pattern: 'ARCH: Feature-Layered · AES-256-GCM',
    line1: 'Encrypted quantified-self journal with',
    line2: 'PBKDF2 keys, biometrics & local ObjectBox.',
    stack: 'Flutter 3 · Riverpod 3 · ObjectBox · Crypto',
  },
  {
    file: 'universal-remote.svg',
    repoKey: 'remoteControl',
    faction: 'jinwoo',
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
    faction: 'jinwoo',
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
    faction: 'jinwoo',
    rank: 'A-RANK',
    title: '📄 MD Explorer',
    subtitle: '[QUEST] MARKDOWN LIBRARY & READER',
    pattern: 'ARCH: Reactive State · Local File Index',
    line1: 'Distraction-free cross-platform Markdown',
    line2: 'document organizer and fast local reader.',
    stack: 'Flutter 3 · Dart · Riverpod 2',
  },

  // 04 // FULL-STACK WEB & REAL-TIME SYSTEMS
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
    file: 'rsvp-portals.svg',
    repoKey: 'rsvp',
    faction: 'web',
    rank: 'S-RANK',
    title: '🎟️ Event RSVP & Check-in',
    subtitle: '[WEB] EVENT PORTAL & QR CHECK-IN',
    pattern: 'ARCH: Supabase RLS/RPC · Server Actions',
    line1: 'Community event portal & door check-in',
    line2: 'with locked-down DB functions & analytics.',
    stack: 'React · Next.js 16 · Supabase · SQLite',
  },
  {
    file: 'partystream.svg',
    repoKey: null,
    faction: 'web',
    rank: 'LOCAL',
    title: '🍿 PartyStream',
    subtitle: '[WEB] SYNCED PRIVATE WATCH PARTY',
    pattern: 'ARCH: Host-First Monolith · WS State Sync',
    line1: 'Self-hosted synchronized movie streaming',
    line2: 'with live chat, reactions & subtitle support.',
    stack: 'Express 5 · Socket.IO · SQLite · ffmpeg',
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
  {
    file: 'vriend-designs.svg',
    repoKey: 'VriendDesigns',
    faction: 'web',
    rank: 'A-RANK',
    title: '✨ Vriend Designs',
    subtitle: '[WEB] CLIENT PRODUCT SHOWCASE',
    pattern: 'ARCH: App Router · Motion-Driven UI',
    line1: 'Responsive modern brand and product',
    line2: 'showcase engineered for Vriend Design.',
    stack: 'Next.js 16 · React 19 · Framer Motion',
  },
];

async function main() {
  const [stats, painDataUri, jinwooDataUri] = await Promise.all([
    gatherGitHubStats(),
    Promise.resolve(loadBase64Image(PAIN_IMG_PATH)),
    Promise.resolve(loadBase64Image(JINWOO_IMG_PATH)),
  ]);
  const metrics = buildBattleMetrics(stats);

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(CARDS_DIR, { recursive: true });

  fs.writeFileSync(
    path.join(OUT_DIR, 'pain-vs-jinwoo.svg'),
    renderHeroBattleSVG(stats, metrics, painDataUri, jinwooDataUri),
    'utf8'
  );
  fs.writeFileSync(
    path.join(OUT_DIR, 'system-identity.svg'),
    renderSystemIdentitySVG(stats, metrics),
    'utf8'
  );
  fs.writeFileSync(
    path.join(OUT_DIR, 'tech-arsenal.svg'),
    renderTechArsenalSVG(),
    'utf8'
  );

  for (const card of PROJECT_CARDS) {
    fs.writeFileSync(
      path.join(CARDS_DIR, card.file),
      renderProjectCardSVG(card, stats),
      'utf8'
    );
  }

  console.log(`Generated full anime HUD suite for @${stats.username} (${metrics.leader})`);
  console.log(
    `Stats -> Repos: ${stats.publicRepos}, Stars: ${stats.totalStars}, Commits: ${stats.commits}, Contribs(1Y): ${stats.yearlyContributions}, Followers: ${stats.followers}, TopLang: ${stats.topLang}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
