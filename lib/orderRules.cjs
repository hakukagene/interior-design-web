function quantityStep(unit=''){
  return /(?:^|[\s/])(м(?:[²³23])?|см|мм|кг|г|т|л|метр|m[²³23]?|kg|тонн|га)\.?$/i.test((unit||'').trim()) ? 0.01 : 1
}
function validQuantity(value,unit,stock){
  const n=Number(value),scale=quantityStep(unit)===1?1:100
  return Number.isFinite(n)&&n>=1/scale&&n<=Math.min(stock??1000000,1000000)&&Math.abs(n*scale-Math.round(n*scale))<1e-7
}
function today(){
  return new Date(Date.now()+8*3600000).toISOString().slice(0,10)
}
function rentalDay(value){
  return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&value>=today()&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value
}
function hourly(unit){return /^\/?\s*(цаг|hour|hr|h)$/i.test(String(unit||'').trim())}
function interval(d){
 const hours=hourly(d.unit)&&d.rental_time;
 const start=Date.parse(d.rental_day+'T'+(hours?d.rental_time:'00:00')+':00+08:00');
 return [start,start+d.quantity*(hours?3600000:86400000)]
}
module.exports={quantityStep,validQuantity,today,rentalDay,hourly,interval}
