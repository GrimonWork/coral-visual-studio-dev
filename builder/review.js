(function(){
  "use strict";
  // Normalized regions of interest, visually marked on the original photos.
  const regions={
    "mine.jpg":[["упаковка",.21,.39,.25,.36],["рука",.62,.12,.34,.24]],
    "mine-tall.jpg":[["упаковка",.12,.40,.37,.31],["рука",.64,.19,.36,.20]],
    "mine-wide.png":[["упаковка",.60,.36,.12,.50],["рука",.77,.00,.22,.32]],
    "para.png":[["упаковка",.44,.18,.28,.51],["лицо",.72,.1,.27,.59]],
    "artichoke.png":[["флакон",.48,.34,.15,.36],["лицо",.62,.02,.27,.51]],
    "collagen-duo.png":[["упаковки",.59,.25,.31,.54],["рука",.36,.12,.33,.34]],
    "omega.png":[["упаковка",.57,.18,.29,.65]],"skin.png":[["упаковка",.56,.24,.29,.62]],
    "assimilator.png":[["флакон",.60,.15,.23,.65]],"chlorella.png":[["флакон",.60,.19,.20,.66]],
    "advanced.png":[["упаковка",.49,.26,.27,.61]],"peptides.png":[["флакон",.50,.31,.17,.42],["рука",.35,.22,.26,.37]],
    "pure.png":[["флакон",.39,.18,.22,.68]],"pure-desktop.png":[["флакон",.40,.17,.20,.67]],"pure-tablet.png":[["флакон",.37,.18,.26,.69]]
  };
  function rect(x,y,w,h){return {x,y,w,h,right:x+w,bottom:y+h};}
  function intersect(a,b){return Math.max(0,Math.min(a.right,b.right)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y));}
  function mix(stops,t){
    const i=stops.findIndex(([x])=>x>=t*100);if(i===0)return stops[0][1]/100;if(i<0)return stops.at(-1)[1]/100;
    const [a,b]=stops[i-1],[c,d]=stops[i];return (b+(d-b)*(t*100-a)/Math.max(.001,c-a))/100;
  }
  function geometry(banner){
    const base=banner.getBoundingClientRect(),scale=base.width/banner.offsetWidth;
    const box=r=>rect((r.left-base.left)/scale,(r.top-base.top)/scale,r.width/scale,r.height/scale);
    const get=selector=>{const el=banner.querySelector(selector);return el?box(el.getBoundingClientRect()):null;};
    return {box,get,scale};
  }
  function lines(banner,geometry,selector){
    return Array.from(banner.querySelectorAll(selector)).flatMap(el=>{
      const range=document.createRange();range.selectNodeContents(el);
      return [...range.getClientRects()].filter(r=>r.width&&r.height).map(geometry.box);
    });
  }
  function media(banner,g,img){
    const slot=g.box(img.getBoundingClientRect()),style=getComputedStyle(img);
    const ratio=(style.objectFit==="contain"?Math.min:Math.max)(slot.w/img.naturalWidth,slot.h/img.naturalHeight);
    const w=img.naturalWidth*ratio,h=img.naturalHeight*ratio;
    const [fx,fy]=style.objectPosition.split(" ").map(v=>parseFloat(v)/100);
    return rect(slot.x+(slot.w-w)*fx,slot.y+(slot.h-h)*fy,w,h);
  }
  function adaptive(el,g,ef,ink){
    const pad=10,edge=ef.feather;
    const x=Math.min(...ink.map(r=>r.x))-pad,y=Math.min(...ink.map(r=>r.y))-pad;
    const right=Math.max(...ink.map(r=>r.right))+pad,bottom=Math.max(...ink.map(r=>r.bottom))+pad;
    const zone=rect(x-edge,y-edge,right-x+edge*2,bottom-y+edge*2);
    const parent=g.box(el.offsetParent.getBoundingClientRect());
    Object.assign(el.style,{left:zone.x-parent.x+"px",top:zone.y-parent.y+"px",bottom:"auto",right:"auto",width:zone.w+"px",height:zone.h+"px",background:"none"});
    const opacity=(px,py)=>{
      const t=Math.min(1,Math.hypot(Math.max(x-px,0,px-right),Math.max(y-py,0,py-bottom))/edge);
      return mix(ef.stops,t)*ef.opacity/100*Math.min(1,(1-t)*10);
    };
    const c=document.createElement("canvas");c.width=Math.max(2,Math.ceil(zone.w/3));c.height=Math.max(2,Math.ceil(zone.h/3));
    const ctx=c.getContext("2d"),pixels=ctx.createImageData(c.width,c.height),rgb=channels(ef.color);
    for(let j=0;j<c.height;j++)for(let i=0;i<c.width;i++){
      const n=(j*c.width+i)*4;
      for(let k=0;k<3;k++)pixels.data[n+k]=rgb[k];
      pixels.data[n+3]=255*opacity(zone.x+(i+.5)*zone.w/c.width,zone.y+(j+.5)*zone.h/c.height);
    }
    ctx.putImageData(pixels,0,0);c.style.cssText="width:100%;height:100%;display:block";el.replaceChildren(c);
    return opacity;
  }
  function channels(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));}
  function fixedOpacity(z,ef,mobile){
    const reverse=ef.position==="end",angle=(ef.direction+(reverse?180:0))*Math.PI/180,sin=Math.sin(angle),cos=-Math.cos(angle);
    return (x,y)=>{
      if(x<z.x||y<z.y||x>z.right||y>z.bottom)return 0;
      const t=ef.gradient==="radial"?Math.hypot((x-z.x-z.w*(mobile?.25:reverse?.725:.275))/(z.w*(mobile?1:.725)),(y-z.y-z.h*(mobile?(reverse?.8:.2):.3125))/(z.h*(mobile?.74:.75))):
        .5+((x-z.x-z.w/2)*sin+(y-z.y-z.h/2)*cos)/(Math.abs(z.w*sin)+Math.abs(z.h*cos));
      return mix(ef.stops,Math.max(0,t))*ef.opacity/100;
    };
  }
  const rasters=new Map();
  function pixels(img){
    const src=img.currentSrc;
    if(!rasters.has(src)){
      const c=document.createElement("canvas");c.width=512;c.height=Math.max(1,Math.round(512*img.naturalHeight/img.naturalWidth));
      const ctx=c.getContext("2d",{willReadFrequently:true});ctx.drawImage(img,0,0,c.width,c.height);
      if(rasters.size>=24)rasters.delete(rasters.keys().next().value);
      rasters.set(src,ctx.getImageData(0,0,c.width,c.height));
    }
    return rasters.get(src);
  }
  function contrast(img,im,ink,opacity,ef,framing){
    const raster=pixels(img),shadow=channels(ef.color),base=channels(framing?.background||"#ede3d6");
    let worst=21;
    for(const r of ink)for(let y=r.y+1;y<r.bottom;y+=3)for(let x=r.x+1;x<r.right;x+=3){
      const u=(x-im.x)/im.w,v=(y-im.y)/im.h,i=(Math.min(raster.height-1,Math.max(0,Math.floor(v*raster.height)))*raster.width+Math.min(raster.width-1,Math.max(0,Math.floor(u*raster.width))))*4;
      const a=opacity(x,y),f=u<0||v<0||u>1||v>1?0:img.closest(".source-panorama")?Math.min(1,u/.22):1;
      const rgb=shadow.map((s,k)=>(s*a+(base[k]*(1-f)+raster.data[i+k]*f)*(1-a))/255);
      const Y=rgb.map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((s,c,k)=>s+c*[.2126,.7152,.0722][k],0);
      worst=Math.min(worst,1.05/(Y+.05));
    }
    return worst;
  }
  function outline(banner,r,label,kind){
    const el=document.createElement("span");el.className="safe-box "+kind;el.setAttribute("aria-hidden","true");el.dataset.label=label;el.style.cssText=`left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`;banner.append(el);
  }
  function diagnose(banner,{effect,record,ui,safe,lab,reference,framing,viewportHeight}){
    const g=geometry(banner),w=banner.offsetWidth,h=banner.offsetHeight,warning=g.get(".banner-warning");
    const height=Math.min(h,viewportHeight??h),painted=warning?intersect(warning,rect(0,0,w,height)):0;
    const pct=100*Math.round(painted)/(w*height),threshold=ui.country==="RU"&&record.supplementAd;
    const baked=banner.dataset.warning.startsWith("embedded");
    const messages=[banner.dataset.warning==="embedded-hidden"?"Предупреждение встроено в изображение. Для скрытия на этом рынке выберите другой файл.":baked?"Предупреждение в файле · площадь требует ручного замера":`Предупреждение ${pct.toFixed(2)}% · ${Math.round(painted).toLocaleString("ru")} / ${(w*height).toLocaleString("ru")} px²${threshold?(pct+1e-6<10?" · ниже ориентира 10% для БАД в РФ":" · ориентир 10% для БАД в РФ"):""}`];
    const img=banner.querySelector(".creative-img"),guard=banner.querySelector(".guard.gradient,.guard.blur"),offer=banner.querySelector(".offer");
    if(safe){for(const [sel,label] of [[".offer-cta","CTA"],[".ad-tag","Маркировка"]]){const r=g.get(sel);if(r)outline(banner,r,label,"");}}
    if(!guard||!offer){if(safe&&warning)outline(banner,warning,"Предупреждение","");return messages;}
    const ink=lines(banner,g,".offer h3,.offer p");
    const small=lines(banner,g,".offer p:not(.amount)");
    let alpha;
    if(guard.classList.contains("gradient")){
      alpha=!reference&&effect.gradientSize==="content"&&ink.length?adaptive(guard,g,effect,ink):fixedOpacity(g.box(guard.getBoundingClientRect()),effect,ui.device==="mobile");
    }
    const z=g.box(guard.getBoundingClientRect());
    if(safe){outline(banner,z,"Защитная зона","protect");if(warning)outline(banner,warning,"Предупреждение","");outline(banner,g.get(".offer"),"Оффер","");}
    if(!lab||!img?.naturalWidth)return messages;
    const im=media(banner,g,img);
    if(alpha&&small.length){const ratio=contrast(img,im,small,alpha,effect,framing);messages.push(`Оценка контраста мелкого текста ${ratio.toFixed(2)}:1${ratio<4.5?" · ниже 4,5:1. Смените позицию, кадр или композицию.":""}`);}
    const list=regions[img.getAttribute("src").split("/").pop()]||window.VS?.regionsFor?.(img)||[];
    const issues=[],crop=g.get(".media-window")||g.get(".bg-photo");
    for(const [name,x,y,w,h] of list){const r=rect(im.x+x*im.w,im.y+y*im.h,w*im.w,h*im.h);
      if(safe)outline(banner,r,name,"subject");
      if(crop&&intersect(crop,r)<r.w*r.h*.97)issues.push(name+" частично вне кадра");
      if(intersect(z,r)>r.w*r.h*.06)issues.push(name+" в зоне эффекта");
    }
    if(issues.length)messages.push(issues.join(", ")+". Сравните другую позицию, изображение или композицию B.");
    if(!list.length)messages.push("Смысловые объекты этого файла требуют визуальной проверки.");
    return messages;
  }
  window.PromoReview={diagnose};
})();
