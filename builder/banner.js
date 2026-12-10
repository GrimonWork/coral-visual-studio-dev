(function(){
  "use strict";
  const M=window.PromoModel;
  const escape=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const rgba=(hex,alpha)=>{
    const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(",");
    return `rgba(${rgb},${alpha})`;
  };
  function protection(preset,effect,mobile,reference){
    if(preset==="B")return "";
    const reversed=effect.position==="end", direction=(Number(effect.direction)+(reversed?180:0))%360;
    const area=Number(effect.area);
    const dock=mobile?(reversed?"bottom":"top"):(reversed?"right":"left");
    const size=mobile?`height:min(100%,${area}px);width:${effect.crossSize}%`:`width:min(100%,${area}px);height:${effect.crossSize}%`;
    const zone=`${size};${dock}:0`;
    if(preset==="C"){
      const stops=effect.stops.map(([pos,alpha])=>`${rgba(effect.color,alpha*effect.opacity/10000)} ${pos}%`).join(",");
      const center=reversed?"72.5%":"27.5%";
      const radial=mobile?`ellipse 100% 74% at 25% ${reversed?"80%":"20%"}`:`ellipse 72.5% 75% at ${center} 31.25%`;
      const gradient=effect.gradient==="radial"?`radial-gradient(${radial},${stops})`:`linear-gradient(${direction}deg,${stops})`;
      return `<div class="guard gradient" style="${zone};background:${gradient}"></div>`;
    }
    // Overlapping masks approximate Figma's continuous progressive background blur in CSS.
    const bands=[];
    for(let i=0;i<6;i++){
      const t=i/5, radius=effect.startBlur+(effect.endBlur-effect.startBlur)*t;
      if(radius<0.1)continue;
      const mask=`linear-gradient(${direction}deg,transparent ${(t-.23)*100}%,#000 ${(t-.035)*100}%,#000 ${(t+.035)*100}%,transparent ${(t+.23)*100}%)`;
      const edgeDirection=((mobile?180:90)+(reversed?180:0))%360;
      const taper=reference?"":",linear-gradient("+edgeDirection+"deg,#000 0 calc(100% - 14px),transparent)";
      bands.push(`<i style="mask-composite:intersect;backdrop-filter:blur(${radius.toFixed(2)}px);-webkit-backdrop-filter:blur(${radius.toFixed(2)}px);mask-image:${mask}${taper}"></i>`);
    }
    const a=effect.opacity/100,c=effect.color;
    const tone=mobile?`linear-gradient(90deg,${rgba(c,a)} 0% 80%,${rgba(c,a*.4)} 90%,transparent 100%)`:
      `linear-gradient(${direction}deg,${rgba(c,a)} 0%,${rgba(c,a*40/62)} 50%,${rgba(c,a*10/62)} 85%,${rgba(c,0)} 100%)`;
    return `<div class="guard blur" style="${zone}">${bands.join("")}</div><div class="guard tone ${mobile?"local-tone":""}" style="${mobile?`${dock}:0;height:${area+4}px;width:min(80%,300px);`:`${zone};`}background:${tone};--fade-angle:${reversed?0:180}deg"></div>`;
  }
  function offer(record,copy,order){
    const p=(cls,value)=>value?`<p class="${cls}">${escape(value)}</p>`:"";
    const benefit=record.type==="promo"&&(copy.discount||copy.deadline)?
      `<div class="benefit">${p("amount",copy.discount)}<div class="term">${p("discount-label",copy.discount?copy.discountLabel:"")}${p("deadline",copy.deadline)}</div></div>`:"";
    const info=record.type==="event"?[copy.eventDate,copy.location].filter(Boolean).join(" · "):"";
    const badge=record.type==="new"&&record.showBadge?p("new-label",copy.badge):"";
    return `<div class="offer">${badge}${order==="benefit"?benefit:""}<h3 class="offer-title">${escape(copy.title)}</h3>${p("offer-description",copy.description)}${p("offer-phrase",copy.phrase)}${order==="benefit"?"":benefit}${p("event-line",info)}${p("restrictions",copy.restrictions)}</div>`;
  }
  function creative(data,record,ui,options={}){
    const {device,locale}=ui;
    const common=M.layout(record,device);
    const preset=options.preset||common.preset,format=options.format||common.format;
    const effect={...M.effectFor(data,record,device,preset,options.draft,options.reference),...options.effect};
    const visibleWarning=record.warningMarkets?.[ui.country]??record.showWarning;
    const key=format==="ready"?common["ready_"+locale]:common.photo;
    const asset=M.assetFor(data,key,device,preset,format);
    const t=record.copy[locale],mobile=device==="mobile";
    const pure=record.type==="promo"&&record.sample.startsWith("pure")&&preset==="B"&&mobile&&format==="dynamic";
    const ad=record.ad?`<button class="ad-tag" aria-haspopup="dialog" data-action="ad" data-id="${escape(record.id)}">${{ru:"Реклама",de:"Anzeige",lv:"Reklāma",sk:"Reklama"}[locale]}${options.reference?(pure?" ⓘ":""):'<svg aria-hidden="true" width="14" height="14" viewBox="-1.167 -1.167 14 14" fill="none" stroke="currentColor" stroke-width="1.167" stroke-linecap="round"><path d="M 5.833333969116211 8.166667556762695 L 5.833333969116211 5.25000057220459 M 5.833333969116211 3.500000381469727 L 5.839167436599746 3.500000381469727 M 11.666667938232422 5.833333969116211 C 11.666667938232422 9.054995728991708 9.054995728991708 11.666667938232422 5.833333969116211 11.666667938232422 C 2.6116724873957535 11.666667938232422 0 9.054995728991708 0 5.833333969116211 C 0 2.6116724873957535 2.6116724873957535 0 5.833333969116211 0 C 9.054995728991708 0 11.666667938232422 2.6116724873957535 11.666667938232422 5.833333969116211 Z"/></svg>'}</button>`:"";
    const cta=t.cta&&record.showCta?`<button type="button" class="offer-cta" data-action="target" data-id="${escape(record.id)}">${escape(t.cta)}</button>`:"";
    const disclaimer=visibleWarning&&t.warning?`<div class="banner-warning"><span>${escape(t.warning)}</span></div>`:"";
    const alt=format==="ready"?(t.creativeAlt||asset?.alt||asset?.label||""):(t.alt||asset?.label||"");
    let position={start:"20% 20%",end:"80% 80%",left:"20% center",center:"center",right:"80% center",source:"center"}[common.focus]||"center";
    if(key==="mine"&&mobile&&preset==="A"&&common.focus==="source")position="center 64%";
    // Manual crop: position in shares of the available offset plus zoom. It applies only to the file it was made for.
    const crop=format==="dynamic"?(options.crop||(common.crop?.src===key?common.crop:null)):null;
    if(crop)position=`${(crop.x*100).toFixed(2)}% ${(crop.y*100).toFixed(2)}%`;
    const framing=format==="dynamic"&&common.focus==="source"&&!crop?asset?.framing:null;
    if(framing?.splitY&&!mobile&&preset==="B")position=`center ${framing.splitY}%`;
    const fit=format==="ready" || (options.reference && framing && mobile && preset==="B") ? "contain" : "cover";
    const img=asset?`<img class="creative-img" src="${escape(asset.src)}" alt="${escape(alt)}" width="${Number(asset.width)}" height="${Number(asset.height)}" style="object-position:${position};object-fit:${fit};background-color:${framing?.background||"transparent"}${crop&&crop.zoom>1?`;transform-origin:${position};transform:scale(${Number(crop.zoom)})`:""}">`:"";
    let photo=img||'<div class="missing-media">Выберите файл креатива</div>';
    /* A crop made over the source panorama keeps its frame: the photo window starts where the panorama starts,
       the image covers that window and moves inside it. */
    const pano=img&&!mobile&&preset!=="B"&&crop?.frame==="panorama"?asset?.framing?.panorama:null;
    if(pano){
      photo=`<div class="source-panorama" style="background:${asset.framing.background}"><div class="pano-crop" style="left:${100*pano.x/1344}%;width:${100*pano.width/1344}%">${img}</div></div>`;
    }else if(framing?.panorama&&!mobile&&preset!=="B"){
      const frame=framing.panorama;
      photo=`<div class="source-panorama" style="background:${framing.background}"><div style="left:${100*frame.x/1344}%;top:${100*frame.y/432}%;width:${100*frame.width/1344}%">${img}</div></div>`;
    }
    if(format==="ready"){
      const separate=common.readyCta&&!asset?.embeddedCTA&&!!cta;
      const link=`<button class="art-target" data-action="target" data-id="${escape(record.id)}" aria-label="${escape(t.creativeAlt||asset?.alt||asset?.label||t.cta||"Открыть предложение")}"></button>`;
      const termsInImage=common["termsIn_"+locale]===key;
      const warningInImage=asset?.embeddedWarning||common["warningIn_"+locale]===key;
      const terms=t.restrictions?`<p class="${termsInImage?"sr-only":"art-terms"}">${escape(t.restrictions)}</p>`:"";
      const warning=warningInImage&&visibleWarning?`<span class="sr-only">${escape(t.warning)}</span>`:disclaimer;
      return `<article lang="${locale}" class="banner ready ${device}" data-warning="${warningInImage?(visibleWarning?"embedded":"embedded-hidden"):visibleWarning?"requested":"off"}" data-record="${escape(record.id)}"><div class="ready-body"><div class="ready-img">${photo}${separate?"":link}</div>${ad}</div>${terms}${separate?`<div class="ready-cta">${cta}</div>`:""}${warning}</article>`;
    }
    const classes=["banner",options.reference?"e5-reference":"review-layout",`layout-${preset}`,device,pure?"pure":"",effect.position==="end"?"reverse":"",effect.position==="stack"?"stack":"",disclaimer?"has-warning":""].filter(Boolean).join(" ");
    const style=`--split:${Number(effect.split)}%;--radius:${Number(effect.radius)}px;--split-bg:${rgba(effect.color,effect.opacity/100)};--copy-width:${effect.copyWidth}%`;
    const overlay=preset!=="B"?`<div class="bg-photo">${photo}</div>${protection(preset,effect,mobile,options.reference)}`:"";
    const split=preset==="B"?`<div class="split-photo">${photo}</div>`:"";
    return `<article class="${classes}" style="${style}" lang="${locale}" data-record="${escape(record.id)}" data-preset="${preset}" data-warning="${visibleWarning?"requested":"off"}">${options.reference?overlay:""}<div class="banner-body">${!options.reference&&overlay?`<div class="media-window"><div class="media-layers">${overlay}</div></div>`:""}${split}${ad}<div class="copy-column">${offer(record,t,effect.order)}${cta}</div></div>${disclaimer}</article>`;
  }
  window.PromoView={creative,escape};
})();
