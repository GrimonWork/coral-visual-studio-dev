/* Coral Visual Studio · buyer preview of the product gallery.
   The same series as the buyer sees it on the site (grid or carousel, expanded view) and in the app
   (card carousel, viewer with thumbnails). Everything here is view state: switching channel, device,
   frame count or the expanded view never writes to the project data. */
(function(){
  "use strict";
  const {icon}=window.StudioControls,{escape:h}=window.PromoView;

  /* Simulated screens. The layout inside follows the simulated width through container queries,
     so a scaled-down Desktop still lays out as 1440 px. */
  const SITE={
    desktop:{w:1440,h:900,label:"Desktop",size:"1440 × 900",symbol:"desktop"},
    tabletL:{w:1024,h:768,label:"Tablet",size:"1024 × 768",symbol:"tablet"},
    tabletP:{w:834,h:1112,label:"Tablet",size:"834 × 1112",symbol:"tablet"},
    mobile:{w:390,h:844,label:"Mobile",size:"390 × 844",symbol:"mobile"}
  };
  const APP={w:390,h:844};
  const COUNTS=[5,3,1];
  const NAV=[["Главная","grid"],["Каталог","list"],["Корзина","stack"],["Избранное","check"],["Профиль","info"]];
  let lastAvail=0;

  function defaults(){return {channel:"site",device:"desktop",count:5,idx:0,lb:null,opener:null,appIdx:0,app:null,appOpener:null,scale:"fit"};}
  function ensure(s){
    s.pv={...defaults(),...(s.pv||{})};
    const p=s.pv;
    if(!SITE[p.device])p.device="desktop";
    if(!["site","app"].includes(p.channel))p.channel="site";
    if(!COUNTS.includes(p.count))p.count=5;
    return p;
  }

  /* ---------- the series as shown: first N frames of the current order ---------- */
  const ids=(ctx,p)=>ctx.order().slice(0,Math.min(p.count,ctx.order().length));
  const clampIdx=(i,n)=>Math.max(0,Math.min(n-1,i|0));
  function counts(ctx){const n=ctx.order().length;return [...new Set(COUNTS.map(c=>Math.min(c,n)))];}

  /* ---------- toolbar ---------- */
  const seg=(key,items,cur,label)=>`<div class="segment pv-seg" role="group" aria-label="${h(label)}">${items.map(([v,text,extra=""])=>
    `<button type="button" class="plain" data-pv="${key}" data-v="${h(v)}" aria-pressed="${String(v)===String(cur)}" ${extra}>${text}</button>`).join("")}</div>`;
  function toolbar(ctx,p){
    const dev=Object.entries(SITE).map(([k,d])=>[k,`${icon(d.symbol,14)}${d.label} <small>${d.w}</small>`,`title="${h(d.label+" · "+d.size)}"`]);
    return `<div class="pv-tools">
      ${seg("channel",[["site","Сайт"],["app","Приложение"]],p.channel,"Канал")}
      ${p.channel==="site"?seg("device",dev,p.device,"Устройство"):`<span class="pv-fixed">${icon("mobile",14)} Телефон 390 × 844</span>`}
      <span class="pv-tool-group"><span class="micro">Кадров</span>${seg("count",counts(ctx).map(c=>[c,String(c)]),Math.min(p.count,ctx.order().length),"Кадров в превью")}</span>
      ${seg("scale",[["fit","По ширине"],["1:1","1:1"]],p.scale,"Масштаб")}
    </div>`;
  }

  /* ---------- site ---------- */
  const photo=(ctx,id,size)=>ctx.pic(id,size,"pv-img");
  function info(ctx){
    const pr=ctx.product();
    return `<div class="pv-info"><h1>${h(pr.name)}</h1><p class="pv-sku">#${h(pr.sku)}${pr.alt?", "+h(pr.alt):""}</p>
      <p class="pv-line">Форма выпуска: ${h(pr.pack)}</p>
      <div class="pv-prices"><b>— ₽</b><span>цена из каталога</span></div>
      <span class="pv-cart" aria-disabled="true">В корзину</span>
      <p class="pv-mock-note">Название, цены и кнопку выводит компонент сайта. В прототипе они условные, корзина не работает.</p></div>`;
  }
  function siteView(ctx,p){
    const list=ids(ctx,p),n=list.length,d=SITE[p.device],idx=clampIdx(p.idx,n),pr=ctx.product();
    const open=(i,cls)=>`<button type="button" class="pv-open ${cls}" data-pv-open="${i}" data-frame="${list[i]}" aria-label="Открыть изображение ${i+1} из ${n}">${photo(ctx,list[i],1200)}</button>`;
    const grid=`<div class="pv-grid">${list.map((id,i)=>open(i,i===0?"pv-cover":"pv-tile")).join("")}</div>`;
    const car=`<div class="pv-car"><div class="pv-track" tabindex="0" role="region" aria-roledescription="карусель" aria-label="Фото товара">${list.map((id,i)=>`<div class="pv-slide" aria-label="${i+1} из ${n}">${open(i,"pv-slide-open")}</div>`).join("")}</div>
      ${n>1?`<div class="pv-dots" role="group" aria-label="Выбор изображения">${list.map((id,i)=>`<button type="button" data-pv="dot" data-v="${i}" aria-label="Изображение ${i+1} из ${n}" aria-current="${i===idx}"></button>`).join("")}</div>`:""}</div>`;
    return `<div class="pv-screen pv-site" style="width:${d.w}px;height:${d.h}px" data-w="${d.w}" data-h="${d.h}">
      <div class="pv-page"${p.lb!=null?` inert`:""}>
        <header class="pv-hdr"><b>coral club</b><span class="pv-hdr-nav"><span>Каталог</span><span>Акции</span><span>Бизнес</span></span><span class="pv-hdr-icons">${icon("view",16)}${icon("stack",16)}</span></header>
        <nav class="pv-crumbs">Главная / Каталог / ${h(pr.name)}</nav>
        <div class="pv-product"><div class="pv-gal">${grid}${car}</div>${info(ctx)}</div>
        <section class="pv-below"><h2>Описание</h2><p>Блок описания выводится сайтом и в превью не заполняется.</p></section>
      </div>${p.lb!=null?lightbox(ctx,p,list):""}</div>`;
  }
  function lightbox(ctx,p,list){
    const n=list.length,i=clampIdx(p.lb,n),id=list[i];
    return `<div class="pv-lb" role="dialog" aria-modal="true" aria-label="Просмотр изображений · ${i+1} из ${n}">
      <div class="pv-lb-top"><button type="button" class="pv-lb-btn" data-pv="download" data-v="${i}">${icon("down",18)}<span>Скачать</span></button>
        <span class="pv-lb-name">${h(ctx.file(id,i))}</span>
        <button type="button" class="pv-lb-btn pv-round" data-pv="lb-close" aria-label="Закрыть">${icon("close",20)}</button></div>
      <div class="pv-lb-stage">${n>1?`<button type="button" class="pv-round pv-lb-prev" data-pv="lb-go" data-v="${i-1}" aria-label="Предыдущее изображение" ${i===0?"disabled":""}>${icon("prev",20)}</button>`:""}
        <div class="pv-lb-img" data-pv-swipe="lb">${photo(ctx,id,1200)}</div>
        ${n>1?`<button type="button" class="pv-round pv-lb-next" data-pv="lb-go" data-v="${i+1}" aria-label="Следующее изображение" ${i===n-1?"disabled":""}>${icon("next",20)}</button>`:""}</div>
      ${n>1?`<div class="pv-dots pv-lb-dots" role="group" aria-label="Выбор изображения">${list.map((x,k)=>`<button type="button" data-pv="lb-go" data-v="${k}" aria-label="Изображение ${k+1} из ${n}" aria-current="${k===i}"></button>`).join("")}</div>`:""}
    </div>`;
  }

  /* ---------- app ---------- */
  function appView(ctx,p){
    const list=ids(ctx,p),n=list.length,idx=clampIdx(p.appIdx,n),pr=ctx.product();
    return `<div class="pv-screen pv-app" style="width:${APP.w}px;height:${APP.h}px" data-w="${APP.w}" data-h="${APP.h}">
      <div class="pv-status"><b>9:41</b><span>●●● ▾ ▮</span></div>
      <div class="pv-app-body"${p.app!=null?" inert":""}>
        <div class="pv-app-top"><span class="pv-app-ico" aria-hidden="true">${icon("prev",20)}</span><span class="pv-app-ico" aria-hidden="true">${icon("external",18)}</span><span class="pv-app-ico pv-heart" aria-hidden="true">♡</span></div>
        <div class="pv-app-car"><div class="pv-track" tabindex="0" role="region" aria-roledescription="карусель" aria-label="Фото товара">${list.map((id,i)=>`<div class="pv-slide"><button type="button" class="pv-open" data-pv-open="${i}" data-frame="${id}" aria-label="Открыть фото ${i+1} из ${n}">${photo(ctx,id,1200)}</button></div>`).join("")}</div>
          ${n>1?`<div class="pv-dots pv-app-dots" aria-hidden="true">${list.map((id,i)=>`<i aria-current="${i===idx}"></i>`).join("")}</div>`:""}</div>
        <div class="pv-app-info"><h1>${h(pr.name)}</h1><p class="pv-sku">Артикул ${h(pr.sku)}</p><p class="pv-line">${h(pr.pack)}</p><div class="pv-prices"><b>— ₽</b><span>цена из каталога</span></div>
          <p class="pv-mock-note">Название, цена и корзина — компоненты приложения, в прототипе условные.</p></div>
      </div>
      <div class="pv-app-cta"${p.app!=null?" hidden":""}><span class="pv-cart" aria-disabled="true">Добавить в корзину</span></div>
      ${p.app!=null?viewer(ctx,p,list):""}
      <nav class="pv-tabbar" aria-label="Нижнее меню приложения">${NAV.map(([t,s],i)=>`<span class="${i===1?"on":""}">${icon(s,20)}<small>${t}</small></span>`).join("")}</nav>
    </div>`;
  }
  function viewer(ctx,p,list){
    const n=list.length,i=clampIdx(p.app,n);
    return `<div class="pv-viewer" role="dialog" aria-modal="true" aria-label="Фото товара">
      <div class="pv-viewer-top"><button type="button" class="pv-round" data-pv="app-share" aria-label="Поделиться">${icon("external",18)}</button><span class="pv-count" aria-live="polite">${i+1} / ${n}</span><button type="button" class="pv-round" data-pv="app-close" aria-label="Закрыть">${icon("close",20)}</button></div>
      <div class="pv-viewer-big"><div class="pv-track" tabindex="0" role="region" aria-roledescription="карусель" aria-label="Фото крупно" data-track="viewer">${list.map(id=>`<div class="pv-slide">${photo(ctx,id,1200)}</div>`).join("")}</div></div>
      ${n>1?`<div class="pv-thumbs" role="group" aria-label="Миниатюры">${list.map((id,k)=>`<button type="button" data-pv="app-thumb" data-v="${k}" data-frame="${id}" aria-label="Фото ${k+1} из ${n}" aria-current="${k===i}">${ctx.pic(id,240,"pv-img")}</button>`).join("")}</div>`:""}
      <p class="pv-share-note" hidden>Системное окно «Поделиться» в прототип не входит.</p>
    </div>`;
  }

  /* ---------- whole preview ---------- */
  function scaleFor(p,avail){
    const d=p.channel==="app"?APP:SITE[p.device];
    if(p.scale==="1:1")return 1;
    const tall=Math.max(560,(typeof innerHeight==="number"?innerHeight:900)-150);
    return Math.min(1,(avail||lastAvail||860)/d.w,tall/d.h);
  }
  function caption(ctx,p){
    const n=ids(ctx,p).length;
    if(p.channel==="app")return `Приложение · телефон ${APP.w} × ${APP.h} · фото ${APP.w} × ${APP.w} · ${n} ${n===1?"кадр":n<5?"кадра":"кадров"}`;
    const d=SITE[p.device],w=d.w;
    const lay=w>=1280?"сетка: обложка 708 × 472 и плитки 352 × 352":w>=960?"сетка: обложка 500 × 333 и плитки 248 × 248":`карусель ${w} × ${Math.round(w*2/3)}`;
    return `Сайт · ${d.label} ${d.size} · ${lay} · ${n} ${n===1?"кадр":n<5?"кадра":"кадров"}`;
  }
  function view(ctx,p){
    const d=p.channel==="app"?APP:SITE[p.device],s=scaleFor(p);
    return `${toolbar(ctx,p)}<div class="pv-view${p.scale==="1:1"?" pv-actual":""}"><div class="pv-holder" style="--s:${s};width:${Math.round(d.w*s)}px;height:${Math.round(d.h*s)}px">
      ${p.channel==="app"?appView(ctx,p):siteView(ctx,p)}</div></div>
      <p class="micro pv-caption"><span data-pv-caption>${h(caption(ctx,p))}</span> · <span data-pv-scale>масштаб ${Math.round(s*100)}%</span></p>`;
  }
  function html(ctx){
    const p=ensure(ctx.st());
    return `<div class="pv" data-pv-root>${view(ctx,p)}</div>`;
  }

  /* ---------- painting and wiring ---------- */
  const visible=el=>!!el&&el.getClientRects().length>0;
  function tracks(el){return [...el.querySelectorAll(".pv-track")].filter(visible);}
  function trackIndex(t){return t.clientWidth?Math.round(t.scrollLeft/t.clientWidth):0;}
  function setTrack(t,i,smooth){t.scrollTo({left:i*t.clientWidth,behavior:smooth?"smooth":"instant"});}
  function fit(el,ctx){
    const p=ensure(ctx.st()),holder=el.querySelector(".pv-holder"),screen=el.querySelector(".pv-screen");if(!holder||!screen)return;
    const avail=el.clientWidth;if(avail)lastAvail=avail;
    const s=scaleFor(p,avail),w=+screen.dataset.w,hh=+screen.dataset.h;
    holder.style.setProperty("--s",s);holder.style.width=Math.round(w*s)+"px";holder.style.height=Math.round(hh*s)+"px";
    const label=el.querySelector("[data-pv-scale]");if(label)label.textContent=`масштаб ${Math.round(s*100)}%`;
  }
  function sync(el,ctx){
    const p=ensure(ctx.st());
    for(const t of tracks(el)){
      if(t.dataset.track==="viewer")setTrack(t,p.app||0,false);
      else setTrack(t,p.channel==="app"?p.appIdx:p.idx,false);
    }
  }
  function paint(el,ctx,focus){
    const p=ensure(ctx.st()),page=el.querySelector(".pv-page,.pv-app-body"),top=page?page.scrollTop:0;
    el.innerHTML=view(ctx,p);ctx.flush(el);fit(el,ctx);sync(el,ctx);
    const again=el.querySelector(".pv-page,.pv-app-body");if(again)again.scrollTop=top;
    if(focus){const f=typeof focus==="function"?focus(el):el.querySelector(focus);f?.focus({preventScroll:true});}
    void refreshAudit(ctx);
  }
  function markIndex(el,ctx,t,i){
    const p=ensure(ctx.st());
    if(t.dataset.track==="viewer"){
      if(p.app===i)return;p.app=i;
      el.querySelectorAll(".pv-thumbs button").forEach((b,k)=>b.setAttribute("aria-current",String(k===i)));
      const c=el.querySelector(".pv-count");if(c)c.textContent=`${i+1} / ${ids(ctx,p).length}`;
      el.querySelector(".pv-thumbs button[aria-current=true]")?.scrollIntoView({block:"nearest",inline:"nearest"});
      return;
    }
    if(p.channel==="app"){if(p.appIdx===i)return;p.appIdx=i;el.querySelectorAll(".pv-app-dots i").forEach((d,k)=>d.setAttribute("aria-current",String(k===i)));return;}
    if(p.idx===i)return;p.idx=i;
    el.querySelectorAll(".pv-car .pv-dots button").forEach((d,k)=>d.setAttribute("aria-current",String(k===i)));
  }
  function openerButton(el,i){return [...el.querySelectorAll(`[data-pv-open="${i}"]`)].find(visible);}
  function trapTab(e,box){
    const items=[...box.querySelectorAll("button:not([disabled]),[tabindex='0']")].filter(visible);if(!items.length)return;
    const first=items[0],last=items.at(-1);
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    else if(!box.contains(document.activeElement)){e.preventDefault();first.focus();}
  }

  function mount(root,ctx){
    const el=root.querySelector("[data-pv-root]");if(!el)return;
    ensure(ctx.st());fit(el,ctx);sync(el,ctx);
    if(el._pv)return;el._pv=true;
    new ResizeObserver(()=>{fit(el,ctx);sync(el,ctx);}).observe(el);
    let drag=null,dragged=false;
    const act={
      channel:v=>{const p=ensure(ctx.st());p.channel=v;p.lb=null;p.app=null;},
      device:v=>{const p=ensure(ctx.st());p.device=v;p.lb=null;},
      scale:v=>{ensure(ctx.st()).scale=v;},
      count:v=>{const p=ensure(ctx.st()),n=Number(v);p.count=n>=5?5:n;p.idx=clampIdx(p.idx,n);p.appIdx=clampIdx(p.appIdx,n);p.lb=null;p.app=null;}
    };
    function openAt(i){
      const p=ensure(ctx.st());
      if(p.channel==="app"){p.app=i;p.appOpener=i;paint(el,ctx,".pv-viewer [data-pv='app-close']");}
      else {p.lb=i;p.opener=i;paint(el,ctx,".pv-lb [data-pv='lb-close']");}
    }
    function lbGo(i){
      const p=ensure(ctx.st()),n=ids(ctx,p).length;if(i<0||i>=n)return;
      const keep=document.activeElement?.dataset?.pv==="lb-go"&&document.activeElement.closest(".pv-lb-stage")?`.pv-lb-stage [aria-label="${document.activeElement.getAttribute("aria-label")}"]`:null;
      p.lb=i;paint(el,ctx,el2=>{const k=keep&&el2.querySelector(keep);return k&&!k.disabled?k:el2.querySelector(`.pv-lb-dots [data-v="${i}"]`)||el2.querySelector(".pv-lb [data-pv='lb-close']");});
    }
    function closeLb(){
      const p=ensure(ctx.st()),back=p.opener??p.idx;p.lb=null;
      /* The card keeps the photo the view was opened from. */
      paint(el,ctx,el2=>openerButton(el2,back));
    }
    function closeViewer(){
      const p=ensure(ctx.st()),back=p.appOpener??p.appIdx;p.app=null;
      paint(el,ctx,el2=>openerButton(el2,back));
    }
    el.addEventListener("click",e=>{
      if(dragged){dragged=false;e.preventDefault();e.stopPropagation();return;}
      const opener=e.target.closest("[data-pv-open]");
      if(opener){openAt(Number(opener.dataset.pvOpen));return;}
      const b=e.target.closest("[data-pv]");if(!b||b.disabled)return;
      const k=b.dataset.pv,v=b.dataset.v,p=ensure(ctx.st());
      if(act[k]){act[k](v);paint(el,ctx,`[data-pv="${k}"][data-v="${CSS.escape(v)}"]`);return;}
      switch(k){
        case "dot":{const t=b.closest(".pv-car")?.querySelector(".pv-track");if(t)setTrack(t,Number(v),true);markIndex(el,ctx,t,Number(v));return;}
        case "lb-go":lbGo(Number(v));return;
        case "lb-close":closeLb();return;
        case "download":ctx.download(ids(ctx,p)[Number(v)],Number(v));return;
        case "app-close":closeViewer();return;
        case "app-share":{const note=el.querySelector(".pv-share-note");if(note){note.hidden=false;clearTimeout(note._t);note._t=setTimeout(()=>note.hidden=true,2600);}return;}
        case "app-thumb":{const t=el.querySelector("[data-track=viewer]"),i=Number(v);if(t)setTrack(t,i,true);markIndex(el,ctx,t,i);return;}
      }
    });
    el.addEventListener("keydown",e=>{
      const p=ensure(ctx.st()),n=ids(ctx,p).length;
      const lb=el.querySelector(".pv-lb"),vw=el.querySelector(".pv-viewer");
      if(lb){
        if(e.key==="Escape"){e.preventDefault();e.stopPropagation();closeLb();return;}
        if(e.key==="Tab"){trapTab(e,lb);return;}
        const to={ArrowLeft:p.lb-1,ArrowRight:p.lb+1,Home:0,End:n-1}[e.key];
        if(to!==undefined){e.preventDefault();lbGo(clampIdx(to,n));}
        return;
      }
      if(vw){
        if(e.key==="Escape"){e.preventDefault();e.stopPropagation();closeViewer();return;}
        if(e.key==="Tab"){trapTab(e,vw);return;}
      }
      const t=e.target.closest?.(".pv-track");if(!t||e.target!==t)return;
      const i=trackIndex(t),to={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:n-1}[e.key];
      if(to===undefined)return;e.preventDefault();const j=clampIdx(to,n);setTrack(t,j,true);markIndex(el,ctx,t,j);
      if(t.dataset.track==="viewer")el.querySelector(`.pv-thumbs [data-v="${j}"]`)?.setAttribute("aria-current","true");
    });
    el.addEventListener("scroll",e=>{const t=e.target;if(!(t instanceof Element)||!t.classList.contains("pv-track")||drag)return;markIndex(el,ctx,t,trackIndex(t));},true);
    /* Mouse swipe. Touch scrolls natively; the scale of the preview is taken into account. */
    el.addEventListener("pointerdown",e=>{
      if(e.pointerType!=="mouse"||e.button!==0)return;
      const t=e.target.closest(".pv-track"),sw=e.target.closest("[data-pv-swipe]");if(!t&&!sw)return;
      const s=Number(el.querySelector(".pv-holder")?.style.getPropertyValue("--s"))||1;
      drag={t,sw,x:e.clientX,left:t?t.scrollLeft:0,s,moved:false};dragged=false;
      if(t)t.style.scrollSnapType="none";
    });
    window.addEventListener("pointermove",e=>{
      if(!drag||!el.isConnected)return;const dx=(e.clientX-drag.x)/drag.s;
      if(Math.abs(dx)>6)drag.moved=true;
      if(drag.t)drag.t.scrollLeft=drag.left-dx;
    });
    window.addEventListener("pointerup",e=>{
      if(!drag)return;const d=drag;drag=null;if(!el.isConnected)return;
      const dx=(e.clientX-d.x)/d.s;dragged=d.moved;setTimeout(()=>dragged=false,0);
      if(d.t){
        const w=d.t.clientWidth,n=d.t.children.length,base=Math.round(d.left/w),dir=Math.abs(dx)>w*.15?(dx<0?1:-1):0,i=clampIdx(base+dir,n);
        d.t.style.scrollSnapType="";setTrack(d.t,i,true);markIndex(el,ctx,d.t,i);
      }else if(d.sw&&Math.abs(dx)>40){const p=ensure(ctx.st());lbGo(clampIdx(p.lb+(dx<0?1:-1),ids(ctx,p).length));}
    });
  }

  /* ================= checks by window (designer checks, section 4) ================= */
  /* A square frame shown in a w × h window. Cover fills the window (the site, a 3:2 frame cuts
     1/6 at the top and the bottom); contain fits the whole frame (expanded view). */
  function windowOf(w,h,fitMode){
    const side=fitMode==="contain"?Math.min(w,h):Math.max(w,h);
    const vy=Math.min(1,h/side),vx=Math.min(1,w/side);
    return {w,h,side,y0:(1-vy)/2,y1:(1+vy)/2,x0:(1-vx)/2,x1:(1+vx)/2};
  }
  function lbArea(d){const pad=d.w<600?16:48;return {w:d.w-pad,h:d.h-116};}
  /* Windows where the frame at position i appears on the chosen channel and device. */
  function windowsFor(p,i){
    if(p.channel==="app")return [
      {key:"app-card",label:"карточка",fit:"cover",...windowOf(390,390,"cover")},
      {key:"app-view",label:"крупный просмотр",fit:"contain",...windowOf(390,390,"contain")},
      {key:"app-thumb",label:"миниатюра",fit:"cover",thumb:true,...windowOf(64,64,"cover")}];
    const d=SITE[p.device],a=lbArea(d),out=[];
    if(d.w>=1280)out.push(i===0?{key:"cover",label:"обложка",fit:"cover",...windowOf(708,472,"cover")}:{key:"tile",label:"плитка",fit:"cover",...windowOf(352,352,"cover")});
    else if(d.w>=960)out.push(i===0?{key:"cover",label:"обложка",fit:"cover",...windowOf(500,333,"cover")}:{key:"tile",label:"плитка",fit:"cover",...windowOf(248,248,"cover")});
    else out.push({key:"slide",label:"слайд карусели",fit:"cover",...windowOf(d.w,Math.round(d.w*2/3),"cover")});
    out.push({key:"lb",label:"раскрытый просмотр",fit:"contain",...windowOf(a.w,a.h,"contain")});
    return out;
  }
  const span=(a0,a1,b0,b1)=>Math.max(0,Math.min(a1,b1)-Math.max(a0,b0));
  const readLevel=px=>px>=12?"ok":px>=10?"warn":"error";
  const readWord=px=>px>=12?"читается":px>=10?"мелко":"не читается";
  const px=n=>(Math.floor(n*10)/10).toLocaleString("ru");
  /* Findings for one frame in one window. Sizes are CSS px at the real size of the screen. */
  function inspect(def,m,win){
    const out=[],k=win.side/1200,add=(level,text)=>out.push({level,text});
    if(!m||m.error||m.missing){add("warn",m?.missing?"нет данных для кадра":"нет метрик кадра");return out;}
    const p=m.product;
    if(p){
      const share=span(p.y,p.y+p.height,win.y0,win.y1)/p.height*span(p.x,p.x+p.width,win.x0,win.x1)/p.width;
      const hpx=p.height*win.side;
      if(share<.985)add(share<.85?"error":"warn",`товар обрезан: видно ${Math.round(share*100)}% (по высоте ${Math.round(span(p.y,p.y+p.height,win.y0,win.y1)/p.height*100)}%)`);
      else add("ok",`товар виден целиком`);
      /* A thumbnail is for recognising the frame: the silhouette counts, the name is not expected to be read. */
      if(win.thumb)add(hpx>=28?"ok":"warn",`товар ${Math.round(hpx)} px по высоте · ${hpx>=28?"силуэт узнаётся":"силуэт мелкий"}, название не читается`);
      else add(hpx>=120?"ok":hpx>=48?"warn":"error",`товар ${Math.round(hpx)} px по высоте${hpx<48?" · название на упаковке не различить":hpx<120?" · название мелкое, проверьте глазами":""}`);
    }
    if(win.thumb){if(m.text||m.content||def.text==="embedded")add("info","текст в миниатюре не читается — это нормально");return out;}
    if(m.text){
      const t=m.text,top=t.top/1200,bottom=t.bottom/1200;
      if(top<win.y0-.002||bottom>win.y1+.002)add("error",`текстовый блок обрезан (${top<win.y0?"сверху":"снизу"})`);
      add(readLevel(t.bodySize*k),`текст ${px(t.bodySize*k)} px · ${readWord(t.bodySize*k)}`);
      add(readLevel(t.titleSize*k),`заголовок ${px(t.titleSize*k)} px`);
    }
    if(m.content){
      const c=m.content;
      if(c.title.top<win.y0-.002)add("error","заголовок «Состав» обрезан");
      if(c.notes&&c.notes.bottom>win.y1+.002)add("error","примечания внизу обрезаны");
      if(c.rows.top<win.y0-.002||c.rows.bottom>win.y1+.002)add("error","строки таблицы обрезаны");
      add(readLevel(c.bodySize*k),`строки ${px(c.bodySize*k)} px · ${readWord(c.bodySize*k)}`);
      if(c.noteSize)add(readLevel(c.noteSize*k),`примечания ${px(c.noteSize*k)} px · ${readWord(c.noteSize*k)}`);
    }
    if(def.text==="embedded")add("info","текст внутри изображения — размер проверяется глазами");
    return out;
  }
  function devLabel(p){return p.channel==="app"?"Приложение":`${SITE[p.device].label} ${SITE[p.device].size}`;}
  function worst(list){return list.some(x=>x.level==="error")?"error":list.some(x=>x.level==="warn")?"warn":"ok";}
  const LEVEL={ok:"approved",warn:"changes",error:"missing",info:"none"};
  async function audit(ctx){
    const p=ensure(ctx.st()),list=ids(ctx,p),all=ctx.order();
    const ms=Object.fromEntries(await Promise.all(all.map(async id=>[id,await ctx.metrics(id)])));
    const rows=list.map((id,i)=>{
      const def=ctx.def(id),wins=windowsFor(p,i);
      const cells=wins.map(w=>{const f=inspect(def,ms[id],w);return `<li class="pv-a-${worst(f)}"><b>${h(w.label)} ${w.w} × ${w.h}</b><small>${f.filter(x=>x.level!=="ok"||x.text.startsWith("товар ")||x.text.startsWith("текст ")||x.text.startsWith("строки ")).map(x=>h(x.text)).join(" · ")||"без замечаний"}</small></li>`;}).join("");
      return `<div class="pv-a-frame"><span class="slide-index">${String(i+1).padStart(2,"0")}</span><b>${h(def.title)}</b><ul>${cells}</ul></div>`;
    }).join("");
    /* The two checks the task names, in fixed windows, wherever the frame sits in the order. */
    const pos=id=>all.indexOf(id);
    const fixed=[];
    const inside=all.find(id=>ctx.def(id).role==="inside"),comp=all.find(id=>ctx.def(id).role==="composition");
    if(inside){
      const i=pos(inside),d=windowsFor({channel:"site",device:"desktop"},i)[0],m=windowsFor({channel:"site",device:"mobile"},i)[0],t=windowsFor({channel:"app"},i)[2];
      fixed.push({title:`«${ctx.def(inside).title}»`,items:[["Desktop · "+d.label,d],["Mobile · "+m.label,m],["Приложение · "+t.label,t]].map(([l,w])=>({label:`${l} ${w.w} × ${w.h}`,f:inspect(ctx.def(inside),ms[inside],w)}))});
    }
    if(comp){
      const i=pos(comp),m=windowsFor({channel:"site",device:"mobile"},i);
      fixed.push({title:`«${ctx.def(comp).title}»`,items:[["Mobile · "+m[0].label,m[0]],["Mobile · "+m[1].label,m[1]]].map(([l,w])=>({label:`${l} ${w.w} × ${w.h}`,f:inspect(ctx.def(comp),ms[comp],w)}))});
    }
    const fixedHTML=fixed.map(g=>`<div class="pv-a-frame"><b>${h(g.title)}</b><ul>${g.items.map(x=>`<li class="pv-a-${worst(x.f)}"><b>${h(x.label)}</b><small>${x.f.map(y=>h(y.text)).join(" · ")}</small></li>`).join("")}</ul></div>`).join("");
    return `<p class="micro">Квадратный кадр 1200 × 1200 в окне сайта: обложка и слайды 3 : 2 заполняются по ширине, сверху и снизу срезается по 1/6. Раскрытый просмотр показывает кадр целиком. Размеры — в CSS px реального экрана. Порог: от 12 px читается, 10–12 мелко, меньше 10 не читается.</p>
      <h4 class="pv-a-h">Сейчас · ${h(devLabel(p))}</h4>${rows}
      <h4 class="pv-a-h">Контрольные окна</h4>${fixedHTML}`;
  }
  let auditTicket=0;
  async function refreshAudit(ctx){
    const box=document.querySelector("[data-pv-audit]");if(!box)return;
    const t=++auditTicket;
    try{const html=await audit(ctx);if(t===auditTicket&&box.isConnected)box.innerHTML=html;}
    catch(e){if(box.isConnected)box.textContent="Не удалось посчитать проверки: "+(e.message||e);}
  }

  window.VSPreview={ensure,html,mount,audit,refreshAudit,inspect,windowsFor,windowOf,SITE};
})();
