export const zone='Europe/Minsk';
export const stamp=(d)=>new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
export const add=(date,n)=>{let d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
export const monday=(date)=>add(date,-((new Date(date+'T12:00:00Z').getUTCDay()+6)%7));
const dateOk=(v)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const timeOk=(v)=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
const delim=(row)=>{let c=[],s='',q=false;for(let i=0;i<row.length;i++){let x=row[i]; if(x==='"'&&row[i+1]==='"'&&q){s+='"';i++}else if(x==='"')q=!q;else if(x===';'&&!q){c.push(s);s=''}else s+=x}if(q)throw Error('Не закрыта кавычка в строке.');return [...c,s]};
const keys=['date','start','end','subject','room','type','teacher','subgroup'];
export function normalize(raw){
 if(!Array.isArray(raw)||!raw.length||raw.length>1500)throw Error('Нужен список от 1 до 1500 занятий.');
 let data=raw.map((r,i)=>{
  if(!r||typeof r!=='object')throw Error('Неверная запись №'+(i+1)+'.');
  let o=Object.fromEntries(keys.map(k=>[k,String(r[k]??'').trim()]));
  if(!dateOk(o.date)||!timeOk(o.start)||!timeOk(o.end)||o.start>=o.end||!o.subject)throw Error('Запись №'+(i+1)+': проверьте дату, время и название пары.');
  if(o.subgroup&&!['1','2'].includes(o.subgroup))throw Error('Запись №'+(i+1)+': подгруппа должна быть 1, 2 или пустой.');
  if(Object.values(o).some(v=>v.length>300))throw Error('Слишком длинное поле в записи №'+(i+1)+'.'); return o;
 });
 return Array.from(new Map(data.map(o=>[JSON.stringify(o),o])).values()).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
}
function icsDate(line){
 if(!line)throw Error('У события в календаре нет времени.');
 const ix=line.indexOf(':'), k=line.slice(0,ix), v=line.slice(ix+1);
 if(k.includes('TZID=')&&!k.includes('TZID=Europe/Minsk'))throw Error('Поддерживается часовой пояс Europe/Minsk или UTC.');
 if(!/^\d{8}T\d{6}Z?$/.test(v))throw Error('Импортируются только события с точным временем.');
 const date=v.slice(0,4)+'-'+v.slice(4,6)+'-'+v.slice(6,8), time=v.slice(9,11)+':'+v.slice(11,13);
 if(!dateOk(date)||!timeOk(time))throw Error('Неверное время в календаре.');
 if(v.endsWith('Z')){let d=new Date(date+'T'+time+':00Z');return [stamp(d),new Intl.DateTimeFormat('ru',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d)];}
 return [date,time];
}
const unesc=s=>s.replace(/\\([nN,;\\])/g,(_,x)=>/n/i.test(x)?' ':x);
export function parse(text){
 const s=text.replace(/^\uFEFF/,'').trim(); if(!s)throw Error('Выберите файл или вставьте расписание.');
 if(s.length>500000)throw Error('Файл слишком большой.');
 if(/^[\[{]/.test(s)){let j=JSON.parse(s);return normalize(Array.isArray(j)?j:j.lessons)}
 if(/^BEGIN:VCALENDAR/i.test(s)){
  let raw=s.replace(/\r?\n[ \t]/g,'').split('BEGIN:VEVENT').slice(1).map(block=>{
   const lines=block.split('END:VEVENT')[0].split(/\r?\n/), get=name=>lines.find(x=>x.startsWith(name+':')||x.startsWith(name+';'));
   if(get('RRULE')||get('RDATE')||get('RECURRENCE-ID'))throw Error('Повторяющиеся события импортируйте отдельными датами.');
   if((get('STATUS')||'').includes('CANCELLED'))return null;
   let [date,start]=icsDate(get('DTSTART')), [endDate,end]=icsDate(get('DTEND'));if(endDate!==date)throw Error('Занятие должно начинаться и заканчиваться в один день.');
   const val=n=>{let l=get(n);return l?unesc(l.slice(l.indexOf(':')+1)):''};
   return {date,start,end,subject:val('SUMMARY'),room:val('LOCATION')};
  });return normalize(raw.filter(Boolean));
 }
 return normalize(s.split(/\r?\n/).filter(x=>x.trim()).filter((x,i)=>i!==0||!/^(дата|date);/i.test(x)).map(x=>{let a=delim(x);if(a.length>8)throw Error('В строке больше восьми полей.');return Object.fromEntries(keys.map((k,i)=>[k,a[i]??'']))}));
}
const icsSafe=s=>s.replace(/\\/g,'\\\\').replace(/[\r\n]/g,' ').replace(/([,;])/g,'\\$1');
export function makeICS(rows){
 let now=new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
 let toUTC=(date,time)=>new Date(date+'T'+time+':00+03:00').toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//MITSO 2321//Schedule//RU','CALSCALE:GREGORIAN',...rows.flatMap((l,i)=>['BEGIN:VEVENT','UID:'+l.date+'-'+l.start.replace(':','')+'-'+i+'@mitso-2321.local','DTSTAMP:'+now,'DTSTART:'+toUTC(l.date,l.start),'DTEND:'+toUTC(l.date,l.end),'SUMMARY:'+icsSafe(l.subject),'LOCATION:'+icsSafe(l.room),'DESCRIPTION:'+icsSafe([l.type,l.teacher,l.subgroup?'Подгруппа '+l.subgroup:''].filter(Boolean).join(' · ')),'END:VEVENT']),'END:VCALENDAR',''].join('\r\n');
}
