/**
 * Cloudflare Worker: PUBG API (Rank, Weapon Mastery, Survival, Matches) + MangaDex Proxy
 *
 * Sau khi cập nhật file này:
 * 1. Mở Cloudflare Dashboard -> Workers & Pages -> pubg-api -> Edit code.
 * 2. Dán toàn bộ nội dung file này đè lên code cũ -> bấm Deploy.
 * (Không cần tạo lại Secret PUBG_API_KEY, nó vẫn giữ nguyên!)
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResp(data, status = 200, maxAge = 60) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${maxAge}`,
      ...CORS_HEADERS,
    },
  });
}

const WEAPON_NAMES = {
  Item_Weapon_HK416_C: 'M416',
  Item_Weapon_BerylM762_C: 'Beryl M762',
  Item_Weapon_AK47_C: 'AKM',
  'Item_Weapon_SCAR-L_C': 'SCAR-L',
    Item_Weapon_AUG_C: 'AUG A3',
      Item_Weapon_Groza_C: 'Groza',
        Item_Weapon_QBZ95_C: 'QBZ',
          Item_Weapon_G36C_C: 'G36C',
            Item_Weapon_K2_C: 'K2',
              Item_Weapon_ACE32_C: 'ACE32',
                Item_Weapon_FAMASI_C: 'FAMAS',
                  Item_Weapon_M16A4_C: 'M16A4',
                    Item_Weapon_Mk47Mutant_C: 'Mk47 Mutant',
                      Item_Weapon_FNFal_C: 'SLR',
                        Item_Weapon_Mini14_C: 'Mini14',
                          Item_Weapon_SKS_C: 'SKS',
                            Item_Weapon_Mk14_C: 'Mk14',
                              Item_Weapon_Mk12_C: 'Mk12',
                                Item_Weapon_QBU88_C: 'QBU',
                                  Item_Weapon_VSS_C: 'VSS',
                                    Item_Weapon_Dragunov_C: 'Dragunov',
                                      Item_Weapon_Kar98k_C: 'Kar98k',
                                        Item_Weapon_M24_C: 'M24',
                                          Item_Weapon_AWM_C: 'AWM',
                                            Item_Weapon_Mosin_C: 'Mosin Nagant',
                                              Item_Weapon_L6_C: 'Lynx AMR',
                                                Item_Weapon_Win1894_C: 'Win94',
                                                  Item_Weapon_UMP_C: 'UMP45',
                                                    Item_Weapon_Vector_C: 'Vector',
                                                      Item_Weapon_UZI_C: 'Micro UZI',
                                                        Item_Weapon_BizonPP19_C: 'PP-19 Bizon',
                                                          Item_Weapon_Thompson_C: 'Tommy Gun',
                                                            Item_Weapon_MP5K_C: 'MP5K',
                                                              Item_Weapon_P90_C: 'P90',
                                                                Item_Weapon_JS9_C: 'JS9',
                                                                  Item_Weapon_Berreta686_C: 'S686',
                                                                    Item_Weapon_Winchester_C: 'S1897',
                                                                      Item_Weapon_Saiga12_C: 'S12K',
                                                                        Item_Weapon_DP12_C: 'DBS',
                                                                          Item_Weapon_OriginS12_C: 'O12',
                                                                            Item_Weapon_M249_C: 'M249',
                                                                              Item_Weapon_DP28_C: 'DP-28',
                                                                                Item_Weapon_MG3_C: 'MG3',
                                                                                  Item_Weapon_DesertEagle_C: 'Deagle',
                                                                                    Item_Weapon_G18_C: 'P18C',
                                                                                      Item_Weapon_M9_C: 'P92',
                                                                                        Item_Weapon_M1911_C: 'P1911',
                                                                                          Item_Weapon_NagantM1895_C: 'R1895',
                                                                                            Item_Weapon_Rhino_C: 'R45',
                                                                                              Item_Weapon_vz61Skorpion_C: 'Skorpion',
                                                                                                Item_Weapon_Sawnoff_C: 'Sawed-Off',
                                                                                                  Item_Weapon_Crossbow_C: 'Crossbow',
                                                                                                    Item_Weapon_Pan_C: 'Chảo (Pan)',
};

function cleanWeaponName(rawKey) {
  if (WEAPON_NAMES[rawKey]) return WEAPON_NAMES[rawKey];
  return String(rawKey || '')
    .replace(/^Item_Weapon_/, '')
    .replace(/_C$/, '')
    .replace(/_/g, ' ');
}

const MAP_NAMES = {
  Baltic_Main: 'Erangel',
  Erangel_Main: 'Erangel',
  Desert_Main: 'Miramar',
  Savage_Main: 'Sanhok',
  DihorOtok_Main: 'Vikendi',
  Summerland_Main: 'Karakin',
  Chimera_Main: 'Paramo',
  Heaven_Main: 'Haven',
  Tiger_Main: 'Taego',
  Kiki_Main: 'Deston',
  Neon_Main: 'Rondo',
};

function summarizeModes(modes) {
  if (!modes) return null;
  const keys = ['squad', 'squad-fpp', 'duo', 'duo-fpp', 'solo', 'solo-fpp'];
  let bestKey = 'squad';
  let bestRounds = -1;
  const total = {
    rounds: 0, wins: 0, top10s: 0, kills: 0, assists: 0,
    damage: 0, headshots: 0, revives: 0, heals: 0, boosts: 0,
    longestKill: 0, roundMostKills: 0,
  };

  for (const k of keys) {
    const m = modes[k];
    if (!m) continue;
    const r = m.roundsPlayed || 0;
    total.rounds += r;
    total.wins += m.wins || 0;
    total.top10s += m.top10s || 0;
    total.kills += m.kills || 0;
    total.assists += m.assists || 0;
    total.damage += m.damageDealt || 0;
    total.headshots += m.headshotKills || 0;
    total.revives += m.revives || 0;
    total.heals += m.heals || 0;
    total.boosts += m.boosts || 0;
    if ((m.longestKill || 0) > total.longestKill) total.longestKill = m.longestKill;
    if ((m.roundMostKills || 0) > total.roundMostKills) total.roundMostKills = m.roundMostKills;
    if (r > bestRounds) {
      bestRounds = r;
      bestKey = k;
    }
  }
  if (total.rounds === 0) return null;
  const deaths = Math.max(1, total.rounds - total.wins);
  return {
    mode: bestKey.toUpperCase(),
    rounds: total.rounds,
    wins: total.wins,
    top10s: total.top10s,
    kills: total.kills,
    assists: total.assists,
    revives: total.revives,
    kd: Number((total.kills / deaths).toFixed(2)),
    kda: Number(((total.kills + total.assists) / deaths).toFixed(2)),
    winRate: Number(((total.wins / total.rounds) * 100).toFixed(1)),
    top10Rate: Number(((total.top10s / total.rounds) * 100).toFixed(1)),
    avgDamage: Math.round(total.damage / total.rounds),
    headshotPct: total.kills > 0 ? Number(((total.headshots / total.kills) * 100).toFixed(1)) : 0,
    longestKill: Math.round(total.longestKill),
    roundMostKills: total.roundMostKills,
  };
}

function summarizeRanked(rankedModes) {
  if (!rankedModes) return null;
  const keys = Object.keys(rankedModes);
  let best = null;
  let bestKey = '';
  for (const k of keys) {
    const m = rankedModes[k];
    if (!m) continue;
    const score = (m.currentRankPoint || 0) + (m.roundsPlayed || 0) * 0.01;
    if (!best || score > best._score) {
      best = { ...m, _score: score };
      bestKey = k;
    }
  }
  if (!best) return null;
  const rounds = best.roundsPlayed || 0;
  const deaths = Math.max(1, rounds - (best.wins || 0));
  return {
    mode: bestKey.toUpperCase(),
    tier: best.currentTier?.tier || 'Unranked',
    subTier: best.currentTier?.subTier || '',
    rp: best.currentRankPoint || 0,
    bestTier: best.bestTier?.tier || '',
    bestSubTier: best.bestTier?.subTier || '',
    bestRp: best.bestRankPoint || 0,
    rounds,
    wins: best.wins || 0,
    kills: best.kills || 0,
    assists: best.assists || 0,
    kd: rounds > 0 ? Number(((best.kills || 0) / deaths).toFixed(2)) : 0,
    kda: best.kda ? Number(Number(best.kda).toFixed(2)) : 0,
    winRate: rounds > 0 ? Number((((best.wins || 0) / rounds) * 100).toFixed(1)) : 0,
    top10Ratio: best.top10Ratio ? Number((best.top10Ratio * 100).toFixed(1)) : 0,
    avgDamage: rounds > 0 ? Math.round((best.damageDealt || 0) / rounds) : 0,
  };
}

async function handlePubg(url, env) {
  const apiKey = env.PUBG_API_KEY;
  if (!apiKey) {
    return jsonResp({ error: 'Chưa cấu hình Secret PUBG_API_KEY trên Cloudflare Worker.' }, 500, 0);
  }

  const name = (url.searchParams.get('name') || 'Bami_RamRam').trim();
  const platform = (url.searchParams.get('platform') || 'steam').trim().toLowerCase();
  const base = `https://api.pubg.com/shards/${encodeURIComponent(platform)}`;
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    Accept: 'application/vnd.api+json',
  };

  // 1. Player lookup
  const playerRes = await fetch(`${base}/players?filter[playerNames]=${encodeURIComponent(name)}`, { headers });
  if (!playerRes.ok) {
    return jsonResp({ error: `Không tìm thấy người chơi "${name}" (${playerRes.status})` }, playerRes.status, 30);
  }
  const playerJson = await playerRes.json();
  const player = playerJson.data?.[0];
  if (!player) {
    return jsonResp({ error: `Không có dữ liệu cho "${name}"` }, 404, 30);
  }

  const playerId = player.id;
  const matchRefs = (player.relationships?.matches?.data || []).slice(0, 10);

  // 2. Get current season ID
  let seasonId = null;
  try {
      const sRes = await fetch(`${base}/seasons`, { headers });
      if (sRes.ok) {
        const sJson = await sRes.json();
        const cur = (sJson.data || []).find(s => s.attributes?.isCurrentSeason);
        if (cur) seasonId = cur.id;
      }
    } catch (_) { }

    // 3. Fetch Season, Ranked, Lifetime, Weapon Mastery, Survival Mastery in parallel
    const [seasonRaw, rankedRaw, lifetimeRaw, weaponRaw, survivalRaw] = await Promise.all([
      seasonId ? fetch(`${base}/players/${playerId}/seasons/${seasonId}`, { headers }).then(r => r.ok ? r.json() : null).catch(() => null) : null,
      seasonId ? fetch(`${base}/players/${playerId}/seasons/${seasonId}/ranked`, { headers }).then(r => r.ok ? r.json() : null).catch(() => null) : null,
      fetch(`${base}/players/${playerId}/seasons/lifetime`, { headers }).then(r => r.ok ? r.json() : null).catch(() => null),
      fetch(`${base}/players/${playerId}/weapon_mastery`, { headers }).then(r => r.ok ? r.json() : null).catch(() => null),
      fetch(`${base}/players/${playerId}/survival_mastery`, { headers }).then(r => r.ok ? r.json() : null).catch(() => null),
    ]);

    // 4. Weapon mastery -> Top 6 weapons by kills
    let topWeapons = [];
    const wMap = weaponRaw?.data?.attributes?.weaponSummaries;
    if (wMap && typeof wMap === 'object') {
      topWeapons = Object.entries(wMap)
        .map(([rawKey, val]) => {
          const st = val.StatsTotal || {};
          const kills = st.Kills || 0;
          const hs = st.HeadShots || 0;
          return {
            key: rawKey,
            name: cleanWeaponName(rawKey),
            level: val.LevelCurrent || 1,
            xp: val.XPTotal || 0,
            kills,
            defeats: st.Defeats || 0,
            damage: Math.round(st.DamagePlayer || 0),
            headshots: hs,
            headshotPct: kills > 0 ? Number(((hs / kills) * 100).toFixed(1)) : 0,
            longestDefeat: Math.round(st.LongestDefeat || 0),
            mostKillsMatch: st.MostKillsInAGame || 0,
          };
        })
        .filter(w => w.kills > 0)
        .sort((a, b) => b.kills - a.kills)
        .slice(0, 6);
    }

        // 5. Survival mastery
        let survival = null;
        const svAttr = survivalRaw?.data?.attributes;
        if(svAttr) {
          survival = {
            level: svAttr.level || 0,
            xp: svAttr.xp || 0,
            totalMatchesPlayed: svAttr.totalMatchesPlayed || 0,
          };
        }

        // 6. Recent matches (include Accept header, distance, teammates, maps)
        const mapCounts = {};
        const teammateCounts = {};
        const recentMatches = await Promise.all(
          matchRefs.map(async (ref) => {
            try {
              const mRes = await fetch(`${base}/matches/${ref.id}`, {
                headers: { Accept: 'application/vnd.api+json' },
              });
              if (!mRes.ok) return null;
              const mJson = await mRes.json();
              const attr = mJson.data?.attributes || {};
              const included = mJson.included || [];
              const p = included.find(
                item => item.type === 'participant' && item.attributes?.stats?.playerId === playerId
              );
              if (!p) return null;
              const st = p.attributes.stats;
              const mapName = MAP_NAMES[attr.mapName] || attr.mapName || 'Unknown';
              const distKm = Number((((st.walkDistance || 0) + (st.rideDistance || 0) + (st.swimDistance || 0)) / 1000).toFixed(2));
              const rosters = included.filter(item => item.type === 'roster');
              const totalTeams = rosters.length || 0;
              const myRoster = rosters.find(r =>
                (r.relationships?.participants?.data || []).some(pr => pr.id === p.id)
              );
              const mates = [];
              if (myRoster) {
                for (const pr of (myRoster.relationships?.participants?.data || [])) {
                  if (pr.id === p.id) continue;
                  const mp = included.find(item => item.type === 'participant' && item.id === pr.id);
                  const mName = mp?.attributes?.stats?.name;
                  if (mName) {
                    mates.push(mName);
                    teammateCounts[mName] = (teammateCounts[mName] || 0) + 1;
                  }
                }
              }
              if (!mapCounts[mapName]) mapCounts[mapName] = { map: mapName, rounds: 0, wins: 0 };
              mapCounts[mapName].rounds += 1;
              if (st.winPlace === 1) mapCounts[mapName].wins += 1;

              return {
                id: ref.id,
                map: mapName,
                mode: (attr.gameMode || '').toUpperCase(),
                matchType: attr.matchType || 'official',
                createdAt: attr.createdAt,
                kills: st.kills || 0,
                assists: st.assists || 0,
                damage: Math.round(st.damageDealt || 0),
                rank: st.winPlace || 0,
                totalTeams,
                distanceKm: distKm,
                survived: Math.round(st.timeSurvived || 0),
                headshots: st.headshotKills || 0,
                teammates: mates,
              };
            } catch (_) {
              return null;
            }
          })
        );

      const validMatches = recentMatches.filter(Boolean);
      const topMaps = Object.values(mapCounts)
        .map(m => ({
          map: m.map,
          rounds: m.rounds,
          wins: m.wins,
          winRate: m.rounds > 0 ? Number(((m.wins / m.rounds) * 100).toFixed(1)) : 0,
        }))
        .sort((a, b) => b.rounds - a.rounds)
        .slice(0, 4);
      const topTeammates = Object.entries(teammateCounts)
        .map(([mName, count]) => ({ name: mName, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

      return jsonResp({
        player: {
          id: playerId,
          name: player.attributes?.name || name,
          platform,
        },
        seasonId,
        ranked: summarizeRanked(rankedRaw?.data?.attributes?.rankedGameModeStats),
        season: summarizeModes(seasonRaw?.data?.attributes?.gameModeStats),
        lifetime: summarizeModes(lifetimeRaw?.data?.attributes?.gameModeStats),
        survival,
        topWeapons,
        topMaps,
        topTeammates,
        recentMatches: validMatches,
        fetchedAt: new Date().toISOString(),
      }, 200, 120);
    }

    async function handleMangaSearch(url) {
      const q = (url.searchParams.get('q') || '').trim();
      if (!q) return jsonResp({ results: [] }, 200, 60);

      const apiUrl =
        `https://api.mangadex.org/manga?title=${encodeURIComponent(q)}` +
        `&limit=8&includes[]=cover_art&order[relevance]=desc` +
        `&contentRating[]=safe&contentRating[]=suggestive&contentRating[]=erotica`;

      const res = await fetch(apiUrl, { headers: { 'User-Agent': 'DuongLamActivityHub/1.0' } });
      if (!res.ok) return jsonResp({ error: `MangaDex lỗi (${res.status})`, results: [] }, res.status, 30);

      const json = await res.json();
      const origin = url.origin;
      const results = (json.data || []).map(item => {
        const titleObj = item.attributes?.title || {};
        const title = titleObj.en || titleObj.vi || titleObj['ja-ro'] || Object.values(titleObj)[0] || 'Untitled';
        const coverRel = (item.relationships || []).find(r => r.type === 'cover_art');
        const fileName = coverRel?.attributes?.fileName || '';
        const coverUrl = fileName
          ? `${origin}/mangadex/cover/${item.id}/${encodeURIComponent(fileName)}`
          : '';
        return {
          id: item.id,
          title,
          status: item.attributes?.status || '',
          lastChapter: item.attributes?.lastChapter || '',
          coverUrl,
          url: `https://mangadex.org/title/${item.id}`,
        };
      });

      return jsonResp({ results }, 200, 300);
    }

    async function handleMangaCover(pathname) {
      const parts = pathname.split('/').filter(Boolean);
      if (parts.length < 4) return new Response('Bad Request', { status: 400, headers: CORS_HEADERS });
      const mangaId = parts[2];
      const fileName = decodeURIComponent(parts.slice(3).join('/'));
      const target = `https://uploads.mangadex.org/covers/${mangaId}/${fileName}.256.jpg`;

      const res = await fetch(target, { headers: { 'User-Agent': 'DuongLamActivityHub/1.0' } });
      if (!res.ok) return new Response('Not Found', { status: res.status, headers: CORS_HEADERS });

      const body = await res.arrayBuffer();
      return new Response(body, {
        status: 200,
        headers: {
          'Content-Type': res.headers.get('Content-Type') || 'image/jpeg',
          'Cache-Control': 'public, max-age=86400',
          ...CORS_HEADERS,
        },
      });
    }

    export default {
      async fetch(request, env) {
        if (request.method === 'OPTIONS') {
          return new Response(null, { status: 204, headers: CORS_HEADERS });
        }
        const url = new URL(request.url);
        try {
          if (url.pathname === '/pubg') return await handlePubg(url, env);
          if (url.pathname === '/mangadex/search') return await handleMangaSearch(url);
          if (url.pathname.startsWith('/mangadex/cover/')) return await handleMangaCover(url.pathname);
          return jsonResp({ ok: true, name: 'DuongLam Activity Hub Worker v2' });
        } catch (err) {
          return jsonResp({ error: String(err?.message || err) }, 500, 0);
        }
      },
    };
