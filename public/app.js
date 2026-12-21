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
    try {
      const u = new URL('api/'+game,location.href);
      u.searchParams.set('id',params.get(game));
      const res = await fetch(u,{cache:'no-store',signal:AbortSignal.timeout(12000)});
      if(!res.ok) throw Error('No rank');
      const v = await res.json();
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
      setTimeout(()=>refresh(game),300000);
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
