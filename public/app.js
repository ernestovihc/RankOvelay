import {normalizeDota,dotaRank,dotaResults} from './rank-utils.mjs?v=4';
import {artwork} from './artwork-config.mjs?v=5';
import {artworkPath,mountArtwork} from './artwork.mjs?v=5';
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const isOverlay = params.get('overlay') === '1';
const games = ['dota','faceit'];
const roman = ['', 'I','II','III','IV','V'];
const dict={
 en:{language:'Language',title:'Your stream. Your rank.',intro:'Connect public profiles and create a browser source for OBS.',dotaPlaceholder:'Account ID or Dotabuff profile URL',faceitPlaceholder:'FACEIT nickname or profile URL',hint:'Leave a game blank to hide it. Dota supports account IDs and numeric Steam or Dotabuff URLs.',generate:'Generate OBS URL',url:'Browser source URL',copy:'Copy',open:'Open overlay ↗',privacy:'No login or user API keys. Dota requests go directly to OpenDota; FACEIT requests go through our Worker. No tracking scripts.',preview:'Preview',demo:'Example values',previewHint:'The generated overlay uses live data. The area outside the cards is transparent.',footer:'Open source · Independent project',loading:'Loading',updated:'Updated',unavailable:'Unavailable',stale:'Stale',limited:'Rate limited',rank:'RANK',level:'LEVEL',copied:'Copied.',manual:'Press Ctrl+C to copy.',noInput:'Enter at least one public profile.',badDota:'Enter a valid Dota account ID or numeric profile URL.',badFaceit:'Enter a valid FACEIT nickname or profile URL.'},
 ru:{language:'Язык',title:'Твой стрим. Твой рейтинг.',intro:'Подключи публичные профили и создай источник браузера для OBS.',dotaPlaceholder:'ID аккаунта или ссылка на Dotabuff',faceitPlaceholder:'Ник или ссылка на профиль FACEIT',hint:'Оставь поле пустым, чтобы скрыть игру. Dota поддерживает ID аккаунта и числовые ссылки Steam или Dotabuff.',generate:'Создать ссылку для OBS',url:'Ссылка источника браузера',copy:'Копировать',open:'Открыть виджет ↗',privacy:'Без входа в аккаунт и личных API-ключей. Dota запрашивается напрямую у OpenDota, FACEIT — через наш Worker. Без трекеров.',preview:'Предпросмотр',demo:'Пример данных',previewHint:'В готовом виджете будут актуальные данные. Пространство за карточками прозрачное.',footer:'Открытый код · Независимый проект',loading:'Загрузка',updated:'Обновлено',unavailable:'Недоступно',stale:'Устарело',limited:'Лимит запросов',rank:'РАНГ',level:'УРОВЕНЬ',copied:'Скопировано.',manual:'Нажми Ctrl+C для копирования.',noInput:'Укажи хотя бы один публичный профиль.',badDota:'Укажи ID Dota или числовую ссылку на профиль.',badFaceit:'Укажи корректный ник или ссылку FACEIT.'},
 uk:{language:'Мова',title:'Твій стрім. Твій рейтинг.',intro:'Підключи публічні профілі та створи джерело браузера для OBS.',dotaPlaceholder:'ID акаунта або посилання на Dotabuff',faceitPlaceholder:'Нік або посилання на профіль FACEIT',hint:'Залиш поле порожнім, щоб приховати гру. Dota підтримує ID акаунта та числові посилання Steam або Dotabuff.',generate:'Створити посилання для OBS',url:'Посилання джерела браузера',copy:'Копіювати',open:'Відкрити віджет ↗',privacy:'Без входу в акаунт і персональних API-ключів. Dota запитується безпосередньо в OpenDota, FACEIT — через наш Worker. Без трекерів.',preview:'Попередній перегляд',demo:'Приклад даних',previewHint:'Готовий віджет показує актуальні дані. Простір за картками прозорий.',footer:'Відкритий код · Незалежний проєкт',loading:'Завантаження',updated:'Оновлено',unavailable:'Недоступно',stale:'Застаріло',limited:'Ліміт запитів',rank:'РАНГ',level:'РІВЕНЬ',copied:'Скопійовано.',manual:'Натисни Ctrl+C для копіювання.',noInput:'Вкажи хоча б один публічний профіль.',badDota:'Вкажи ID Dota або числове посилання на профіль.',badFaceit:'Вкажи коректний нік або посилання FACEIT.'}
};
Object.assign(dict.en,{lastFive:'Last 5',win:'Win',loss:'Loss',unknown:'Unknown',historyUnavailable:'No data',historyStale:'Stale',historyLimited:'Limited',sample:'Preview'});
Object.assign(dict.ru,{lastFive:'Последние 5',win:'Победа',loss:'Поражение',unknown:'Нет данных',historyUnavailable:'Нет данных',historyStale:'Устарело',historyLimited:'Лимит',sample:'Пример'});
Object.assign(dict.uk,{lastFive:'Останні 5',win:'Перемога',loss:'Поразка',unknown:'Немає даних',historyUnavailable:'Немає даних',historyStale:'Застаріло',historyLimited:'Ліміт',sample:'Приклад'});
let lang=['en','ru','uk'].includes(params.get('lang'))?params.get('lang'):['ru','uk'].includes(navigator.language.split('-')[0])?navigator.language.split('-')[0]:'en';
const t=k=>dict[lang][k];
function setStatus(game,key,state){const el=$(game+'-status');el.textContent=t(key);el.dataset.state=state;}
function rankName(v){const ru={Herald:'Рекрут',Guardian:'Страж',Crusader:'Рыцарь',Archon:'Герой',Legend:'Легенда',Ancient:'Властелин',Divine:'Божество',Immortal:'Титан'};const uk={Herald:'Вісник',Guardian:'Вартовий',Crusader:'Хрестоносець',Archon:'Архонт',Legend:'Легенда',Ancient:'Древній',Divine:'Божество',Immortal:'Безсмертний'};return ((lang==='ru'?ru:lang==='uk'?uk:{})[v.rank]||v.rank)+(v.stars?' '+roman[v.stars]:'');}
function showRank(game,v){
 if(game==='dota'){
  $('dota-row').dataset.tier=String(Math.floor(v.tier/10));$('dota-value').textContent=rankName(v);$('dota-medal').textContent=roman[v.stars]||'◆';$('dota-stars').textContent='★'.repeat(v.stars);
  mountArtwork($('dota-artwork'),artworkPath(artwork,'dota',v.tier));
 } else {
  if(!Number.isSafeInteger(v.elo)||v.elo<0||!Number.isInteger(v.level)||v.level<1||v.level>10)throw Error('Invalid rank');
  $('faceit-row').dataset.level=String(v.level);const val=$('faceit-value');val.replaceChildren(document.createTextNode(v.elo.toLocaleString(({ru:'ru-RU',uk:'uk-UA',en:'en-US'})[lang])+' '));const unit=document.createElement('em');unit.textContent='ELO';val.append(unit);$('faceit-medal').textContent=String(v.level);$('faceit-sub').textContent=t('level')+' '+v.level;
  mountArtwork($('faceit-artwork'),artworkPath(artwork,'faceit',v.level));
 }
}
const histories={};
function showResults(game,values,state='ok'){
 const valid=Array.isArray(values)&&values.length<=5&&values.every(x=>x===null||x==='W'||x==='L');
 if(valid)histories[game]=values;
 const list=histories[game]||[];
 const row=$(game+'-history');
 row.dataset.state=state==='ok'||state==='demo'||state==='loading'?state:list.length?'stale':'error';
 const status=$(game+'-history-status');
 status.textContent=state==='ok'||state==='demo'?'':state==='loading'?t('loading'):state==='limited'?t('historyLimited'):list.length?t('historyStale'):t('historyUnavailable');
 const slots=[...list,...Array(5-list.length).fill(null)].reverse();
 $(game+'-results').replaceChildren(...slots.map(x=>{
  const el=document.createElement('span');el.className='result';el.dataset.result=x||'';el.textContent=x||'—';el.title=t(x==='W'?'win':x==='L'?'loss':'unknown');el.setAttribute('aria-label',el.title);return el;
 }));
}
function translate(){
 document.documentElement.lang=lang;
 document.querySelectorAll('[data-i18n]').forEach(el=>el.textContent=t(el.dataset.i18n));
 document.querySelectorAll('[data-placeholder]').forEach(el=>el.placeholder=t(el.dataset.placeholder));
 $('dota-sub').textContent=t('rank');
 document.querySelectorAll('[data-lang]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.lang===lang)));
 document.querySelector('.language').setAttribute('aria-label',t('language'));
}
function validateFaceit(input){let s=input.trim();if(/^https:\/\//i.test(s)){const u=new URL(s);if(!['www.faceit.com','faceit.com'].includes(u.hostname)||u.port||u.username||u.password)throw Error('Bad URL');const m=u.pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?players\/([a-zA-Z0-9_-]+)\/?$/i);if(!m)throw Error('Bad URL');s=m[1];}if(!/^[a-zA-Z0-9_-]{1,32}$/.test(s))throw Error('Bad nickname');return s;}
translate();
for(const game of games){if(!isOverlay||params.get(game))mountArtwork($(game+'-logo'),artworkPath(artwork,'logo',game));}
if(isOverlay){
 $('setup').hidden=true;document.body.classList.add('overlay-mode');
 for(const game of games){
  $(game+'-row').hidden=!params.get(game);$(game+'-row').dataset[game==='dota'?'tier':'level']='0';$(game+'-value').textContent='—';$(game+'-medal').textContent='—';setStatus(game,'loading','loading');showResults(game,null,'loading');
 }
 $('dota-stars').textContent='';$('faceit-sub').textContent=t('level');
 let dotaHistoryAfter=0;
 async function refreshDotaHistory(){
  if(Date.now()<dotaHistoryAfter)return;
  try{
   const u=new URL('https://api.opendota.com/api/players/'+normalizeDota(params.get('dota'))+'/matches');
   u.searchParams.set('lobby_type','7');u.searchParams.set('limit','10');
   const res=await fetch(u,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(12000)});
   if(res.status===429){
    const retry=res.headers.get('Retry-After');
    const ms=retry?(/^\d+$/.test(retry)?Number(retry)*1000:Date.parse(retry)-Date.now()):0;
    const body=await res.json().catch(()=>null);
    dotaHistoryAfter=Date.now()+Math.max(900000,Number.isFinite(ms)?ms:0,body?.error==='daily api limit exceeded'?86400000:0);
    showResults('dota',null,'limited');return;
   }
   if(!res.ok)throw Error('No history');
   showResults('dota',dotaResults(await res.json()));
  }catch{showResults('dota',null,'unavailable');}
 }
 async function refresh(game){
  if(!params.get(game))return;
  let delay=300000,limited=false;
  try{
   const u=game==='dota'?new URL('https://api.opendota.com/api/players/'+normalizeDota(params.get(game))):new URL('api/faceit',location.href);
   if(game==='faceit')u.searchParams.set('id',params.get(game));
   const res=await fetch(u,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(game==='faceit'?22000:12000)});
   if(res.status===429){
    limited=true;delay=900000;const retry=res.headers.get('Retry-After');
    if(retry){const ms=/^\d+$/.test(retry)?Number(retry)*1000:Date.parse(retry)-Date.now();if(Number.isFinite(ms))delay=Math.max(delay,ms);}
    if(game==='dota'){const body=await res.json().catch(()=>null);if(body?.error==='daily api limit exceeded')delay=Math.max(delay,86400000);}
    throw Error('Rate limited');
   }
   if(!res.ok)throw Error('No rank');
   const raw=await res.json();const v=game==='dota'?dotaRank(raw.rank_tier):raw;if(!v)throw Error('Rank unavailable');
   showRank(game,v);setStatus(game,'updated','live');
   if(game==='faceit')showResults(game,raw.results,raw.historyStatus==='ok'&&Array.isArray(raw.results)?'ok':raw.historyStatus==='limited'?'limited':'unavailable');
   else await refreshDotaHistory();
  }catch{showResults(game,null,limited?'limited':'unavailable');setStatus(game,limited?'limited':$(game+'-value').textContent==='—'?'unavailable':'stale','error');}
  finally{setTimeout(()=>refresh(game),Math.min(delay,2147483647));}
 }
 games.forEach(refresh);
}else{
 $('preview-stage').append($('overlay'));
 function updatePreview(){
  const enabled=games.filter(game=>$(game).value.trim());
  for(const game of games)$(game+'-row').hidden=enabled.length===1&&!enabled.includes(game);
  $('dimensions').textContent=enabled.length===1?'320 × 88 px':'320 × 180 px';
  showRank('dota',{rank:'Ancient',stars:1,tier:61});showRank('faceit',{level:7,elo:1474});games.forEach(game=>{setStatus(game,'sample','demo');showResults(game,game==='dota'?['W','L','W','W','L']:['L','W','W','L','W'],'demo');});
 }
 function invalidate(){ $('output').hidden=true;$('notice').textContent='';updatePreview(); }
 document.querySelectorAll('[data-lang]').forEach(el=>el.addEventListener('click',()=>{lang=el.dataset.lang;translate();invalidate();}));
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
