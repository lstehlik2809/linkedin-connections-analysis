'use strict';
const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const days='Mon Tue Wed Thu Fri Sat Sun'.split(' ');
const groups=['Female','Male','Unknown'];
const dictionary=new Map(groups.slice(0,2).flatMap((key,i)=>namesByGroup[key].map(n=>[n,i])));
function classify(name){
  const key=name.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
    .replaceAll('ø','o').replaceAll('ł','l').replaceAll('æ','ae').replaceAll('ß','ss').replaceAll('đ','d');
  return dictionary.get(key)??2;
}
function dateOf(s,us){
  const a=s.toLowerCase().replace(/,/g,'').split(/[\s./-]+/);
  if(a.length!==3)return null;
  let [d,m,y]=a;
  if(d.length===4 && /^\d+$/.test(d))[d,y]=[y,d];
  else if(/^[a-z]/.test(d)||us && /^\d+$/.test(m)&&+d<=12)[m,d]=[d,m];
  if(/^[a-z]/.test(m)){
    const full='january february march april may june july august september october november december'.split(' ');
    m=full.findIndex(x=>x===m||x.slice(0,3)===m||m==='sept'&&x==='september')+1;
  }
  if(!/^\d{4}$/.test(y)||+y<1900||+y>2100||!/^\d{1,2}$/.test(d))return null;
  const dt=new Date(Date.UTC(+y,m-1,+d));
  return dt.getUTCMonth()===m-1 && dt.getUTCDate()===+d?dt:null;
}
function parse(text){
  const lines=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n');
  const fields=['First Name','Last Name','URL','Email Address','Company','Position','Connected On'];
  const norm=s=>s.toLowerCase().replace(/[\s_."]+/g,'');
  const header=lines.findIndex(s=>norm(s).includes('connectedon')&&/[,;\t]/.test(s));
  if(header<0)throw Error('Choose an English Connections.csv with a Connected On column.');
  const sep=[',',';','\t'].sort((a,b)=>lines[header].split(b).length-lines[header].split(a).length)[0];
  const cols=lines[header].split(sep).map(norm);
  const idx=fields.map(f=>cols.indexOf(norm(f)));
  if(idx[6]<0||idx.slice(0,6).every(i=>i<0))throw Error('Unrecognized header. Check the sample file.');
  const rows=[];
  let row=[],value='',quoted=false;
  const str=lines.slice(header+1).join('\n')+'\n';
  for(let i=0;i<str.length;i++){
    const c=str[i];
    if(c==='"'&&quoted&&str[i+1]==='"'){value+='"';i++}
    else if(c==='"'&&(quoted||!value))quoted=!quoted;
    else if(!quoted&&(c===sep||c==='\n')){
      row.push(value.trim());value='';
      if(c==='\n'){
        if(row.some(Boolean)){
          if(row.length>cols.length && row.slice(cols.length).some(Boolean))throw Error('Extra columns in the CSV. Check quoted fields.');
          rows.push(idx.map(j=>row[j]??''));
        }
        row=[];
      }
    }else value+=c;
  }
  if(quoted)throw Error('The CSV contains an unclosed quote.');
  if(!rows.length)throw Error('No contacts found below the header.');
  const us=rows.some(r=>/^\d{1,2}[/.-](1[3-9]|2\d|3[01])[/.-]\d{4}$/.test(r[6]));
  const labels=[...fields,'Year','Month','Day'];
  const use=labels.map((_,i)=>i).filter(i=>i>=7||idx[i]>=0);
  const counts=Array.from({length:4},()=>new Map());
  const add=(map,key)=>map.set(key,(map.get(key)||0)+1);
  const dates=new Map(), years=new Map(),month=months.map(()=>0),day=days.map(()=>0),gender=[0,0,0];
  let missing=0;
  const records=rows.map(r=>{
    const [first,,,,company,position,date]=r;
    const g=classify(first);gender[g]++;
    if(company)add(counts[0],company);
    if(position){
      add(counts[1],position);
      const words=position.toLowerCase().match(/[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}\p{N}]+)*/gu)||[];
      words.forEach((word,i)=>{
        if(stopWords.has(word))return;
        add(counts[3],word);
        if(i&&!stopWords.has(words[i-1]))add(counts[2],words[i-1]+' '+word);
      });
    }
    const dt=dateOf(date,us);
    if(dt){
      const y=dt.getUTCFullYear(),m=dt.getUTCMonth(),d=(dt.getUTCDay()+6)%7;
      add(dates,+dt);
      if(!years.has(y))years.set(y,[0,0,0]);
      years.get(y)[g]++;month[m]++;day[d]++;
      r[6]=dt.toISOString().slice(0,10);r.push(y,months[m],days[d]);
    }else{missing++;r.push('','','')}
    return use.map(i=>r[i]);
  });
  const rank=counts.map(m=>[...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'en')));
  let total=0;
  const line=[...dates].sort((a,b)=>a[0]-b[0]).map(([t,n])=>[t,total+=n]);
  const annual=[];
  for(let y=Math.min(...years.keys());y<=Math.max(...years.keys());y++){
    const values=years.get(y)||[0,0,0];
    annual.push([String(y),values.reduce((a,b)=>a+b),values]);
  }
  return {labels:use.map(i=>labels[i]),records,gender,missing,rank,line,annual,month,day};
}
