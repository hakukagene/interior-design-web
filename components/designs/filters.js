import {categories} from '../../lib/api';

// Marketplace filters as plain data: read from and written to the URL, so a filtered list can be
// shared, reloaded, and is still there after going back from a listing.
export const emptyFilters={q:'',cats:[],kind:'',loc:'',role:'',min:'',max:'',sort:''};
const digits=v=>String(v??'').replace(/\D/g,'').slice(0,12);

export function readFilters(query={}){
 const cats=String(query.cat??'').split(',').filter(c=>/^\d+$/.test(c)&&categories[Number(c)]);
 return {...emptyFilters,q:query.q||'',cats:[...new Set(cats)].sort(),kind:query.kind||'',loc:query.loc||'',role:['org','free'].includes(query.role)?query.role:'',min:digits(query.min),max:digits(query.max),sort:['low','high'].includes(query.sort)?query.sort:''};
}
export function filterQuery(f){
 const p=new URLSearchParams();
 if(f.q)p.set('q',f.q);
 if(f.cats.length)p.set('cat',f.cats.join(','));
 for(const k of ['kind','loc','role','min','max','sort'])if(f[k])p.set(k,f[k]);
 return p.toString();
}
// `skip` leaves one filter out, to count what each option of that filter would give.
export function matchesFilters(item,f,skip){
 const words=f.q.toLowerCase().split(/\s+/).filter(Boolean);
 const text=[item.title,item.provider,item.description,categories[item.cat],item.loc].join(' ').toLowerCase();
 let min=f.min===''?0:Number(f.min),max=f.max===''?Infinity:Number(f.max);
 if(min>max)[min,max]=[max,min];
 return words.every(w=>text.includes(w))
  &&(skip==='cats'||!f.cats.length||f.cats.includes(String(item.cat)))
  &&(skip==='kind'||!f.kind||item.kind===f.kind)
  &&(skip==='loc'||!f.loc||item.loc===f.loc)
  &&(skip==='role'||!f.role||item.provider_role===f.role)
  &&Number(item.price)>=min&&Number(item.price)<=max;
}
export function applyFilters(items,f){
 const rows=items.filter(i=>matchesFilters(i,f));
 return f.sort?rows.sort((a,b)=>f.sort==='low'?a.price-b.price:b.price-a.price):rows;
}
