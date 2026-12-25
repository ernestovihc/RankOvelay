export function normalizeDota(input) {
  const s = String(input ?? '').trim();
  let id = s;
  if (/^https:\/\//i.test(s)) {
    const u = new URL(s);
    if (u.username || u.password || u.port) throw Error('Invalid profile');
    const m = u.hostname === 'www.dotabuff.com' || u.hostname === 'dotabuff.com'
      ? u.pathname.match(/^\/players\/(\d+)\/?$/)
      : u.hostname === 'steamcommunity.com' ? u.pathname.match(/^\/profiles\/(\d+)\/?$/) : null;
    if (!m) throw Error('Use numeric Steam profile or Dotabuff URL');
    id = m[1];
  }
  if (!/^\d{1,17}$/.test(id)) throw Error('Invalid account ID');
  let n = BigInt(id);
  if (n >= 76561197960265728n) n -= 76561197960265728n;
  if (n < 1n || n > 4294967295n) throw Error('Invalid account ID');
  return String(n);
}
export function dotaRank(tier) {
  if (!Number.isInteger(tier)) return null;
  const names = ['','Herald','Guardian','Crusader','Archon','Legend','Ancient','Divine','Immortal'];
  const rank = Math.floor(tier / 10), stars = tier % 10;
  if (rank === 8 && stars === 0) return { rank:'Immortal', stars:0, tier };
  if (rank < 1 || rank > 7 || stars < 1 || stars > 5) return null;
  return {rank:names[rank], stars, tier};
}

export function dotaResults(matches) {
  if(!Array.isArray(matches)) throw Error('Invalid history');
  const seen=new Set();
  return [...matches].filter(m=>m?.lobby_type===7 && Number.isSafeInteger(m.match_id) && Number.isFinite(m.start_time))
    .sort((a,b)=>b.start_time-a.start_time||b.match_id-a.match_id)
    .filter(m=>!seen.has(m.match_id)&&seen.add(m.match_id)).slice(0,5)
    .map(m=>typeof m.radiant_win==='boolean' && Number.isInteger(m.player_slot) && m.player_slot>=0 && m.player_slot<=255
      ? ((m.player_slot<128)===m.radiant_win?'W':'L'):null);
}
