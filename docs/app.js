'use strict';
const $=q=>document.querySelector(q);
const view=$('#view'),fmt=n=>n.toLocaleString('en-US');
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const date=t=>new Date(t).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
let data,tab,period,mode,limit,request=0;
const tabs=['Growth','Companies','Positions','Gender estimates','Table'];
const buttons=(labels,active)=>labels.map((l,i)=>'<button aria-pressed="'+(i===active)+'">'+l+'</button>').join('');
function bind(container,action){
  const list=$(container).querySelectorAll('button');
  list.forEach((b,i)=>b.onclick=()=>{
    list.forEach(el=>el.setAttribute('aria-pressed',el===b));
    action(i);
  });
}
function run(csv,sample){
  data=parse(csv);
  tab=period=0;mode=1;limit=[20,20,20,20];
  $('#source').textContent=(sample?'Synthetic sample':'Imported CSV')+'  ·  '+fmt(data.records.length)+(data.records.length===1?' connection':' connections')+(data.missing?'  ·  '+fmt(data.missing)+' without a valid date':'');
  $('#reset').hidden=sample;
  $('#error').textContent='';
  $('.tabs').innerHTML=buttons(tabs,tab);
  bind('.tabs',i=>{tab=i;render()});
  render();
}
$('#help').onclick=()=>$('dialog').showModal();
$('#close').onclick=()=>$('dialog').close();
$('#reset').onclick=()=>{request++;run(sampleCSV,true)};
$('#open').onclick=()=>$('#file').click();
$('#file').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  const id=++request;
  try{
    const raw=await file.arrayBuffer();
    if(id!==request)return;
    const utf16=new Uint8Array(raw)[0]===255;
    run(new TextDecoder(utf16?'utf-16le':'utf-8').decode(raw),false);
  }catch(err){$('#error').textContent='Could not open this file. '+err.message+' Previous results retained.'}
};
const pct=(n,total)=>(100*n/total).toFixed(1)+'%';
const empty='<p class="note">No data for this view. Check the columns in your file.</p>';
function render(){
  if(tab===0)growth();
  else if(tab<3)ranks();
  else if(tab===3)gender();
  else table();
}
function growth(){
  const {line,annual}=data;
  if(!line.length){view.innerHTML=empty;return}
  view.innerHTML=`<div class="grid">
  <section><h2>Network growth</h2><p>Cumulative connections · ${date(line[0][0])} – ${date(line.at(-1)[0])}</p>
  <div id="plot" tabindex="0" role="slider" aria-label="Cumulative connections by date" aria-valuemin="1" aria-valuemax="${line.length}"></div>
  <div id="read"></div></section>
  <section><div class="row heading"><h2>New connections</h2><div class="switch">${buttons(['Year','Month','Weekday'],period)}</div></div>
  <div id="bars"></div></section></div>
  <p class="note">Only connections still in the file are counted. The first and last years may be incomplete.</p>`;
  bind('.switch',i=>{period=i;bars()});
  draw();bars();
}
function draw(){
  const el=$('#plot'),line=data.line;
  const W=el.clientWidth,H=300,L=48,R=W-20,T=18,B=260;
  const start=line[0][0],end=line.at(-1)[0],max=line.at(-1)[1];
  const step=Math.max(1,10**Math.floor(Math.log10(max/4)));
  const unit=Math.ceil(max/4/step)*step;
  const X=t=>start===end?(L+R)/2:L+(R-L)*(t-start)/(end-start),Y=n=>B-(B-T)*n/(unit*4);
  const pts=line.map(([t,n])=>[X(t),Y(n)]);
  const path='M'+pts.map(([x,y])=>x.toFixed(2)+' '+y.toFixed(2)).join(' L');
  let svg='<svg aria-hidden="true" width="100%" height="'+H+'">';
  for(let i=0;i<=4;i++){
    const y=Y(i*unit);
    svg+='<path stroke="#dfe6ea" d="M'+L+' '+y+'H'+R+'"/><text x="'+(L-8)+'" y="'+(y+4)+'" text-anchor="end">'+fmt(i*unit)+'</text>';
  }
  let last=-100;
  for(const [year] of data.annual){
    const x=X(Math.max(start,Date.UTC(+year,0,1)));
    if(x-last<48)continue;
    last=x;svg+='<text x="'+x+'" y="285" text-anchor="middle">'+year+'</text>';
  }
  el.innerHTML=svg+`<path d="${path} V${B} H${pts[0][0]} Z" fill="#e5f1f5"/><path d="${path}" stroke="#155d73" stroke-width="3" fill="none"/>
    <line stroke="#ad491c" stroke-dasharray="4 4" id="guide" y2="${B}"/><circle id="point" r="6" fill="#ad491c" stroke="white" stroke-width="2"/></svg>`;
  let index;
  function show(i){
    index=Math.max(0,Math.min(i,line.length-1));
    const [x,y]=pts[index],[t,n]=line[index];
    $('#point').setAttribute('cx',x);$('#point').setAttribute('cy',y);
    for(const a of ['x1','x2'])$('#guide').setAttribute(a,x);
    $('#guide').setAttribute('y1',y);
    $('#read').innerHTML='<b>'+fmt(n)+'</b> '+(n===1?'connection':'connections')+' by '+date(t);
    el.setAttribute('aria-valuenow',index+1);el.setAttribute('aria-valuetext',$('#read').textContent);
  }
  show(line.length-1);
  el.onpointermove=el.onpointerdown=e=>{
    const x=e.clientX-el.getBoundingClientRect().left;
    let i=pts.findIndex(p=>p[0]>=x);
    if(i<0)i=pts.length-1;
    if(i>0&&x-pts[i-1][0]<pts[i][0]-x)i--;
    show(i);
  };
  el.onpointerleave=e=>{if(e.pointerType==='mouse')show(line.length-1)};
  el.onkeydown=e=>{
    const next={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:line.length-1}[e.key];
    if(next!==undefined){e.preventDefault();show(next)}
  };
}
window.addEventListener('resize',()=>{if($('#plot'))draw()});
function barList(rows,accent=false){
  const max=Math.max(...rows.map(r=>r[1]));
  return rows.map(([l,n])=>`<div class="bar"><span>${esc(l)}</span><div><i class="${accent&&n===max?'peak':''}" style="width:${100*n/max}%"></i></div><b>${fmt(n)}</b></div>`).join('')||empty;
}
function bars(){
  const rows=[data.annual,months.map((x,i)=>[x,data.month[i]]),days.map((x,i)=>[x,data.day[i]])][period];
  $('#bars').innerHTML='<p>'+(period?'Across all years':'By calendar year')+' · peak in orange</p><div class="series">'+barList(rows,true)+'</div>';
}
function ranks(){
  const k=tab===1?0:mode;
  view.innerHTML=`<section class="ranking"><div class="row heading"><h2>${k?'Most common positions':'Companies with the most connections'}</h2>
  ${k?'<div class="switch">'+buttons(['Titles','Word pairs','Words'],k-1)+'</div>':''}</div>
  <div class="row controls"><p>${['Connections per company. Blank companies are excluded.','Connections per exact job title. Blank titles are excluded.','Occurrences of consecutive word pairs (bigrams). Pairs containing common English stop words are excluded.','Word occurrences in job titles, excluding common English stop words.'][k]}</p>
  <label>Top <output>${limit[k]}</output> <input aria-label="Number of results" type="range" min="5" max="45" value="${limit[k]}"></label></div>
  <div id="rank"></div></section>`;
  if(k)bind('.switch',i=>{mode=i+1;ranks();$('.switch [aria-pressed=true]').focus({preventScroll:true})});
  const update=()=>{
    limit[k]=+$('input[type=range]').value;
    $('output').value=limit[k];
    $('#rank').innerHTML=barList(data.rank[k].slice(0,limit[k]));
  };
  $('input[type=range]').oninput=update;update();
}
function gender(){
  function stack(values,n,label){
    return `<div class="stack"><b>${label}</b><div>`+values.map((v,i)=>'<i class="c'+i+'" style="width:'+100*v/n+'%"></i>').join('')+'</div></div><p class="shares">'+values.map((v,i)=>'<span><i class="c'+i+'"></i>'+groups[i]+' '+pct(v,n)+' ('+fmt(v)+')</span>').join('')+'</p>';
  }
  view.innerHTML=`<section class="ranking"><h2>Estimates from first names</h2>
    <p>GenderInfer uses US and UK name data. A name cannot establish someone’s gender. These binary estimates may be wrong, especially across cultures. Unmatched, missing and unclassified names count as unknown.</p>
    ${stack(data.gender,data.records.length,'Overall')}
    <h3>New connections by year</h3>${data.annual.filter(r=>r[1]).map(([y,n,v])=>stack(v,n,y)).join('')||empty}</section>`;
}
function table(){
  let page=0,sort=-1,dir=1,filtered;
  view.innerHTML=`<section><div class="row controls"><h2>Connections</h2><input type="search" placeholder="Search all columns" aria-label="Search all columns"><button id="clear">Clear filters</button>
    <label>Rows <select>${[10,25,50,100].map(n=>'<option '+(n===25?'selected':'')+'>'+n+'</option>').join('')}</select></label>
    <div class="row tools"><button data-kind="copy">Copy</button><button data-kind="csv">CSV</button><button data-kind="xlsx">Excel</button></div></div>
    <p>Filters apply to this table and its exports. Exports include all matching rows and may contain private data.</p>
    <div class="scroll"><table><thead><tr>${data.labels.map(l=>'<th><button>'+l+' ↕</button><input type="search" aria-label="Filter '+l+'" placeholder="Filter"></th>').join('')}</tr></thead><tbody></tbody></table></div>
    <div class="row controls"><span id="results" role="status"></span><button id="prev">Previous</button><button id="next">Next</button><span id="feedback" role="status"></span></div></section>`;
  const inputs=[...view.querySelectorAll('input')],headers=[...view.querySelectorAll('th button')];
  function display(){
    const size=+$('select').value,start=page*size;
    $('tbody').innerHTML=filtered.slice(start,start+size).map(r=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('');
    $('#results').textContent=filtered.length?(start+1)+'–'+Math.min(start+size,filtered.length)+' of '+fmt(filtered.length):'No matches';
    $('#prev').disabled=!page;$('#next').disabled=start+size>=filtered.length;
    $('.scroll').scrollTop=0;
    for(const b of view.querySelectorAll('[data-kind]'))b.disabled=!filtered.length;
  }
  function filter(){
    page=0;$('#feedback').textContent='';
    const [q,...terms]=inputs.map(i=>i.value.toLowerCase().trim());
    filtered=data.records.filter(r=>(!q||r.join(' ').toLowerCase().includes(q))&&terms.every((s,i)=>!s||String(r[i]).toLowerCase().includes(s)));
    const cmp=new Intl.Collator('en',{numeric:true});
    const order={Day:days,Month:months}[data.labels[sort]];
    if(sort>=0)filtered.sort((a,b)=>dir*(order?order.indexOf(a[sort])-order.indexOf(b[sort]):cmp.compare(a[sort],b[sort])));
    display();
  }
  headers.forEach((b,i)=>b.onclick=()=>{
    dir=sort===i?-dir:1;sort=i;
    headers.forEach((h,j)=>h.textContent=data.labels[j]+(j!==i?' ↕':dir===1?' ↑':' ↓'));filter();
  });
  inputs.forEach(i=>i.oninput=filter);
  $('#clear').onclick=()=>{inputs.forEach(i=>i.value='');filter()};
  $('#prev').onclick=()=>{page--;display()};$('#next').onclick=()=>{page++;display()};
  $('select').onchange=filter;
  for(const b of view.querySelectorAll('[data-kind]'))b.onclick=async()=>{
    const kind=b.dataset.kind,status=$('#feedback');
    let matrix=[data.labels,...filtered];
    if(kind!=='xlsx')matrix=matrix.map(r=>r.map(v=>{
      const s=kind==='copy'?String(v).replace(/[\r\n\t]/g,' '):String(v);
      return /^\s*[=+@-]/.test(s)?"'"+s:s;
    }));
    try{await exportRows(matrix,kind,'Connections');status.textContent=kind==='copy'?'Copied.':'Export ready.'}
    catch{status.textContent='Export failed. Try another format.'}
  };
  filter();
}
run(sampleCSV,true);
