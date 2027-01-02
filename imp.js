// Nhập ảnh, Excel, .txt định lượng và .json
const norm=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase().trim();
const dist=(a,b)=>{let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]!=b[j-1]));p=c}return p[b.length]};
const tagsOf=s=>['Trẻ em','Kiêng Iod','Nhi','Phụ sản'].filter(t=>new RegExp('(^|[^a-z])'+norm(t)+'(?![a-z])').test(norm(s))).join(' · ');
const item=(meal,col,name,tag='',meat='',note='')=>({id:Math.random().toString(36).slice(2),meal,col,name,tag,meat,veg:'',note});

// sửa chính tả món đọc từ ảnh theo danh sách món chuẩn
function fixName(x,d){
  const q=norm(x.name),n=q.length,good=o=>o.ok||VOCAB.includes(o.name);
  const pick=(set,lim,gap)=>{let best,d1=99,d2=99;for(const w of set){const k=norm(w),v=dist(q,k);if(v<d1){if(best&&norm(best)!=k)d2=d1;d1=v;best=w}else if(v<d2&&k!=norm(best))d2=v}return d1<=lim&&d2-d1>=gap?best:null};
  const local=(db.days[d]||[]).filter(o=>o.meal==x.meal&&o.col==x.col&&good(o)).map(o=>o.name);
  return pick(local,n*.45,1)||pick(VOCAB,n*.18,0)||pick(VOCAB,n*.34,2)||x.name;
}
// thay thực đơn, giữ lại định lượng đã có của món cùng tên
function apply(days){
  for(const [d,list] of Object.entries(days)){
    const old=db.days[d]||[],groups=new Set(list.map(x=>x.col>0)),mine=x=>x.meal!='Món ngon'&&x.meal!='Khác'&&groups.has(x.col>0),key=x=>x.meal+'|'+x.col+'|'+norm(x.name),map=new Map(old.filter(mine).map(x=>[key(x),x])),used=new Set();
    for(const x of list){const o=map.get(key(x));if(o){used.add(o);x.meat=x.meat||o.meat;x.veg=o.veg;x.done=o.done;x.note=x.note||o.note}}
    const left=old.filter(x=>mine(x)&&(x.meat||x.veg)&&!used.has(x)).map(x=>({...x,note:'Không thấy trong file mới, kiểm tra lại'}));
    db.days[d]=old.filter(x=>!mine(x)).concat(list,left);
  }
  const first=Object.keys(days)[0];if(!first)throw new Error('Không tìm thấy thực đơn có ngày trong file.');day.value=first;
}
function mkDate(d,m){const r=new Date((day.value||'2027-01-01')+'T12:00'),mm=m?+m:r.getMonth()+1;let y=r.getFullYear();if(mm==12&&r.getMonth()==0)y--;if(mm==1&&r.getMonth()==11)y++;return y+'-'+String(mm).padStart(2,'0')+'-'+String(d).padStart(2,'0')}
function readTxt(text){
  const lines=text.normalize('NFC').split('\n').map(l=>l.trim()).filter(Boolean),head=norm(lines[0]||'');
  const h=head.match(/ngay\s*(\d{1,2})(?:\/(\d{1,2}))?(?:.*?\bs(?:ang)?\s*(?:ngay\s*)?(\d{1,2})(?:\/(\d{1,2}))?)?/);
  const d1=h?mkDate(h[1],h[2]):day.value,next=new Date(d1+'T12:00Z');next.setUTCDate(next.getUTCDate()+1);
  const d2=h&&h[3]?mkDate(h[3],h[4]||h[2]):next.toISOString().slice(0,10),field=/dinh luong rau/.test(head)?'veg':'meat';
  let date=d1,meal='Sáng',col=0,tag='',count=0;const touched=new Set(),seen=new Set();let last;
  for(let line of lines.slice(h?1:0)){
    let k=norm(line).replace(/[:\s]+$/,''),m=k.match(/^(sang|trua|chieu|toi)\s*(nhan vien|benh nhan|nv|bn)\s*(?:(\d{1,2})\/(\d{1,2}))?$/);
    if(m){meal={sang:'Sáng',trua:'Trưa',chieu:'Tối',toi:'Tối'}[m[1]];col=m[2][0]=='n'?0:1;tag='';date=m[3]?mkDate(m[3],m[4]):meal=='Sáng'&&seen.has(col)?d2:d1;if(meal=='Sáng')seen.add(col);continue}
    m=k.match(/^phu\s*(nhi|san)(?![a-z])/);
    if(m){meal='Bữa phụ 15h';col=2;tag=m[1]=='nhi'?'Nhi':'Phụ sản';date=d1;line=line.split(/\s+/).slice(2).join(' ')}
    else if(/^mon ngon/.test(k)){meal='Món ngon';col=0;tag='';date=d1;line=line.normalize('NFC').replace(/^món ngon\s*[:\-]?\s*/i,'')}
    else if(/^(thit du tru|sup nt)|ve truoc|dat truoc/.test(k)){meal='Khác';col=0;tag='';date=d1}
    if(!/\d/.test(line))continue;
    k=norm(line);
    const cm=line.match(/^([^:\d]{2,40}):\s*(.*)$/),name=cm?cm[1].trim():(line.match(/^(.*?)(?=\s+(?:(?:sbb|nm|sv|nv|vg|cg|gs|bc|bm|dsb|sn|nt|ug|n|3c|nạm bò|bò nạm|nạm|bò mông|xương gà|cua đồng|giò tai|gà già đẻ|gà già|gà ta|rẻ sườn bò|dẻ sườn bò|3 chỉ|kiêng iod|trẻ em)\s*)*\d)/i)||[,line])[1];
    const list=db.days[date]=db.days[date]||[],iod=/kieng iod/.test(k),kid=/tre em/.test(k),words=k.split(/\s+/),nw=norm(name).split(/\s+/);
    let best,score=0,skip=0;
    for(const x of list){
      if(x.meal!=meal||(col==0)!=(x.col==0))continue;
      const t=x.tag||'';if(iod?!/Iod/.test(t):kid?!/Trẻ/.test(t):tag?!t.includes(tag):/Iod|Trẻ/.test(t))continue;
      if(cm&&alike(x.name,name,meal)){best=x;score=999;continue}
      const w=norm(x.name).split(/\s+/),full=w.every((v,i)=>words[i]==v),s=full?100+w.length:w[0]==nw[0]?w.filter(v=>nw.includes(v)).length/w.length:0;
      if(s>score&&s>=.6){score=s;best=x;let i=0;while(i<words.length&&w.includes(words[i]))i++;skip=full?w.length:i}
    }
    let qty=(cm?cm[2]:skip?line.split(/\s+/).slice(skip).join(' '):line.slice(name.length)||line).replace(/(\d)\s*kg/gi,'$1 kg').replace(/trẻ em|kiêng iod/gi,'').trim();
    if(!best){
      // dòng bắt đầu bằng tên món quen thuộc thì phần sau là nguyên liệu
      const dish=VOCAB.filter(v=>{const w=norm(v).split(/\s+/);return w.every((t,i)=>words[i]==t)&&w.length>1&&/^(pho|bun|my|chao|xoi)$/.test(w[0])}).sort((a,b)=>b.length-a.length)[0];
      let m2=meal,nm=name.replace(/^./,c=>c.toUpperCase()),to=list;
      if(dish&&!cm){nm=dish;qty=line.split(/\s+/).slice(dish.split(/\s+/).length).join(' ').replace(/(\d)\s*kg/gi,'$1 kg')}
      if(meal=='Sáng'){
        if(/chao/.test(k)){best=list.find(x=>x.meal=='Sáng'&&/^cháo/i.test(x.name));nm='Cháo thịt băm'}
        else if(/^xuong/.test(k)&&last&&last.meal=='Sáng'){best=last;qty=line}
        // dòng nguyên liệu không phải món sáng: xếp vào Đặt về trước
        else if(!/^(pho|bun|my|mi|xoi|banh)(?![a-z])/.test(k)){m2='Khác';to=db.days[d1]=db.days[d1]||[]}
      }
      if(!best){best=item(m2,m2=='Khác'?0:kid||iod?2:col,nm,tag||(kid?'Trẻ em':iod?'Kiêng Iod':''));if(m2=='Món ngon'||m2=='Khác')best.ok=1;to.push(best)}
    }
    last=best;
    best[field]=touched.has(best)?best[field]+' · '+qty:qty;touched.add(best);count++;
  }
  if(!count)throw new Error('Không thấy dòng định lượng nào.');
  day.value=d1;return count;
}
// file "Đơn hàng": đọc từng khối Tên hàng / ĐVT / Số lượng
function readOrder(wb,file){
  const out={};let count=0;
  for(const sn of wb.SheetNames){
    if(/bao gia/.test(norm(sn)))continue;
    const rows=XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,defval:''});
    const dm=(sn+' '+file).match(/(\d{1,2})[.\-_\/](\d{1,2})[.\-_\/](20\d\d)/),d=dm?`${dm[3]}-${dm[2].padStart(2,'0')}-${dm[1].padStart(2,'0')}`:day.value;
    rows.forEach((row,r)=>row.forEach((cell,j)=>{
      if(!/^ten (mat )?(hang|nguyen lieu|thuc pham)/.test(norm(cell)))return;
      const col=re=>row.findIndex((v,k)=>k>j&&re.test(norm(v))),q=col(/^(so luong|sl)/),u=col(/^(dvt|don vi)/);
      if(q<0)return;
      let block='';for(let y=r-1;y>=Math.max(0,r-4)&&!block;y--)block=String(rows[y].slice(Math.max(0,j-3),j+5).find(v=>/^(an|don)\s/.test(norm(v)))||'').trim();
      for(let y=r+1;y<rows.length;y++){
        const name=String(rows[y][j]).trim(),qty=+rows[y][q];
        if(/^ten (mat )?(hang|nguyen)/.test(norm(name)))break;
        if(!name||!(qty>0))continue;
        const n=name.normalize('NFC').toLowerCase();
        const kind=/(^|\s)(thịt|sấn|nạc|chân giò|gà|bò|bê|sườn|cá|tôm|mực|cua|ngao|trứng|giò|chả|xương|lợn|ngan|vịt|ức|má đùi|ba chỉ|lạp xưởng|nạm)(\s|$)/.test(n)?'m':/(^|\s)(rau|cải|cà|bí|su|giá|đỗ|đậu|khoai|củ|hành|tỏi|gừng|ớt|chanh|mùi|dưa|chuối|long|ổi|lê|táo|ngô|nấm|măng|mướp|tía|răm|lá|sả|riềng|giềng|dứa|cam|dừa|nghệ|cần|sen)(\s|$)/.test(n)?'v':'o';
        (out[d]=out[d]||[]).push({id:'o'+(++count)+Date.now(),block:block||sn,name,qty,unit:u<0?'':String(rows[y][u]),k:kind});
      }
    }));
  }
  if(!count)return 0;
  db.orders=Object.assign(db.orders||{},out);day.value=Object.keys(out)[0];return count;
}
function readXlsx(wb){
  const days={};
  const toDate=v=>{if(typeof v=='number')return v>45000&&v<60000?new Date((v-25569)*864e5).toISOString().slice(0,10):null;const m=String(v).match(/(\d{1,2})\/(\d{1,2})\/(20\d\d)/);return m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:null};
  const add=(d,x)=>(days[d]=days[d]||[]).push(x);
  for(const sn of wb.SheetNames){
    const rows=XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,defval:''}),hr=rows.findIndex(r=>r.filter(toDate).length>=3);
    if(hr>=0){ // bảng thực đơn tuần của bệnh viện
      const cols=rows[hr].map((v,i)=>[toDate(v),i]).filter(a=>a[0]),lc=cols[0][1]-1;
      const patient=/nguoi benh|mon chinh/.test(norm(rows.flat().join(' ')));
      let meal='Sáng';
      for(const r of rows.slice(hr+1)){
        const m=norm(r.slice(0,cols[0][1]+1).join(' ')).match(/menu\s*(sang|trua|toi|bua phu)/);
        if(m)meal={sang:'Sáng',trua:'Trưa',toi:'Tối','bua phu':'Bữa phụ 15h'}[m[1]];
        const lab=lc>=0?String(r[lc]):'',rt=/luu y|menu (sang|trua|toi)|menu bua/.test(norm(lab))?'':tagsOf(lab);
        for(const [d,i] of cols){
          const text=String(r[i]).trim();if(!text||text.length>160)continue;
          const found=[];
          for(let l of text.split('\n').map(s=>s.trim()).filter(Boolean)){
            const s=l.match(/^(kiêng iod|trẻ em)\s*[:;]\s*(.*)$/i),last=found[found.length-1];
            if(s&&!rt)found.push([s[2],/^k/i.test(s[1])?'Kiêng Iod':'Trẻ em']);
            else if(last&&/^\p{Ll}/u.test(l))last[0]+=' '+l;
            else found.push([l,rt]);
          }
          for(const [n,t] of found)if(n)add(d,item(meal,patient?(t?2:1):0,n,t));
        }
      }
    }else{ // bảng 3 cột: Nhân viên, Bệnh nhân, Phần riêng
      let d=null,meal='Sáng';
      for(const r of rows){
        const a=String(r[0]);
        if(/thực đơn/i.test(a)&&toDate(a)){d=toDate(a);meal='Sáng';continue}
        if(!d||a=='Nhân viên')continue;
        if(!r[1]&&!r[2]&&/^(Sáng|Trưa|Bữa phụ 15h|Tối|Món ngon|Khác.*)$/.test(a)){meal=a.startsWith('Khác')?'Khác':a;continue}
        for(let i=0;i<3;i++){
          if(!r[i])continue;
          const [n,...q]=String(r[i]).split('\n'),parts=q.join(' · ').split(' · ').filter(p=>p&&!tagsOf(p.split(':')[0])||/\d/.test(p));
          const ok=p=>/\d/.test(p)&&!/file|đã có/.test(p);
          add(d,item(meal,i,n.trim(),tagsOf(q.join(' ')),parts.filter(ok).map(p=>p.replace(/^.*?:\s*|\s*\(.*?\)/g,'')).join(' · '),parts.filter(p=>!ok(p)).join(' · ')));
        }
      }
    }
  }
  return days;
}
$('#imp').onchange=async e=>{
  const files=[...e.target.files],st=$('#st');e.target.value='';const done=[];
  for(const f of files)try{
    const n=f.name.toLowerCase();st.textContent='Đang đọc '+f.name+'…';
    if(n.endsWith('.json')){const j=JSON.parse(await f.text()),ds=Object.keys(j.days);
      if(ds.some(d=>db.days[d])&&!confirm('Ghi đè các ngày trùng?'))continue;
      Object.assign(db.days,j.days);db.orders=Object.assign(db.orders||{},j.orders);if(!ds.includes(day.value))day.value=ds.sort().pop();done.push(f.name+': '+ds.length+' ngày')}
    else if(n.endsWith('.txt'))done.push(f.name+': '+readTxt(await f.text())+' dòng định lượng');
    else if(/\.xlsx?$/.test(n)){const wb=XLSX.read(await f.arrayBuffer()),o=readOrder(wb,f.name);
      if(o)done.push(f.name+': '+o+' dòng đơn hàng, xem ở tab Thịt và Rau');else{const days=readXlsx(wb);apply(days);done.push(f.name+': '+Object.keys(days).length+' ngày')}}
    else{const r=await readMenu(f,p=>st.textContent=`Đang đọc ảnh ${f.name}: ${p}%`);
      for(const [d,list] of Object.entries(r.days))r.days[d]=list.map(x=>Object.assign(item(x.meal,x.col,'',x.tag),{name:fixName(x,d)}));
      apply(r.days);done.push(f.name+': ảnh thực đơn '+(r.patient?'bệnh nhân':'nhân viên'))}
    tidy();save('Nhập '+f.name);
  }catch(x){done.push(`Không đọc được ${f.name}: ${x.message||x}`)}
  st.textContent=done.join('. ')+'. Hãy soát lại.';
};
