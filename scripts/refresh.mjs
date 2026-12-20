import {readFile,writeFile,rename} from 'node:fs/promises';
import {source} from './source.mjs';
let next;
try {
  const snapshot=await source();
  next={...snapshot,sourceStatus:'ready'};
} catch(error) {
  console.warn('MITSO snapshot unavailable:',error.message);
  // Leave the prior verified snapshot in place. Never replace it with an empty timetable.
  JSON.parse(await readFile('site/schedule.json','utf8'));
  process.exitCode=2;
}
if(next){
  await writeFile('site/schedule.json.tmp',JSON.stringify(next)+'\n');
  await rename('site/schedule.json.tmp','site/schedule.json');
  console.log('Official coverage:',next.dates.length,'days; records:',next.lessons.length);
}
