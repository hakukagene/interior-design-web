import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const ids=['home','design','construction','furniture','materials','equipment','additional'];
const names=ids.flatMap(id=>[id+'.webp',id+'-thumb.webp']);
let sharp;
try { sharp=require('sharp'); } catch { try { sharp=createRequire(require.resolve('next/package.json'))('sharp'); } catch {} }
let failed=0;
for(const name of names){
 try{
  const b=await readFile(new URL('../public/images/showcase/'+name,import.meta.url));
  if(b.length<30||b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WEBP'||b.readUInt32LE(4)+8!==b.length)throw Error('Invalid WebP container');
  if(sharp){const {info}=await sharp(b).raw().toBuffer({resolveWithObject:true});console.log('OK',name,info.width+'x'+info.height,b.length+' bytes')}
  else console.log('OK',name,b.length+' bytes (container only)');
 }catch(e){failed++;console.error('FAIL',name,e.message)}
}
if(!sharp)console.warn('Sharp unavailable: checked WebP headers and file lengths, not pixel decoding.');
if(failed){process.exitCode=1;console.error(failed+' image(s) failed. Restore missing or modified files from Git before running Next.js.')}
else console.log('All '+names.length+' showcase files passed.');
