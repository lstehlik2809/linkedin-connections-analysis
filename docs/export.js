'use strict';
// A single-sheet workbook. Store XML without compression to keep the export offline.
function workbookBytes(matrix){
  const xml=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,"").replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const main='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const pkg='http://schemas.openxmlformats.org/package/2006';
  const types='application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const cols=matrix[0].map((s,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+(i===0?14:27)+'" customWidth="1"/>').join('');
  const col=i=>String.fromCharCode(i+65);
  const rows=matrix.map((row,j)=>'<row r="'+(j+1)+'">'+row.map((v,i)=>{
    const start='<c r="'+col(i)+(j+1)+'"';
    return typeof v==='number'?start+' t="n"><v>'+v+'</v></c>':start+' t="inlineStr"><is><t>'+xml(v)+'</t></is></c>';
  }).join('')+'</row>').join('');
  const link=(type,path)=>'<Relationships xmlns="'+pkg+'/relationships"><Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+path+'"/></Relationships>';
  const files={
    '[Content_Types].xml':'<Types xmlns="'+pkg+'/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+types+'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="'+types+'worksheet+xml"/></Types>',
    '_rels/.rels':link('officeDocument','xl/workbook.xml'),
    'xl/workbook.xml':'<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><sheets><sheet name="Connections" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':link('worksheet','worksheets/sheet1.xml'),
    'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+main+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+cols+'</cols><sheetData>'+rows+'</sheetData><autoFilter ref="A1:'+col(matrix[0].length-1)+matrix.length+'"/></worksheet>'
  };
  const enc=new TextEncoder(),data=[],directory=[];
  const u16=v=>[v&255,v>>>8&255],u32=v=>[...u16(v),...u16(v>>>16)];
  for(const [path,contents] of Object.entries(files)){
    const name=enc.encode(path), bytes=enc.encode(contents);
    let crc=-1;
    for(const b of bytes){
      crc^=b;
      for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
    }
    const meta=[...u16(20),0,0,0,0,0,0,33,0,...u32(~crc),...u32(bytes.length),...u32(bytes.length),...u16(name.length),0,0];
    directory.push(...u32(0x02014b50),20,0,...meta,...Array(10).fill(0),...u32(data.length),...name);
    data.push(...u32(0x04034b50),...meta,...name); for(const b of bytes)data.push(b);
  }
  const n=Object.keys(files).length;
  return new Uint8Array([...data,...directory,...u32(0x06054b50),0,0,0,0,...u16(n),...u16(n),...u32(directory.length),...u32(data.length),0,0]);
}
async function exportRows(matrix,kind,filename){
  if(kind==='copy'){
    const text=matrix.map(row=>row.join('\t')).join('\n');
    try{await navigator.clipboard.writeText(text)}
    catch(e){
      const input=document.createElement('textarea');
      input.value=text;document.body.append(input);input.select();
      const ok=document.execCommand('copy');input.remove();if(!ok)throw e;
    }
    return;
  }
  const csv=kind==='csv';
  const payload=csv?'\ufeff'+matrix.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'):workbookBytes(matrix);
  const blob=new Blob([payload],{type:csv?'text/csv;charset=utf-8':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename+'.'+kind;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}

