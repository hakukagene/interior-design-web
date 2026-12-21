// Minimal uncompressed ZIP for a single worksheet. Inline strings keep user input literal.
const bytes=s=>new TextEncoder().encode(s);
const int=(n,size=4)=>Array.from({length:size},(_,i)=>(n>>>(i*8))&255);
const short=n=>int(n,2);
function archive(files){
 const parts=[],directory=[];
 let offset=0;
 for(const [path,xml] of Object.entries(files)){
  const name=bytes(path),body=bytes(xml);
  let crc=-1;
  for(const b of body){
   crc^=b;
   for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  const meta=[...short(20),...int(0),...short(0),...short(33),...int(~crc),...int(body.length),...int(body.length),...short(name.length),...short(0)];
  const header=new Uint8Array([...int(0x04034b50),...meta,...name]);
  parts.push(header,body);
  directory.push(...int(0x02014b50),...short(20),...meta,...int(0),...short(0),...int(0),...int(offset),...name);
  offset+=header.length+body.length;
 }
 const count=short(parts.length/2);
 return new Blob([...parts,new Uint8Array([...directory,...int(0x06054b50),...int(0),...count,...count,...int(directory.length),...int(offset),...short(0)])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
export function workbook(rows,sheetName="Төсөв"){
 const escape=v=>String(v??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const data=rows.map(row=>'<row>'+row.map(v=>typeof v==='number'?'<c><v>'+v+'</v></c>':'<c t="inlineStr"><is><t>'+escape(v)+'</t></is></c>').join('')+'</row>').join('');
 const ns='http://schemas.openxmlformats.org/',rel=ns+'officeDocument/2006/relationships',sheet=ns+'spreadsheetml/2006/main';
 const links=(type,path)=>'<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+path+'"/></Relationships>';
 return archive({
  '[Content_Types].xml':'<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
  '_rels/.rels':links('officeDocument','xl/workbook.xml'),
  'xl/workbook.xml':'<workbook xmlns="'+sheet+'" xmlns:r="'+rel+'"><sheets><sheet name="'+escape(sheetName).replaceAll('"','&quot;')+'" sheetId="1" r:id="rId1"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels':links('worksheet','worksheets/sheet1.xml'),
  'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+sheet+'"><cols><col min="1" max="7" width="24" customWidth="1"/></cols><sheetData>'+data+'</sheetData></worksheet>'
 });
}
