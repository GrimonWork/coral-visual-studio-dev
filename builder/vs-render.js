/* Coral Visual Studio · canvas rendering and automatic checks. */
(function(){
  "use strict";
  const D=window.VSData,V=window.VSModel;
  const BASE=1200,TEXT="#3F2006";
  const SERIF='Georgia,"Times New Roman","DejaVu Serif",serif',SANS='Suisse,"Segoe UI",Arial,sans-serif';
  const images=new Map();
  function load(src){
    if(!src)return Promise.reject(new Error("Нет файла"));
    if(!images.has(src))images.set(src,new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>{images.delete(src);reject(new Error("Файл не загрузился: "+src));};img.src=src;}));
    return images.get(src);
  }
  function canvas(w,h=w){const c=document.createElement("canvas");c.width=Math.round(w);c.height=Math.round(h);return c;}
  /* Cover a destination rectangle. shift is the share of the available offset (0…1), as in banner cropping. */
  function cover(ctx,img,dx,dy,dw,dh,shiftX=.5,shiftY=.5,zoom=1,src){
    const s=src||{x:0,y:0,w:img.naturalWidth||img.width,h:img.naturalHeight||img.height};
    const scale=Math.max(dw/s.w,dh/s.h)*zoom,cw=dw/scale,ch=dh/scale;
    const sx=s.x+(s.w-cw)*shiftX,sy=s.y+(s.h-ch)*shiftY;
    ctx.drawImage(img,sx,sy,cw,ch,dx,dy,dw,dh);
    return {scale,sx,sy,cw,ch};
  }
  function contactShadow(ctx,cx,cy,w,strength,size){
    if(strength<=0)return;
    const h=Math.max(4,size*.028);
    ctx.save();ctx.translate(cx,cy);ctx.scale(1,h/(w/2));
    const g=ctx.createRadialGradient(0,0,0,0,0,w/2);
    g.addColorStop(0,`rgba(40,32,24,${.55*strength})`);g.addColorStop(.6,`rgba(40,32,24,${.22*strength})`);g.addColorStop(1,"rgba(40,32,24,0)");
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,w/2,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  function lum(r,g,b){const f=c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;};return .2126*f(r)+.7152*f(g)+.0722*f(b);}
  const TEXT_L=lum(0x3f,0x20,0x06);

  /* ---------- packshot template: catalog card and frame 1 ---------- */
  async function packshot(vs,size,params=vs.packshot){
    const v=V.version(vs,params.source);
    const c=canvas(size),ctx=c.getContext("2d");
    ctx.fillStyle=params.background;ctx.fillRect(0,0,size,size);
    if(!v)return {canvas:c,metrics:{error:"Версия исходника не найдена"}};
    const cut=v.cutout?.src?v.cutout:null;
    const img=await load(cut?cut.src:v.src);
    const W=img.naturalWidth,H=img.naturalHeight;
    // Visible package bounds inside the drawn file. Without a cut-out the product box of the source is used.
    const base=cut?{x:0,y:0,width:1,height:1}:(v.productBox||{x:0,y:0,width:1,height:1});
    const b=params.box||base;
    const bw=b.width*W,bh=b.height*H;
    const maxW=size*(1-2*params.side),maxH=size*params.height;
    let scale=maxH/bh,limitedBy="height";
    if(bw*scale>maxW){scale=maxW/bw;limitedBy="width";}
    const bottom=size*(1-params.baseline);
    const dx=size/2-(b.x*W+bw/2)*scale,dy=bottom-(b.y*H+bh)*scale;
    contactShadow(ctx,size/2,bottom-size*.004,bw*scale*.92,params.shadow,size);
    if(cut)ctx.drawImage(img,dx,dy,W*scale,H*scale);
    else{ctx.save();ctx.beginPath();ctx.rect(dx+b.x*W*scale,dy+b.y*H*scale,bw*scale,bh*scale);ctx.clip();ctx.drawImage(img,dx,dy,W*scale,H*scale);ctx.restore();}
    const product={x:(dx+b.x*W*scale)/size,y:(dy+b.y*H*scale)/size,width:bw*scale/size,height:bh*scale/size};
    return {canvas:c,metrics:{product,limitedBy,upscale:scale,sourcePx:Math.round(bh),cutout:!!cut,version:v.id,heightShare:product.height}};
  }

  /* ---------- text layer ---------- */
  function wrap(ctx,text,width){
    const words=String(text).split(/\s+/).filter(Boolean),lines=[];let line="";
    for(const w of words){const next=line?line+" "+w:w;if(ctx.measureText(next).width>width&&line){lines.push(line);line=w;}else line=next;}
    if(line)lines.push(line);return lines;
  }
  function layoutText(ctx,t,f,size){
    const k=size/BASE,x=f.textBox.x*size,y=f.textBox.y*size,width=f.textBox.width*size;
    const title=f.titleSize*k,body=f.bodySize*k,indent=body*.9;
    const out=[];let cursor=y,right=x;
    ctx.font=`italic 400 ${title}px ${SERIF}`;
    for(const line of wrap(ctx,t.title,width)){cursor+=title*.92;out.push({font:ctx.font,text:line,x,y:cursor,size:title});right=Math.max(right,x+ctx.measureText(line).width);cursor+=title*.2;}
    cursor+=body*.55;
    ctx.font=`400 ${body}px ${SANS}`;
    for(const bullet of t.bullets.filter(s=>s.trim())){
      const lines=wrap(ctx,bullet,width-indent);
      lines.forEach((line,i)=>{cursor+=body;if(i===0)out.push({font:ctx.font,text:"•",x,y:cursor,size:body});out.push({font:ctx.font,text:line,x:x+indent,y:cursor,size:body});right=Math.max(right,x+indent+ctx.measureText(line).width);cursor+=body*.3;});
      cursor+=body*.35;
    }
    const words=(t.title+" "+t.bullets.join(" ")).split(/\s+/).filter(Boolean).length;
    return {lines:out,box:{x,y,right,bottom:cursor,width:right-x,height:cursor-y},words,bullets:t.bullets.filter(s=>s.trim()).length,lineCount:out.filter(l=>l.text!=="•").length};
  }
  /* Contrast of each text line against the mean colour of the final background under it. The worst line is reported. */
  function sampleContrast(ctx,lines,size){
    let worst=21,sum=0,n=0;
    for(const l of lines){
      if(l.text==="•")continue;
      ctx.font=l.font;
      const w=ctx.measureText(l.text).width,top=Math.max(0,Math.round(l.y-l.size*.75)),h=Math.max(1,Math.min(size-top,Math.round(l.size*.9)));
      const left=Math.max(0,Math.round(l.x)),width=Math.max(1,Math.min(size-left,Math.round(w)));
      const data=ctx.getImageData(left,top,width,h).data;
      let r=0,g=0,b=0,k=0;
      for(let i=0;i<data.length;i+=8){r+=data[i];g+=data[i+1];b+=data[i+2];k++;}
      const L=lum(r/k,g/k,b/k),ratio=(Math.max(L,TEXT_L)+.05)/(Math.min(L,TEXT_L)+.05);
      worst=Math.min(worst,ratio);sum+=ratio;n++;
    }
    return {worst,average:n?sum/n:21};
  }
  function drawText(ctx,lines){ctx.fillStyle=TEXT;ctx.textBaseline="alphabetic";for(const l of lines){ctx.font=l.font;ctx.fillText(l.text,l.x,l.y);}}

  /* ---------- frame 3 «Факты»: layers ---------- */
  async function facts(vs,size,locale,{text=true,substrate=true,background=true}={}){
    const f=vs.frames["fr-facts"],variant=D.factVariants.find(v=>v.id===f.variant)||D.factVariants[1];
    const c=canvas(size),ctx=c.getContext("2d",{willReadFrequently:true});
    const bg=V.versions(vs,variant.asset)[0];
    const bgImg=await load(bg.src);
    const fit=cover(ctx,bgImg,0,0,size,size,f.bgShift,.5);
    const metrics={variant:variant.id,sourcePx:Math.round(Math.min(fit.cw,fit.ch)),upscale:fit.scale};
    // «Without surroundings»: only the product layer from the source photo on a neutral ground.
    if(!background&&variant.kind==="layers"){ctx.fillStyle="#EFEFEF";ctx.fillRect(0,0,size,size);metrics.backgroundOff=true;}
    if(variant.kind==="whole"){
      const pb=bg.productBox;
      metrics.product=pb?{x:(pb.x*bgImg.naturalWidth-fit.sx)*fit.scale/size,y:(pb.y*bgImg.naturalHeight-fit.sy)*fit.scale/size,width:pb.width*bgImg.naturalWidth*fit.scale/size,height:pb.height*bgImg.naturalHeight*fit.scale/size}:null;
    }else{
      const v=V.version(vs,f.pack);
      if(v){
        const cut=v.cutout?.src?v.cutout:null,img=await load(cut?cut.src:v.src);
        // One pouch from the three-pack cut-out (left third), or the product box of an uploaded file.
        const r=cut?{x:0,y:0,w:img.naturalWidth*.3205,h:img.naturalHeight}:{x:v.productBox.x*img.naturalWidth,y:v.productBox.y*img.naturalHeight,w:v.productBox.width*img.naturalWidth/3,h:v.productBox.height*img.naturalHeight};
        const h=f.pack.height*size,w=h*r.w/r.h,x=f.pack.x*size-w/2,y=f.pack.y*size-h;
        contactShadow(ctx,f.pack.x*size,f.pack.y*size-size*.003,w*1.05,.8,size);
        ctx.drawImage(img,r.x,r.y,r.w,r.h,x,y,w,h);
        metrics.product={x:x/size,y:y/size,width:w/size,height:h/size};
        metrics.packUpscale=h/r.h;metrics.packVersion=v.id;
      }
    }
    const t=f.text[locale];
    if(text&&t?.title){
      const layout=layoutText(ctx,t,f,size);
      if(substrate&&f.substrate){
        const pad=size*.03;ctx.fillStyle="rgba(255,249,242,.8)";ctx.beginPath();ctx.roundRect(layout.box.x-pad,layout.box.y-pad,layout.box.width+pad*2,layout.box.height+pad*1.4,size*.02);ctx.fill();
      }
      metrics.contrast=sampleContrast(ctx,layout.lines,size);
      drawText(ctx,layout.lines);
      const k=BASE/size;
      metrics.text={left:layout.box.x*k,top:layout.box.y*k,right:layout.box.right*k,bottom:layout.box.bottom*k,words:layout.words,bullets:layout.bullets,lines:layout.lineCount,titleSize:f.titleSize,bodySize:f.bodySize};
    }
    return {canvas:c,metrics};
  }

  /* ---------- imported frames ---------- */
  async function imported(vs,id,size){
    const f=vs.frames[id],v=V.version(vs,f.source),c=canvas(size),ctx=c.getContext("2d");
    if(!v)return {canvas:c,metrics:{error:"Версия не найдена"}};
    const img=await load(v.src),crop=f.crop||{x:.5,y:.5,zoom:1};
    const fit=cover(ctx,img,0,0,size,size,crop.x,crop.y,crop.zoom);
    const pb=v.productBox;
    const product=pb?{x:(pb.x*img.naturalWidth-fit.sx)*fit.scale/size,y:(pb.y*img.naturalHeight-fit.sy)*fit.scale/size,width:pb.width*img.naturalWidth*fit.scale/size,height:pb.height*img.naturalHeight*fit.scale/size}:null;
    return {canvas:c,metrics:{sourcePx:Math.round(Math.min(fit.cw,fit.ch)),upscale:fit.scale,product,version:v.id}};
  }

  /* ---------- frame 5: composition table from structured data ---------- */
  function composition(vs,size,locale){
    const c=canvas(size),ctx=c.getContext("2d"),k=size/BASE,comp=D.product.composition;
    ctx.fillStyle="#F8EFE6";ctx.fillRect(0,0,size,size);
    if(vs.productState.composition!=="connected"){
      ctx.strokeStyle="#d9b9a0";ctx.lineWidth=2*k;ctx.setLineDash([14*k,10*k]);ctx.strokeRect(90*k,90*k,size-180*k,size-180*k);ctx.setLineDash([]);
      ctx.fillStyle="#8a4b2b";ctx.textAlign="center";ctx.font=`600 ${54*k}px ${SANS}`;ctx.fillText("Нужен источник",size/2,size/2-10*k);
      ctx.font=`400 ${30*k}px ${SANS}`;ctx.fillText("Источник состава не подключён",size/2,size/2+46*k);ctx.textAlign="left";
      return {canvas:c,metrics:{missing:true}};
    }
    const lang=comp.head[locale]?locale:"ru";
    ctx.fillStyle=TEXT;ctx.textAlign="center";ctx.font=`italic 400 ${84*k}px ${SERIF}`;ctx.fillText(locale==="de"?"Zusammensetzung":"Состав",size/2,200*k);ctx.textAlign="left";
    const left=120*k,right=size-120*k,col=right-300*k;let y=330*k;
    ctx.fillStyle="#111";ctx.fillRect(left,y,right-left,7*k);y+=62*k;
    ctx.fillStyle=TEXT;ctx.font=`600 ${30*k}px ${SANS}`;ctx.fillText(comp.head[lang],left,y);
    const unit=wrap(ctx,comp.unit[lang],260*k);unit.forEach((u,i)=>ctx.fillText(u,col,y-(unit.length-1-i)*36*k));
    y+=30*k;ctx.fillStyle="#111";ctx.fillRect(left,y,right-left,7*k);
    ctx.font=`400 ${32*k}px ${SANS}`;
    for(const row of comp.rows){y+=92*k;ctx.fillStyle=TEXT;ctx.fillText(row[lang],left,y);ctx.fillText(row.value,col,y);y+=42*k;ctx.fillStyle="#3F200655";ctx.fillRect(left,y,right-left,2*k);}
    ctx.fillStyle=TEXT;ctx.font=`400 ${26*k}px ${SANS}`;
    comp.notes[lang].forEach((n,i)=>ctx.fillText(n,left,size-(150-i*40)*k));
    /* Where the content sits, normalised 0..1, and the type sizes at 1200 px: used by the buyer preview
       to tell whether a 3:2 window cuts the title or the notes and how large the text is on screen. */
    const nn=comp.notes[lang].length,rowsBottom=y/size;
    const content={title:{top:(200-84*.8)/BASE,bottom:(200+84*.25)/BASE},rows:{top:330/BASE,bottom:rowsBottom},
      notes:nn?{top:(BASE-150-26*.8)/BASE,bottom:(BASE-150+(nn-1)*40+26*.25)/BASE}:null,titleSize:84,bodySize:32,noteSize:nn?26:0};
    return {canvas:c,metrics:{rows:comp.rows.length,dataVersion:D.product.dataVersion,content}};
  }

  async function frame(vs,id,size,locale,options={}){
    switch(V.frameDef(id).method){
      case "template":return packshot(vs,size);
      case "import":return imported(vs,id,size);
      case "layers":return facts(vs,size,locale,options);
      case "table":return composition(vs,size,locale);
    }
  }

  /* ---------- automatic checks ---------- */
  const fmt=n=>Math.round(n).toLocaleString("ru");
  function checks(vs,id,locale,metrics){
    const list=[],add=(level,text,extra={})=>list.push({level,text,...extra});
    const def=V.frameDef(id),rules=D.placements["pdp-gallery"],master=rules.export.master.size,web=rules.export.web.size;
    if(metrics?.error)add("error",metrics.error);
    if(metrics?.upscale){
      const up=metrics.packUpscale&&metrics.packUpscale>metrics.upscale?metrics.packUpscale:metrics.upscale;
      const w=up*web/BASE,m=up*master/BASE;
      if(w>1.05)add("warn",`Малый исходник: увеличение ×${w.toFixed(1)} для веб 1200 px и ×${m.toFixed(1)} для мастера 2000 px. Проверьте 1:1.`,{id:"upscale"});
      else if(m>1.05)add("warn",`Мастер 2000 px увеличен ×${m.toFixed(1)}.`,{id:"upscale"});
    }
    if(def.method==="template"){
      const p=metrics.product;
      if(p){
        const side=vs.packshot.side,ok=p.x>=side-.002&&p.x+p.width<=1-side+.002;
        add(ok?"ok":"error",ok?`Упаковка в полях ${Math.round(side*100)}%`:"Упаковка выходит за боковые поля");
        add("ok",`Опорная линия ${Math.round(vs.packshot.baseline*100)}% снизу · высота упаковки ${Math.round(p.height*100)}%`);
        if(metrics.limitedBy==="width")add("info",`Широкая упаковка: масштаб ограничен полями, высота ${Math.round(p.height*100)}% вместо ${Math.round(vs.packshot.height*100)}%.`);
        if(!metrics.cutout)add("warn","Нет вырезки: фон исходника виден внутри границ товара. Нужна ручная проверка.");
      }
      add("manual","Этикетка, количество (3 пакета) и целостность упаковки — ручная проверка дизайнера");
    }
    if(def.method==="import"){
      if(def.text==="embedded")add("manual","Текст встроен в файл. Формулировки и инструкцию сверяет маркетолог");
      add("manual",id==="fr-inside"?"Комплектация 3 × 10 саше и пропорции по референсу — ручная проверка":"Саше остаётся целым, действие соответствует инструкции — ручная проверка");
    }
    if(def.method==="table"){
      if(metrics.missing)add("error","Нужен источник: данные состава артикула не подключены",{id:"data"});
      else{
        add("ok",`Строки, единицы и значения из ${D.product.dataVersion}: ${metrics.rows} из ${D.product.composition.rows.length}`);
        if(vs.compImport?.enabled){const diff=V.compDiff(vs);
          if(diff.length)for(const d of diff)add("error",`Расхождение с данными артикула. ${d.text}`,{id:"import-diff"});
          else add("ok",`Тестовый импорт совпадает с данными артикула: ${vs.compImport.rows.length} строк`);}
      }
    }
    if(def.method==="layers"){
      const t=metrics.text,f=vs.frames[id];
      if(!f.text[locale]?.title)add("error",`Нет текста для ${locale.toUpperCase()}`,{id:"text"});
      if(t){
        const r=rules.text,margin=r.margin*BASE;
        if(vs.rules.pdpTest){
          const pp=v=>(Math.round(v/BASE*1000)/10).toLocaleString("ru");
          if(t.left<margin-.5)add("error",`Левое поле ${pp(t.left)}% (${fmt(t.left)} px) при правиле ${pp(margin)}%: не хватает ${pp(margin-t.left)} п.п. Сдвиньте текст вправо на ${fmt(margin-t.left)} px`,{id:"margin-left",fix:margin-t.left,gap:(margin-t.left)/BASE,element:"текст"});
          else add("ok",`Левое поле ${fmt(t.left)} px (правило ${fmt(margin)} px)`);
          if(t.top<margin-.5)add("error",`Верхнее поле ${fmt(t.top)} px. Сдвиньте текст вниз на ${fmt(margin-t.top)} px`,{id:"margin-top"});
          if(t.right>BASE-margin+.5)add("error",`Текст заходит в правое поле на ${fmt(t.right-(BASE-margin))} px. Уменьшите ширину блока`,{id:"margin-right"});
          if(t.bottom>BASE-margin+.5)add("error",`Текст заходит в нижнее поле на ${fmt(t.bottom-(BASE-margin))} px. Сократите текст или кегль`,{id:"overflow"});
          add(t.bullets<=r.bullets?"ok":"error",`Пунктов ${t.bullets} из ${r.bullets} допустимых`);
          add(t.words<=r.words?"ok":"error",`Слов ${t.words} из ${r.words} допустимых`);
          add(t.titleSize>=r.title[0]&&t.titleSize<=r.title[1]?"ok":"error",`Заголовок ${t.titleSize} px (норма ${r.title[0]}–${r.title[1]})`);
          add(t.bodySize>=r.body[0]&&t.bodySize<=r.body[1]?"ok":"error",`Текст ${t.bodySize} px (норма ${r.body[0]}–${r.body[1]})`);
          add("info",`Профиль проверки: ${D.guides.find(g=>g.id==="pdp-profile").title} · ${rules.version}. Версия сохраняется с решением`,{id:"profile"});
        }else add("info","Тестовое правило PDP выключено. Поля и кегли не проверяются");
        if(metrics.contrast){const w=metrics.contrast.worst;add(w>=4.5?"ok":w>=3?"warn":"error",`Контраст на итоговом фоне ${w.toFixed(1)}:1${w<4.5?" · включите подложку или смените фон":""}`,{id:"contrast"});}
        const p=metrics.product;
        if(p){const tb={x:t.left/BASE,y:t.top/BASE,right:t.right/BASE,bottom:t.bottom/BASE};
          const overlap=Math.max(0,Math.min(tb.right,p.x+p.width)-Math.max(tb.x,p.x))*Math.max(0,Math.min(tb.bottom,p.y+p.height)-Math.max(tb.y,p.y));
          add(overlap>0?"error":"ok",overlap>0?"Текст пересекает упаковку":"Текст не пересекает упаковку",{id:"overlap"});}
      }
      add("manual","Свет, масштаб саше и достоверность действия — ручная проверка");
    }
    if(!vs.alt[locale]?.[id]?.trim())add("error",`Нет alt-текста для ${locale.toUpperCase()}`,{id:"alt"});
    return list;
  }

  /* ---------- scenes for banners: no PDP text, no substrate ---------- */
  async function scene(vs,id,size=1200){
    const {canvas:c,metrics}=await frame(vs,id,size,"ru",{text:false,substrate:false});
    return {canvas:c,product:metrics.product,upscale:metrics.upscale};
  }
  function vertical(square,product){
    const S=square.width,w=Math.round(S*.75),c=canvas(w,S),ctx=c.getContext("2d");
    const center=product?(product.x+product.width/2)*S:S/2,x=Math.max(0,Math.min(S-w,center-w/2));
    ctx.drawImage(square,x,0,w,S,0,0,w,S);
    return {canvas:c,product:product?{x:(product.x*S-x)/w,y:product.y,width:product.width*S/w,height:product.height}:null};
  }
  /* Background extension for wide A/C windows. It gets its own version and needs a visual check. */
  function wide(square,product){
    const H=800,W=2400,c=canvas(W,H),ctx=c.getContext("2d"),S=square.width,placeX=W-H;
    ctx.filter="blur(28px)";ctx.drawImage(square,0,0,S*.18,S,-40,-40,placeX+120,H+80);ctx.filter="none";
    const t=canvas(H),tc=t.getContext("2d");tc.drawImage(square,0,0,H,H);
    tc.globalCompositeOperation="destination-in";
    const g=tc.createLinearGradient(0,0,180,0);g.addColorStop(0,"rgba(0,0,0,0)");g.addColorStop(1,"#000");
    tc.fillStyle=g;tc.fillRect(0,0,H,H);
    ctx.drawImage(t,placeX,0);
    return {canvas:c,product:product?{x:(placeX+product.x*H)/W,y:product.y,width:product.width*H/W,height:product.height}:null,extended:true};
  }

  async function catalogNeighbor(n,size,settings={}){
    const c=canvas(size),ctx=c.getContext("2d"),img=await load(n.src);
    const W=img.naturalWidth,H=img.naturalHeight,b=n.box;
    const side=Math.min(Math.max(b.width*W,b.height*H)/.72/(settings.zoom||1),W,H);
    const cx=(b.x+b.width/2)*W,cy=(b.y+b.height/2)*H;
    const sx=Math.max(0,Math.min(W-side,cx-side/2)),sy=Math.max(0,Math.min(H-side,cy-side/2));
    ctx.drawImage(img,sx,sy,side,side,0,0,size,size);
    return {canvas:c};
  }

  window.VSRender={BASE,load,packshot,facts,frame,checks,scene,vertical,wide,catalogNeighbor,composition};
})();
