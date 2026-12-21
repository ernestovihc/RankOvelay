import {normalizeDota,dotaRank} from './rank-utils.mjs';
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const isOverlay = params.get('overlay') === '1';
const games = ['dota','faceit'];
const roman = ['', 'I','II','III','IV','V'];
if (isOverlay) {
  $('setup').hidden = true;
  document.body.classList.add('overlay-mode');
  for(const game of games) {
    $(''+game+'-row').hidden = !params.get(game);
    $(game+'-value').textContent = '—';
    $(game+'-medal').textContent = '—';
    $(game+'-status').textContent = 'Loading';
  }
  async function refresh(game) {
    if(!params.get(game)) return;
    let delay = 300000;
    try {
      const u = game==='dota' ? new URL('https://api.opendota.com/api/players/'+normalizeDota(params.get(game))) : new URL('api/faceit',location.href);
      if(game==='faceit') u.searchParams.set('id',params.get(game));
      const res = await fetch(u,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(12000)});
      if(res.status===429) {
        delay=900000;
        const retry=res.headers.get('Retry-After');
        if(retry) { const ms=/^\d+$/.test(retry)?Number(retry)*1000:Date.parse(retry)-Date.now(); if(Number.isFinite(ms)) delay=Math.max(delay,ms); }
        if(game==='dota') {
          const body=await res.json().catch(()=>null);
          if(body?.error==='daily api limit exceeded') delay=Math.max(delay,86400000);
        }
        throw Error('Rate limited');
      }
      if(!res.ok) throw Error('No rank');
      const raw = await res.json();
      const v = game==='dota'?dotaRank(raw.rank_tier):raw;
      if(!v) throw Error('Rank unavailable');
      if(game==='dota') {
        $(game+'-value').textContent = v.rank+(v.stars?' '+roman[v.stars]:'');
        $(game+'-medal').textContent = roman[v.stars]||'♢';
      } else {
        $(game+'-value').textContent = v.elo.toLocaleString('en-US')+' ELO';
        $(game+'-medal').textContent = String(v.level);
      }
      $(game+'-status').textContent = 'Updated';
    } catch {
      $(game+'-status').textContent = $(game+'-value').textContent==='—'?'Unavailable':'Stale';
    } finally {
      setTimeout(()=>refresh(game),Math.min(delay,2147483647));
    }
  }
  games.forEach(refresh);
} else {
  $('form').addEventListener('submit', event=>{
    event.preventDefault();
    const url = new URL(location.pathname,location.origin);
    url.searchParams.set('overlay','1');
    for(const game of games) {
      const value=$(game).value.trim();
      if(value) url.searchParams.set(game,value);
    }
    if(!games.some(game=>url.searchParams.has(game))) {
      $('notice').textContent='Enter at least one public profile.'; return;
    }
    $('url').value=url.href;
    $('open').href=url.href;
    $('output').hidden=false;
    $('notice').textContent='';
  });
  $('copy').addEventListener('click',async()=>{
    try { await navigator.clipboard.writeText($('url').value); $('notice').textContent='Copied.'; }
    catch { $('url').select(); $('notice').textContent='Press Ctrl+C to copy.'; }
  });
}
