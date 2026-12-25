import {normalizeDota,dotaRank} from '../public/rank-utils.mjs';
export {normalizeDota,dotaRank};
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
  return s;
}
export function sanitizeFaceit(data) {
  const cs = data?.games?.cs2;
  if (!Number.isSafeInteger(cs?.faceit_elo) || cs.faceit_elo < 0 || !Number.isInteger(cs.skill_level) || cs.skill_level < 1 || cs.skill_level > 10) return null;
  return { elo:cs.faceit_elo, level:cs.skill_level };
}
export function faceitResults(data,playerId) {
  if(!Array.isArray(data?.items)) throw Error('Invalid history');
  const seen=new Set();
  return [...data.items].filter(m=>m?.game_id==='cs2' && Number.isFinite(m.finished_at) && m.finished_at>0 && typeof m.match_id==='string' && String(m.status).toLowerCase()==='finished')
    .sort((a,b)=>b.finished_at-a.finished_at)
    .filter(m=>!seen.has(m.match_id)&&seen.add(m.match_id)).slice(0,5)
    .map(m=>{
      const teams=Object.entries(m.teams||{});
      const own=teams.filter(([,team])=>Array.isArray(team?.players)&&team.players.some(p=>p?.player_id===playerId));
      const winner=m.results?.winner;
      if(own.length!==1||typeof winner!=='string'||!teams.some(([key])=>key===winner))return null;
      return own[0][0]===winner?'W':'L';
    });
}
const json = (body,status=200,headers={}) => Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
async function faceitHistory(raw,env,ctx,origin,headers) {
  const id=raw?.player_id;
  if(typeof id!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))return {historyStatus:'unavailable'};
  const cooldown=new Request(origin+'/internal-cache/faceit-history?id='+id);
  try {
    if(await caches.default.match(cooldown))return {historyStatus:'limited'};
    if(!(await env.UPSTREAM_LIMIT.limit({key:'faceit'})).success)return {historyStatus:'limited'};
    const res=await fetch('https://open.faceit.com/data/v4/players/'+id+'/history?game=cs2&limit=20&from=0',{headers,redirect:'manual',signal:AbortSignal.timeout(9000)});
    if(res.status===429){
      const retry=res.headers.get('Retry-After');
      const seconds=retry ? (/^\d+$/.test(retry)?Number(retry):(Date.parse(retry)-Date.now())/1000):0;
      const ttl=Math.max(900,Number.isFinite(seconds)?Math.ceil(seconds):0);
      try{ctx.waitUntil(caches.default.put(cooldown,json({limited:true},200,{'Cache-Control':'public, max-age='+ttl})).catch(()=>{}));}catch{}
      return {historyStatus:'limited'};
    }
    if(!res.ok)return {historyStatus:'unavailable'};
    return {historyStatus:'ok',results:faceitResults(await res.json(),id)};
  }catch{return {historyStatus:'unavailable'};}
}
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
      const endpoint = face ? 'https://open.faceit.com/data/v4/players?nickname='+encodeURIComponent(id) : 'https://api.opendota.com/api/players/'+id;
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
      const history = face ? await faceitHistory(raw,env,ctx,url.origin,headers) : {};
      const result = json({...value,...history,updatedAt:new Date().toISOString()},200,{'Cache-Control':'public, max-age=300'});
      // Cache failures must not hide a successfully retrieved rank.
      try { ctx.waitUntil(caches.default.put(key,result.clone()).catch(()=>{})); } catch {}
      return result;
    } catch (err) {
      const kind = err?.name === 'TimeoutError' || err?.name === 'AbortError' ? 'timeout' : 'request-failed';
      return json({error:'Rating service unavailable',stage,kind},502);
    }
  }
};
