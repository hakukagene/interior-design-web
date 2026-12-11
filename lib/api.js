export async function api(path,options={}){
 const {method='GET',body,signal}=options;
 const response=await fetch('/api'+path,{method,credentials:'same-origin',cache:'no-store',signal,headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 let data;try{data=await response.json()}catch{data=null}
 if(!response.ok){const error=new Error(data?.message||'Сервертэй холбогдож чадсангүй ('+response.status+')');error.status=response.status;throw error}
 return data;
}
export const categories=['Дизайн ба зураг төсөл','Барилга ба засвар','Тавилга үйлдвэрлэл','Материал ба худалдаа','Тоног төхөөрөмж ба түрээс','Нэмэлт үйлчилгээ'];
export const icons=['▱','⌂','▤','▧','⚙','⇄'];
export const kinds=['Үйлчилгээ','Бүтээгдэхүүн','Түрээс'];
export const types={direct:'Шууд захиалга',rfq:'Үнийн санал (RFQ)',tender:'Тендер'};
export const statuses={open:'Нээлттэй',closed:'Хаагдсан',selected:'Гүйцэтгэгч сонгосон',cancelled:'Цуцлагдсан',declined:'Гүйцэтгэгч татгалзсан'};
// A provider's own work: requests sent to them, requests they quoted, and work they won.
export const isOwnWork=(o,user)=>o.target_id===user.id||o.selected_id===user.id||Boolean(o.quoted);
export const roles={customer:'Захиалагч',org:'Байгууллага',free:'Freelancer',admin:'Админ'};
export const money=v=>Number(v||0).toLocaleString('en-US')+'₮';
export const formData=e=>Object.fromEntries(new FormData(e.currentTarget));
