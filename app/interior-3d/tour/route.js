import {readFile} from 'node:fs/promises';
import path from 'node:path';
export const dynamic='force-static';
export async function GET(){
  // The seven-room scene uses its own outlooks. Keep the offline demo intact.
  const html=await readFile(path.join(process.cwd(),'design-mockups','interior-3d.html'),'utf8');
  const tour=html.replace(/(?:dayImg|nightImg)\.src='data:image\/webp;base64,[^']+';?/g,'')
    .replace(/atlas\.src='data:image\/webp;base64,[^']+'/, "atlas.src='/rooms/tour-atlas.webp'");
  return new Response(tour,{headers:{'Content-Type':'text/html; charset=utf-8','X-Robots-Tag':'noindex'}});
}
