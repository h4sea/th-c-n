// Đọc ảnh bảng thực đơn ngay trên máy: dò đường kẻ, cắt từng ô rồi nhận chữ
let WK;
async function worker(){
  if(!WK){
    WK=await Tesseract.createWorker('vie',1,{workerPath:'worker.min.js',corePath:'tesseract-core-simd-lstm.wasm.js',langPath:new URL('.',location.href).href.slice(0,-1),workerBlobURL:false});
    await WK.setParameters({tessedit_pageseg_mode:'6'});
  }
  return WK;
}
async function readMenu(file,progress){
  const bmp=await createImageBitmap(file),W=bmp.width,H=bmp.height;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(bmp,0,0);
  const p=g.getImageData(0,0,W,H).data,D=new Uint8Array(W*H);
  for(let i=0;i<W*H;i++)D[i]=(p[4*i]*3+p[4*i+1]*6+p[4*i+2])<1300?1:0;
  const frac=(x0,y0,x1,y1)=>{let n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)n+=D[y*W+x];return n/Math.max(1,(x1-x0)*(y1-y0))};
  const lines=(len,test)=>{const out=[];let s=-1;for(let i=0;i<=len;i++){if(i<len&&test(i)){if(s<0)s=i}else if(s>=0){out.push([s,i]);s=-1}}return out};
  const vs=lines(W,x=>frac(x,0,x+1,H)>.4);
  if(vs.length&&W-vs[vs.length-1][1]>60)vs.push([W-1,W]);
  // bù đường kẻ mờ: ô rộng gấp đôi trung vị thì chia ra
  const gaps=vs.slice(1).map((v,i)=>v[0]-vs[i][0]).sort((x,y)=>x-y),mid=gaps[gaps.length>>1];
  for(let i=vs.length-1;i>0;i--){const a=vs[i-1][0],n=Math.round((vs[i][0]-a)/mid);if(n>1)for(let j=n-1;j>0;j--){const x=Math.round(a+j*(vs[i][0]-a)/n);vs.splice(i,0,[x,x+1])}}
  if(vs.length<8)throw new Error('Không thấy đủ 7 cột ngày. Hãy dùng ảnh chụp màn hình rõ, thẳng.');
  const b=vs.slice(-8),cols=[];
  for(let i=0;i<7;i++)cols.push([b[i][1],b[i+1][0]]);
  const label=[vs.length>8?vs[vs.length-9][1]:0,b[0][0]];
  const cells=([a,z])=>{const h=lines(H,y=>frac(a+2,y,z-2,y+1)>.85),r=[];for(let i=1;i<h.length;i++)if(h[i][0]-h[i-1][1]>10)r.push([h[i-1][1],h[i][0]]);return r};
  const wk=await worker();
  const read=async(x0,y0,x1,y1)=>{
    x0+=2;y0+=2;x1-=2;y1-=2;
    if(frac(x0,y0,x1,y1)<.004)return'';
    const k=W<1800?3:2,c=document.createElement('canvas');c.width=(x1-x0)*k+20;c.height=(y1-y0)*k+20;
    const q=c.getContext('2d');q.imageSmoothingQuality='high';q.fillStyle='#fff';q.fillRect(0,0,c.width,c.height);
    q.drawImage(cv,x0,y0,x1-x0,y1-y0,10,10,(x1-x0)*k,(y1-y0)*k);
    // đưa nền màu về trắng để chữ trên ô xanh, cam không bị mất
    const im=q.getImageData(10,10,c.width-20,c.height-20),d=im.data,lum=[];
    for(let i=0;i<d.length;i+=4)lum.push(d[i+1]);
    const bg=[...lum].sort((m,n)=>m-n)[lum.length>>1]*.95;
    lum.forEach((v,i)=>d[4*i]=d[4*i+1]=d[4*i+2]=Math.min(255,v*255/bg));
    q.putImageData(im,10,10);
    return(await wk.recognize(c)).data.text.trim();
  };
  const first=cells(cols[0]),labels=cells(label),dates=[];
  let start=-1;
  for(let r=0;r<Math.min(5,first.length)&&start<0;r++)
    if(/\d{1,2}\/\d{1,2}\/20\d\d/.test(await read(cols[0][0],first[r][0],cols[0][1],first[r][1])))start=r;
  if(start<0)throw new Error('Không đọc được dòng ngày (dd/mm/yyyy).');
  for(const [a,z] of cols){
    const m=(await read(a,first[start][0],z,first[start][1])).match(/(\d{1,2})\/(\d{1,2})\/(20\d\d)/);
    dates.push(m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:null);
  }
  // các ngày liên tiếp: bù ngày đọc sai theo ngày đọc được
  const ok=dates.findIndex(Boolean);
  for(let i=0;i<7;i++){const d=new Date(dates[ok]+'T12:00Z');d.setUTCDate(d.getUTCDate()+i-ok);dates[i]=d.toISOString().slice(0,10)}
  const patient=labels.length>11;
  const bands=[];let meal='Sáng';
  for(let r=start+1;r<first.length;r++){
    const [y0,y1]=first[r];
    if(frac(b[1][0],y0+2,b[1][1],y1-2)>.5)continue;
    const t=await read(label[0],y0,cols[6][1],y1);
    const k=t.normalize('NFD').replace(/\p{M}|\s/gu,'').toLowerCase().match(/menu(sang|trua|toi|buaphu)/),m=k&&{sang:'Sáng',trua:'Trưa',toi:'Tối',buaphu:'Bữa phụ 15h'}[k[1]];
    if(m)meal=m;else if(!patient&&t.replace(/[^\p{L}]/gu,'').length<4)meal=meal=='Sáng'?'Trưa':'Tối';
    bands.push({y0,y1,meal});
  }
  const tagCache={},rowTag=async y=>{
    const c=labels.find(([a,z])=>y>=a&&y<z);if(!c||!patient)return'';
    if(!(c[0] in tagCache)){const t=await read(label[0],c[0],label[1],c[1]);tagCache[c[0]]=/lưu/i.test(t)?'':/i[o0]d|ki[eê]ng/i.test(t)?'Kiêng Iod':/tr[eẻéèẽ]\S?\s*em/i.test(t)?'Trẻ em':/sản/i.test(t)?'Phụ sản':/nh[iị](?!\p{L})/iu.test(t)?'Nhi':''}
    return tagCache[c[0]];
  };
  const days={},all=cols.map(cells),total=all.reduce((s,a)=>s+a.length,0);let done=0;
  for(let i=0;i<7;i++){
    const list=days[dates[i]]=[];
    for(const [y0,y1] of all[i]){
      progress(Math.round(++done/total*100));
      const y=(y0+y1)>>1;
      if(y<first[start][1]||bands.some(x=>y>=x.y0&&y<x.y1))continue;
      const passed=bands.filter(x=>x.y1<=y),m=passed.length?passed[passed.length-1].meal:'Sáng';
      const text=await read(cols[i][0],y0,cols[i][1],y1);if(!text)continue;
      const tag=(await rowTag(y))||(patient&&m=='Bữa phụ 15h'?'Nhi':''),found=[];
      for(let l of text.split('\n')){
        l=l.replace(/^[^\p{L}\d]+|[^\p{L}\d)]+$/gu,'');if(l.length<2)continue;
        const sub=l.match(/^(Ki\S{2,4}\s*\S*|Tr\S\s*em)\s*[:;.\-]?\s*(.*)$/i),last=found[found.length-1];
        if(sub&&!tag)found.push({name:sub[2],tag:/^k/i.test(sub[1])?'Kiêng Iod':'Trẻ em'});
        else if(last&&/^\p{Ll}/u.test(l))last.name=(last.name+' '+l).trim();
        else found.push({name:l,tag});
      }
      for(const f of found)if(f.name)list.push({meal:m,col:!patient?0:f.tag?2:1,name:f.name,tag:f.tag,meat:'',veg:'',note:''});
    }
  }
  return{patient,days};
}
