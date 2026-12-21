import {normalizeDota,dotaRank} from './rank-utils.mjs';
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const isOverlay = params.get('overlay') === '1';
const games = ['dota','faceit'];
const roman = ['', 'I','II','III','IV','V'];
const dict={
 en:{language:'Language',title:'Your stream. Your rank.',intro:'Connect public profiles and create a browser source for OBS.',dotaPlaceholder:'Account ID or Dotabuff profile URL',faceitPlaceholder:'FACEIT nickname or profile URL',hint:'Leave a game blank to hide it. Dota supports account IDs and numeric Steam or Dotabuff URLs.',generate:'Generate OBS URL',url:'Browser source URL',copy:'Copy',open:'Open overlay ↗',privacy:'No login or user API keys. Dota requests go directly to OpenDota; FACEIT requests go through our Worker. No tracking scripts.',preview:'Preview',demo:'Example values',previewHint:'The generated overlay uses live data. The area outside the cards is transparent.',footer:'Open source · Independent project',loading:'Loading',updated:'Updated',unavailable:'Unavailable',stale:'Stale',limited:'Rate limited',rank:'RANK',level:'LEVEL',copied:'Copied.',manual:'Press Ctrl+C to copy.',noInput:'Enter at least one public profile.',badDota:'Enter a valid Dota account ID or numeric profile URL.',badFaceit:'Enter a valid FACEIT nickname or profile URL.'},
 ru:{language:'Язык',title:'Твой стрим. Твой рейтинг.',intro:'Подключи публичные профили и создай источник браузера для OBS.',dotaPlaceholder:'ID аккаунта или ссылка на Dotabuff',faceitPlaceholder:'Ник или ссылка на профиль FACEIT',hint:'Оставь поле пустым, чтобы скрыть игру. Dota поддерживает ID аккаунта и числовые ссылки Steam или Dotabuff.',generate:'Создать ссылку для OBS',url:'Ссылка источника браузера',copy:'Копировать',open:'Открыть виджет ↗',privacy:'Без входа в аккаунт и личных API-ключей. Dota запрашивается напрямую у OpenDota, FACEIT — через наш Worker. Без трекеров.',preview:'Предпросмотр',demo:'Пример данных',previewHint:'В готовом виджете будут актуальные данные. Пространство за карточками прозрачное.',footer:'Открытый код · Независимый проект',loading:'Загрузка',updated:'Обновлено',unavailable:'Недоступно',stale:'Устарело',limited:'Лимит запросов',rank:'РАНГ',level:'УРОВЕНЬ',copied:'Скопировано.',manual:'Нажми Ctrl+C для копирования.',noInput:'Укажи хотя бы один публичный профиль.',badDota:'Укажи ID Dota или числовую ссылку на профиль.',badFaceit:'Укажи корректный ник или ссылку FACEIT.'}
};
let lang=params.get('lang')==='ru'?'ru':params.get('lang')==='en'?'en':navigator.language.startsWith('ru')?'ru':'en';
const t=k=>dict[lang][k];
function setStatus(game,key,state){const el=$(game+'-status');el.textContent=t(key);el.dataset.state=state;}
function rankName(v){const ru={Herald:'Рекрут',Guardian:'Страж',Crusader:'Рыцарь',Archon:'Герой',Legend:'Легенда',Ancient:'Властелин',Divine:'Божество',Immortal:'Титан'};return (lang==='ru'?ru[v.rank]||v.rank:v.rank)+(v.stars?' '+roman[v.stars]:'');}
function showRank(game,v){
 if(game==='dota'){
  $('dota-row').dataset.tier=String(Math.floor(v.tier/10));$('dota-value').textContent=rankName(v);$('dota-medal').textContent=roman[v.stars]||'◆';$('dota-stars').textContent='★'.repeat(v.stars);
 } else {
  if(!Number.isSafeInteger(v.elo)||v.elo<0||!Number.isInteger(v.level)||v.level<1||v.level>10)throw Error('Invalid rank');
  $('faceit-row').dataset.level=String(v.level);const val=$('faceit-value');val.replaceChildren(document.createTextNode(v.elo.toLocaleString(lang==='ru'?'ru-RU':'en-US')+' '));const unit=document.createElement('em');unit.textContent='ELO';val.append(unit);$('faceit-medal').textContent=String(v.level);$('faceit-sub').textContent=t('level')+' '+v.level;
 }
}
function translate(){
 document.documentElement.lang=lang;
 document.querySelectorAll('[data-i18n]').forEach(el=>el.textContent=t(el.dataset.i18n));
 document.querySelectorAll('[data-placeholder]').forEach(el=>el.placeholder=t(el.dataset.placeholder));
 $('dota-sub').textContent=t('rank');
}
function validateFaceit(input){let s=input.trim();if(/^https:\/\//i.test(s)){const u=new URL(s);if(!['www.faceit.com','faceit.com'].includes(u.hostname)||u.port||u.username||u.password)throw Error('Bad URL');const m=u.pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?players\/([a-zA-Z0-9_-]+)\/?$/i);if(!m)throw Error('Bad URL');s=m[1];}if(!/^[a-zA-Z0-9_-]{1,32}$/.test(s))throw Error('Bad nickname');return s;}
translate();
if(isOverlay){
 $('setup').hidden=true;document.body.classList.add('overlay-mode');
 for(const game of games){
  $(game+'-row').hidden=!params.get(game);$(game+'-row').dataset[game==='dota'?'tier':'level']='0';$(game+'-value').textContent='—';$(game+'-medal').textContent='—';setStatus(game,'loading','loading');
 }
 $('dota-stars').textContent='';$('faceit-sub').textContent=t('level');
 async function refresh(game){
  if(!params.get(game))return;
  let delay=300000,limited=false;
  try{
   const u=game==='dota'?new URL('https://api.opendota.com/api/players/'+normalizeDota(params.get(game))):new URL('api/faceit',location.href);
   if(game==='faceit')u.searchParams.set('id',params.get(game));
   const res=await fetch(u,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(12000)});
   if(res.status===429){
    limited=true;delay=900000;const retry=res.headers.get('Retry-After');
    if(retry){const ms=/^\d+$/.test(retry)?Number(retry)*1000:Date.parse(retry)-Date.now();if(Number.isFinite(ms))delay=Math.max(delay,ms);}
    if(game==='dota'){const body=await res.json().catch(()=>null);if(body?.error==='daily api limit exceeded')delay=Math.max(delay,86400000);}
    throw Error('Rate limited');
   }
   if(!res.ok)throw Error('No rank');
   const raw=await res.json();const v=game==='dota'?dotaRank(raw.rank_tier):raw;if(!v)throw Error('Rank unavailable');
   showRank(game,v);setStatus(game,'updated','live');
  }catch{setStatus(game,limited?'limited':$(game+'-value').textContent==='—'?'unavailable':'stale','error');}
  finally{setTimeout(()=>refresh(game),Math.min(delay,2147483647));}
 }
 games.forEach(refresh);
}else{
 $('preview-stage').append($('overlay'));
 $('language').value=lang;
 function updatePreview(){
  const enabled=games.filter(game=>$(game).value.trim());
  for(const game of games)$(game+'-row').hidden=enabled.length===1&&!enabled.includes(game);
  $('dimensions').textContent=enabled.length===1?'320 × 64 px':'320 × 132 px';
  showRank('dota',{rank:'Ancient',stars:1,tier:61});showRank('faceit',{level:7,elo:1474});games.forEach(game=>setStatus(game,'preview','demo'));
 }
 function invalidate(){ $('output').hidden=true;$('notice').textContent='';updatePreview(); }
 $('language').addEventListener('change',()=>{lang=$('language').value==='ru'?'ru':'en';translate();invalidate();});
 games.forEach(game=>$(game).addEventListener('input',invalidate));updatePreview();
 $('form').addEventListener('submit',event=>{
  event.preventDefault();$('output').hidden=true;
  const url=new URL(location.pathname,location.origin);url.searchParams.set('overlay','1');url.searchParams.set('lang',lang);
  for(const game of games){
   const value=$(game).value.trim();if(!value)continue;
   try{url.searchParams.set(game,game==='dota'?normalizeDota(value):validateFaceit(value));}
   catch{$('notice').textContent=t(game==='dota'?'badDota':'badFaceit');$(game).focus();return;}
  }
  if(!games.some(game=>url.searchParams.has(game))){$('notice').textContent=t('noInput');return;}
  $('url').value=url.href;$('open').href=url.href;$('output').hidden=false;$('notice').textContent='';
 });
 $('copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('url').value);$('notice').textContent=t('copied');}catch{$('url').select();$('notice').textContent=t('manual');}});
}
