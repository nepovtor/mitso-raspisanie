import {stamp,add,monday,parse,normalize,makeICS} from './data.mjs';
const $=id=>document.getElementById(id);
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
const write=(k,o)=>{try{localStorage.setItem(k,JSON.stringify(o));return true}catch{return false}};
const fmt=(date,opts)=>new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',...opts}).format(new Date(date+'T12:00:00Z'));
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const today=()=>stamp(new Date());
let date=today(),mode='day',sub=read('mitso-subgroup',''), saved=read('mitso-2321-data',null);
let rows=[];try{if(saved?.lessons?.length)rows=normalize(saved.lessons)}catch{saved=null}
let online=read('mitso-2321-official-v1',null),syncState='loading',running=false;
try{if(online)online={...online,lessons:online.lessons.length?normalize(online.lessons):[]}}catch{online=null}
const officialDays=()=>new Set(online?.dates??[]);
const allRows=()=>{const days=officialDays();return [...rows.filter(l=>!days.has(l.date)),...(online?.lessons??[])]};
const shortStamp=v=>new Intl.DateTimeFormat('ru-RU',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Minsk'}).format(new Date(v));
const visible=l=>!sub||!l.subgroup||l.subgroup===sub;
function e(tag,text,cls){let a=document.createElement(tag);if(text)a.textContent=text;if(cls)a.className=cls;return a}
function card(l){const a=e('article','','lesson'),time=e('div',l.start,'lesson-time'), d=e('div');time.append(e('small',l.end));if(l.type)d.append(e('span',l.type,'tag'));d.append(e('h3',l.subject));const info=[l.room?'Ауд. '+l.room:'',l.teacher,l.subgroup?'Подгруппа '+l.subgroup:''].filter(Boolean).join(' · ');if(info)d.append(e('p',info));a.append(time,d);return a}
function empty(title,body){let x=e('div','','empty');x.append(e('h3',title),e('p',body));return x}
function render(){
 const records=allRows(), known=officialDays();const first=monday(date),last=add(first,6), td=today(), same=fmt(first,{month:'long'})===fmt(last,{month:'long'});
 $('today-label').textContent=cap(fmt(td,{weekday:'long',day:'numeric',month:'long'}));
 $('week-caption').textContent=(first===monday(td)?'Эта неделя':first===add(monday(td),7)?'Следующая неделя':'Учебная неделя')+' · '+last.slice(0,4);
 $('week-label').textContent=(same?Number(first.slice(-2)):fmt(first,{day:'numeric',month:'long'}))+'–'+fmt(last,{day:'numeric',month:'long'});
 $('date-label').textContent=mode==='week'?'Все дни недели':cap(fmt(date,{weekday:'long',day:'numeric',month:'long'}));
 $('agenda-caption').textContent=(sub?'Подгруппа '+sub:'Обе подгруппы');
 const days=Array.from({length:7},(_,i)=>add(first,i));
 $('days').replaceChildren(...days.map(d=>{
   let b=e('button','',records.some(l=>l.date===d&&visible(l))?'day has':'day');b.type='button'; b.setAttribute('aria-pressed',String(d===date));b.setAttribute('aria-label',fmt(d,{weekday:'long',day:'numeric',month:'long'})); if(d===td)b.setAttribute('aria-current','date'); b.append(e('small',cap(fmt(d,{weekday:'short'}))),e('strong',String(Number(d.slice(-2)))),e('i'));b.onclick=()=>{date=d; mode='day';render();$('days').querySelector('[aria-pressed=true]')?.focus();};return b;
 }));
 $('day-mode').setAttribute('aria-pressed',String(mode==='day'));
 $('week-mode').setAttribute('aria-pressed',String(mode==='week'));
 const a=$('items');a.replaceChildren();
 const selected=mode==='day'?[date]:days; let found=false;
 for(const d of selected){const list=records.filter(l=>l.date===d&&visible(l));if(!list.length)continue;found=true;if(mode==='week'){let block=e('section','','week-day');block.append(e('h3',cap(fmt(d,{weekday:'long',day:'numeric',month:'long'}))));block.append(...list.map(card));a.append(block)}else a.append(...list.map(card))}
 if(!found){
   const covered=selected.every(d=>known.has(d));
   a.append(covered?empty('Нет занятий','По данным МИТСО для выбранных дат и подгруппы занятий не указано.'):empty('Нет подтверждённых данных','Источник ещё не передал расписание на эти даты. Это не значит, что занятий нет.'));
 }
 $('refresh').disabled=running;
 $('sync-label').textContent=syncState==='loading'?'Загружаем опубликованную копию…':syncState==='ready'&&online?.sourceStatus==='partial'?'МИТСО · неполная копия':syncState==='ready'?'МИТСО · копия от '+shortStamp(online.checkedAt):online?'Сохранённая копия · '+shortStamp(online.checkedAt):'Нет опубликованной копии расписания';
 if(online?.sourceStatus==='partial'){$('status-title').textContent='Подтверждена часть расписания';$('status-copy').textContent='Два слота 21 декабря сверены по официальной форме МИТСО. Остальные занятия пока не подтверждены.'}
 else if(online){$('status-title').textContent=syncState==='ready'?'Данные с портала МИТСО':'Последняя копия МИТСО';$('status-copy').textContent='Последняя успешная проверка: '+shortStamp(online.checkedAt)+'. GitHub проверяет источник по четвергам в 19:00 по Минску. Кнопка «Обновить» загружает последнюю опубликованную копию.'}
 else if(saved?.lessons?.length){$('status-title').textContent='Импорт с устройства';$('status-copy').textContent='Загружено '+shortStamp(saved.at)+'. Эти записи не сверены с порталом.'}
 else {$('status-title').textContent='Источник МИТСО';$('status-copy').textContent='Пока портал не подтвердил расписание, можно открыть его напрямую или загрузить полученный файл.'}

}
for(const [id,n] of [['prev',-7],['next',7]])$(id).onclick=()=>{date=add(date,n);render()};
$('today').onclick=()=>{date=today();mode='day';render()};
$('day-mode').onclick=()=>{mode='day';render()};$('week-mode').onclick=()=>{mode='week';render()};
$('options').onclick=()=>{$('subgroup').value=sub;$('settings').showModal()};
$('subgroup').onchange=ev=>{sub=ev.target.value;write('mitso-subgroup',sub);render()};
$('import').onclick=()=>{$('import-note').textContent='';$('loader').showModal()};
$('apply').onclick=async()=>{
 const n=$('import-note'), f=$('source-file').files[0];
 try{
  if(f?.size>500000)throw Error('Файл слишком большой.');
  const incoming=parse(f?await f.text():$('source-text').value);
  let dates=new Set(incoming.map(x=>x.date));
  if(rows.some(r=>dates.has(r.date))&&!confirm('Заменить записи на даты из импортируемого файла? Другие дни не изменятся.'))return;
  rows=normalize([...rows.filter(x=>!dates.has(x.date)),...incoming]);
  saved={at:new Date().toISOString(),lessons:rows}; const ok=write('mitso-2321-data',saved);
  date=incoming.find(l=>l.date>=today())?.date??incoming[0].date;
  mode='day';render();n.textContent='Загружено занятий: '+incoming.length+'.'+(ok?'':' Браузер не смог сохранить данные между сеансами.');
  $('source-file').value='';$('source-text').value='';
 }catch(err){n.textContent=err instanceof SyntaxError?'Не удалось разобрать JSON. Проверьте формат файла.':err.message}
};
$('export').onclick=()=>{const filtered=allRows().filter(visible);if(!filtered.length){$('settings-note').textContent='Нет загруженных занятий для экспорта.';return}const url=URL.createObjectURL(new Blob([makeICS(filtered)],{type:'text/calendar;charset=utf-8'}));let link=e('a');link.href=url;link.download='mitso-2321.ics';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);$('settings-note').textContent='Файл расписания подготовлен.'};
async function refresh(){
 if(running)return;running=true;syncState='loading';render();
 try{
  const res=await fetch('./schedule.json',{cache:'no-store',signal:AbortSignal.timeout(14500)});
  if(!res.ok)throw Error('offline');
  const next=await res.json();
  if(next.sourceStatus==='unavailable')throw Error('offline');
  if(!Array.isArray(next.dates)||(!next.dates.length&&next.sourceStatus!=='partial')||!Number.isFinite(Date.parse(next.checkedAt)))throw Error('invalid');
  online={...next,lessons:next.lessons.length?normalize(next.lessons):[]};
  write('mitso-2321-official-v1',online);syncState='ready';
 }catch{syncState='unavailable'}finally{running=false;render()}
}
$('refresh').onclick=refresh;
render();refresh();
setInterval(()=>{if(!document.hidden)refresh()},15*60*1000);
window.addEventListener('online',refresh);
if('serviceWorker'  in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
