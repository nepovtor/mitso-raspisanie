const ROOT='https://apps.mitso.by/frontend/web/schedule/';
const QUERY={faculty:'E`konomicheskij',form:'Dnevnaya',course:'4 kurs'};
export function selectGroup(raw){
 if(!Array.isArray(raw))throw Error('groups-shape');
 const target=raw.filter(x=>typeof x?.name==='string'&&/^(?:2321исит|исит2321)$/iu.test(x.name.replace(/[\s\-‐‑–—]+/g,'')));
 if(target.length!==1)throw Error('group-missing');
 return target[0].name;
}
export function normalizeOfficial(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('no-published-data');
 let rows=[],dates=new Set();
 for(const week of Object.values(raw)){
  if(Array.isArray(week)&&week.length===0)continue;
  if(!week||typeof week!=='object'||Array.isArray(week))throw Error('week-shape');
  for(const [date,slots] of Object.entries(week)){
   if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||!Array.isArray(slots))throw Error('date-shape');
   dates.add(date);
   for(const s of slots){
    if(typeof s?.subject!=='string')throw Error('lesson-shape');
    let subject=s.subject.trim();
    if(subject.length<4||/\.\s*-\s*$/.test(subject))continue;
    const clocks=[...(String(s.time??'')).matchAll(/(?:^|[^\d])([01]?\d|2[0-3])[:.]([0-5]\d)(?!\d)/g)].map(t=>t[1].padStart(2,'0')+':'+t[2]);
    const start=clocks[0],end=clocks.at(-1);
    if(clocks.length<2||start>=end)throw Error('time-shape');
    const trailing=subject.match(/\s*\(([^()]*)\)\s*$/);
    const type=trailing&&/лек|лаб|практ|семин|консультац|зач[её]т|экзамен|курсов/i.test(trailing[1])?trailing[1]:'';
    if(type)subject=subject.slice(0,trailing.index).trim();
    const sg=String(s.subgroup??'').match(/^(?:подгруппа\s*)?([12])$/i);
    const room=typeof s.auditorium==='string'?s.auditorium.trim():'', teacher=typeof s.teacher==='string'?s.teacher.trim():'';
    if(!subject||[subject,type,room,teacher].some(value=>value.length>300))throw Error('oversize-field');
    rows.push({date,start,end,subject,type,room,teacher,subgroup:sg?.[1]??''});
    if(rows.length>1500)throw Error('too-many-rows');
   }
  }
 }
 if(!dates.size||dates.size>550)throw Error('empty-or-invalid-coverage');
 return {dates:[...dates].sort(),lessons:[...new Map(rows.map(x=>[JSON.stringify(x),x])).values()].sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))};
}
export async function source(fetcher=fetch){
 const get=async (path,extra={})=>{
  const u=new URL(path,ROOT);u.search=new URLSearchParams({...QUERY,...extra}).toString().replace(/\+/g,'%20');
  const response=await fetcher(u,{headers:{accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(6000)});
  if(!response.ok)throw Error('upstream-'+response.status);
  if(!/json/i.test(response.headers.get('content-type')||''))throw Error('not-json');
  const body=await response.text();
  if(body.length>1000000)throw Error('response-too-large');
  return JSON.parse(body);
 };
 const group=selectGroup(await get('groups'));
 const data=normalizeOfficial(await get('group-schedules',{group}));
 return {group,checkedAt:new Date().toISOString(),...data};
}
