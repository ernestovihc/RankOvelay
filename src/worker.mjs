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
export function normalizeFaceit(input) {
  let s = String(input ?? '').trim();
  if (/^https:\/\//i.test(s)) {
    const u = new URL(s);
    if (!['faceit.com','www.faceit.com'].includes(u.hostname) || u.port || u.username || u.password) throw Error('Invalid FACEIT URL');
    const m = u.pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?players\/([a-zA-Z0-9_-]+)\/?$/i);
    if (!m) throw Error('Invalid FACEIT URL');
    s = m[1];
  }
  if (!/^[a-zA-Z0-9_-]{1,32}$/.test(s)) throw Error('Invalid FACEIT nickname');
  return s.toLowerCase();
}
export function dotaRank(tier) {
  if (!Number.isInteger(tier)) return null;
  const names = ['','Herald','Guardian','Crusader','Archon','Legend','Ancient','Divine','Immortal'];
  const rank = Math.floor(tier / 10), stars = tier % 10;
  if (rank === 8 && stars === 0) return { rank:'Immortal', stars:0, tier };
  if (rank < 1 || rank > 7 || stars < 1 || stars > 5) return null;
  return {rank:names[rank], stars, tier};
}
export function sanitizeFaceit(data) {
  const cs = data?.games?.cs2;
  if (!Number.isSafeInteger(cs?.faceit_elo) || cs.faceit_elo < 0 || !Number.isInteger(cs.skill_level) || cs.skill_level < 1 || cs.skill_level > 10) return null;
  return { elo:cs.faceit_elo, level:cs.skill_level };
}
const json = (body,status=200,headers={}) => Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
export default {
  async fetch(request,env,ctx) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (request.method !== 'GET') return json({error:'Method not allowed'},405,{Allow:'GET'});
    if (!['/api/dota','/api/faceit'].includes(url.pathname)) return json({error:'Not found'},404);
    const face = url.pathname === '/api/faceit';
    let id;
    try { id = face ? normalizeFaceit(url.searchParams.get('id')) : normalizeDota(url.searchParams.get('id')); }
    catch { return json({error:'Invalid profile identifier'},400); }
    let stage = 'rate-limit';
    try {
      if (!env.CLIENT_LIMIT || !env.UPSTREAM_LIMIT) return json({error:'Service not configured'},503);
      const ip = request.headers.get('CF-Connecting-IP') || 'local';
      if (!(await env.CLIENT_LIMIT.limit({key:ip})).success) return json({error:'Too many requests'},429,{'Retry-After':'60'});
      stage = 'cache-read';
      const key = new Request(url.origin + url.pathname + '?id=' + encodeURIComponent(id));
      const cached = await caches.default.match(key);
      if (cached) return cached;
      stage = 'upstream-limit';
      if (!(await env.UPSTREAM_LIMIT.limit({key:face?'faceit':'dota'})).success) return json({error:'Upstream limit reached'},429,{'Retry-After':'60'});
      if (face && !env.FACEIT_API_KEY) return json({error:'FACEIT not configured'},503);
      const endpoint = face ? 'https://open.faceit.com/data/v4/players?game=cs2&nickname='+encodeURIComponent(id) : 'https://api.opendota.com/api/players/'+id;
      const headers = {Accept:'application/json'};
      if(face) headers.Authorization = 'Bearer '+env.FACEIT_API_KEY;
      stage = 'upstream-fetch';
      const response = await fetch(endpoint,{headers, redirect:'manual',signal:AbortSignal.timeout(9000)});
      // Never follow redirects: the FACEIT authorization header must stay on the original host.
      if(response.status>=300 && response.status<400) return json({error:'Upstream redirect rejected',stage:'upstream-status',upstreamStatus:response.status},502);
      if(response.status===404) return json({error:'Player not found'},404);
      if(response.status===429) return json({error:'Upstream busy'},429,{'Retry-After':'300'});
      if(!response.ok) return json({error:'Rating service unavailable',stage:'upstream-status',upstreamStatus:response.status},502);
      stage = 'upstream-json';
      const raw = await response.json();
      stage = 'rank-parse';
      const value = face ? sanitizeFaceit(raw) : dotaRank(raw.rank_tier);
      if (!value) return json({error:'Rank unavailable'},404);
      const result = json({...value,updatedAt:new Date().toISOString()},200,{'Cache-Control':'public, max-age=300'});
      // Cache failures must not hide a successfully retrieved rank.
      try { ctx.waitUntil(caches.default.put(key,result.clone()).catch(()=>{})); } catch {}
      return result;
    } catch (err) {
      const kind = err?.name === 'TimeoutError' || err?.name === 'AbortError' ? 'timeout' : 'request-failed';
      return json({error:'Rating service unavailable',stage,kind},502);
    }
  }
};
