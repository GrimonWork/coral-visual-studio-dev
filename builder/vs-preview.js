/* Coral Visual Studio · buyer preview of the product gallery.
   The same series as the buyer sees it on the site (grid or carousel, expanded view) and in the app
   (card carousel, viewer with thumbnails). Channel, device, series length and the expanded view are
   view state only. The one thing that is stored is the site framing of a frame in 3:2 windows
   (vs.siteCrops), which the studio edits; this module only reads it. */
(function(){
  "use strict";
  const {escape:h}=window.PromoView;

  /* Simulated screens. The layout inside follows the simulated width through container queries,
     so a scaled-down Desktop still lays out as 1440 px. */
  const SITE={
    desktop:{w:1440,h:900,label:"Desktop",size:"1440 × 900",symbol:"desktop"},
    tabletL:{w:1024,h:768,label:"Tablet",size:"1024 × 768",symbol:"tablet"},
    tabletP:{w:834,h:1112,label:"Tablet",size:"834 × 1112",symbol:"tablet"},
    mobile:{w:390,h:844,label:"Mobile",size:"390 × 844",symbol:"mobile"}
  };
  const APP={w:390,h:844};
  let lastAvail=0;
  /* «Тест длины серии»: view only, never stored; every load shows the whole series. */
  let lengthTest=0;

  /* ---------- icons of the storefront and the app (24 × 24, stroke) ---------- */
  const P={
    menu:"M4 7h16M4 12h16M4 17h11",
    search:"M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13Zm4.7-1.8L20 20",
    user:"M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8c.8-3.4 3.6-5.5 7-5.5s6.2 2.1 7 5.5",
    cart:"M3 4h2.2l2.1 10.2a1.5 1.5 0 0 0 1.5 1.2h8.4a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6.1M9.5 20.2h.01M17 20.2h.01",
    share:"M12 15V3.5M8 7.5l4-4 4 4M5.5 11v8.5h13V11",
    heart:"M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10Z",
    close:"M6 6l12 12M18 6 6 18",
    back:"M14.5 5.5 8 12l6.5 6.5",
    prev:"M14.5 5.5 8 12l6.5 6.5",
    next:"M9.5 5.5 16 12l-6.5 6.5",
    chevron:"M9 6l6 6-6 6",
    down:"M6 9l6 6 6-6",
    download:"M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14",
    copy:"M9 9h10v10H9zM5 15V5h10",
    home:"M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z",
    catalog:"M4 7h6M4 12h5M4 17h6M16.5 15a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm2.6-.9L21 16",
    desktop:"M3.5 5h17v11h-17zM9 19.5h6M12 16v3.5",
    tablet:"M6.5 3.5h11v17h-11zM11 17.5h2",
    mobile:"M8 3.5h8v17H8zM11 17.5h2"
  };
  const ic=(n,s=24,cls="")=>`<svg class="pv-ic ${cls}" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;
  const flag=`<span class="pv-flag" aria-hidden="true"><i></i><i></i><i></i></span>`;

  function defaults(){return {channel:"site",device:"desktop",idx:0,lb:null,opener:null,appIdx:0,app:null,appOpener:null,scale:"fit"};}
  function ensure(s){
    s.pv={...defaults(),...(s.pv||{})};
    const p=s.pv;delete p.count;
    if(!SITE[p.device])p.device="desktop";
    if(!["site","app"].includes(p.channel))p.channel="site";
    return p;
  }

  /* ---------- the series as shown: the whole order, or its first N frames during a length test ---------- */
  const total=ctx=>ctx.order().length;
  const shown=ctx=>lengthTest&&lengthTest<total(ctx)?lengthTest:total(ctx);
  const ids=ctx=>ctx.order().slice(0,shown(ctx));
  const clampIdx=(i,n)=>Math.max(0,Math.min(n-1,i|0));
  const plural=n=>n===1?"кадр":n>=2&&n<=4?"кадра":"кадров";

  /* ---------- framing of a square frame in a 3:2 window ---------- */
  /* Fit the product box: its width with side margins, its height within ~78% of the window,
     and a small margin under the product (8% of the window height). A tall package does not fit a
     3:2 part of the square: then the window shows more than the width of the square (w > 1, at most
     the whole height at w = 1.5), centred, and the sides are filled with the colour of the frame edge. */
  function autoCrop(p){
    const side=.04,below=.08,above=.14;
    let w=Math.max(p.width+2*side,p.height/(1-below-above)*1.5);w=Math.min(1.5,Math.max(.5,w));
    /* A hair wider than the square is not worth side fields: take the square width. */
    if(w>1&&w<1.03)w=1;
    const hh=w*2/3,cx=p.x+p.width/2;
    const x=w>1?(1-w)/2:Math.min(1-w,Math.max(0,cx-w/2)),y=Math.min(1-hh,Math.max(0,p.y+p.height+below*hh-hh));
    return {x,y,w};
  }
  function manualCrop(c,p){
    const zoom=Math.min(1.6,Math.max(1,c.zoom||1)),w=1/zoom,hh=w*2/3,cx=p?p.x+p.width/2:.5;
    return {x:Math.min(1-w,Math.max(0,cx-w/2)),y:(Math.min(100,Math.max(0,c.pos??50))/100)*(1-hh),w};
  }
  /* The crop actually applied to a frame in 3:2 site windows, or null for the centre of the square. */
  function cropOf(ctx,id){
    const c=ctx.siteCrop?.(id);if(!c||c.mode==="center")return null;
    const m=ctx.metricsNow?.(id),p=m?.product||null;
    if(c.mode==="auto")return p?autoCrop(p):null;
    if(c.mode==="manual")return manualCrop(c,p);
    return null;
  }
  const centre={x:0,y:1/6,w:1};
  function cropStyle(c){return `width:${(100/c.w).toFixed(3)}%;left:${(-c.x/c.w*100).toFixed(3)}%;top:${(-c.y*1.5/c.w*100).toFixed(3)}%`;}

  /* ---------- picture helpers ---------- */
  const photo=(ctx,id,size)=>ctx.pic(id,size,"pv-img");
  /* A frame in a 3:2 window of the site: the site framing if one is set, otherwise the square cover-fitted. */
  function wide(ctx,id){
    const c=cropOf(ctx,id);
    if(!c)return photo(ctx,id,1200);
    /* The window shows a part of the frame enlarged: the master size keeps the labels sharp. */
    /* Wider than the square: fill the sides with the colour of the frame edges (plain studio background). */
    const edge=c.w>1?ctx.edge?.(id):null,fill=edge?` style="background:linear-gradient(90deg,${h(edge[0])} 50%,${h(edge[1])} 50%)"`:"";
    return `<span class="pv-crop${c.w>1?" pv-crop-fit":""}" data-crop="${h(id)}"${fill}>${ctx.pic(id,2000,"pv-img pv-img-crop").replace("<img ",`<img style="${cropStyle(c)}" `)}</span>`;
  }

  /* ---------- site ---------- */
  function crumbs(ctx){
    const pr=ctx.product(),path=[...pr.path,pr.name];
    return `<nav class="pv-crumbs" aria-label="Хлебные крошки">${path.map((x,i)=>`<span class="${i===path.length-1?"cur":""}">${h(x)}</span>${i<path.length-1?ic("chevron",16,"pv-sep"):""}`).join("")}</nav>`;
  }
  function header(){
    return `<header class="pv-hdr"><span class="pv-burger">${ic("menu")}</span><b class="pv-logo">coralclub</b>
      <span class="pv-hdr-nav"><span>Продукты ${ic("down",16)}</span><span>Мероприятия</span><span>Акции</span></span>
      <span class="pv-search pv-search-top"><span>Найти</span>${ic("search",20)}</span>
      <span class="pv-city">${flag}<span class="pv-wide-only">Москва ${ic("down",16)}</span></span>
      <span class="pv-login"><span class="pv-wide-only">Войти</span>${ic("user")}</span>
      <span class="pv-cart-ico">${ic("cart")}</span></header>
      <div class="pv-search pv-search-row"><span>Найти</span>${ic("search",20)}</div>`;
  }
  function info(ctx){
    const pr=ctx.product();
    return `<div class="pv-info">
      <span class="pv-share-row">${ic("share",18)}Поделиться</span>
      <h1>${h(pr.name)}</h1>
      <p class="pv-sku">${pr.sku?`#${h(pr.sku)}${pr.alt?", "+h(pr.alt):""} ${ic("copy",16)}`:`<span class="pv-nosku">Артикул не указан</span>`}<span class="pv-share-inline">${ic("share",16)}Поделиться</span></p>
      <p class="pv-line"><b>Форма выпуска:</b> ${h(pr.pack)}</p>
      <div class="pv-prices"><div class="pv-price"><span>Клубная цена</span><b>— ₽</b><i></i></div><div class="pv-price on"><span>Обычная цена</span><b>— ₽</b><i></i></div></div>
      <div class="pv-buy"><span class="pv-qty"><span>−</span><b>1</b><span>+</span></span><span class="pv-cart" aria-disabled="true">${ic("cart",22)}В корзину</span></div>
    </div>`;
  }
  function siteView(ctx,p){
    const list=ids(ctx),n=list.length,d=SITE[p.device],idx=clampIdx(p.idx,n);
    const open=(i,cls,body)=>`<button type="button" class="pv-open ${cls}" data-pv-open="${i}" data-frame="${list[i]}" aria-label="Открыть изображение ${i+1} из ${n}">${body}</button>`;
    const grid=`<div class="pv-grid">${list.map((id,i)=>i===0?open(i,"pv-cover",wide(ctx,id)):open(i,"pv-tile",photo(ctx,id,1200))).join("")}</div>`;
    const car=`<div class="pv-car"><div class="pv-track" tabindex="0" role="region" aria-roledescription="карусель" aria-label="Фото товара">${list.map((id,i)=>`<div class="pv-slide">${open(i,"pv-slide-open",wide(ctx,id))}</div>`).join("")}</div>
      ${n>1?`<div class="pv-dots" role="group" aria-label="Выбор изображения">${list.map((id,i)=>`<button type="button" data-pv="dot" data-v="${i}" aria-label="Изображение ${i+1} из ${n}" aria-current="${i===idx}"></button>`).join("")}</div>`:""}</div>`;
    return `<div class="pv-screen pv-site" style="width:${d.w}px;height:${d.h}px" data-w="${d.w}" data-h="${d.h}">
      <div class="pv-page"${p.lb!=null?` inert`:""}>${header()}${crumbs(ctx)}
        <div class="pv-product"><div class="pv-gal">${grid}${car}</div>${info(ctx)}</div>
      </div>${p.lb!=null?lightbox(ctx,p,list):""}</div>`;
  }
  function lightbox(ctx,p,list){
    const n=list.length,i=clampIdx(p.lb,n),id=list[i];
    return `<div class="pv-lb" role="dialog" aria-modal="true" aria-label="Просмотр изображений · ${i+1} из ${n}">
      <div class="pv-lb-top"><button type="button" class="pv-lb-btn" data-pv="download" data-v="${i}" aria-label="Скачать">${ic("download",22)}</button>
        <span class="pv-lb-name">${h(ctx.file(id,i))}</span>
        <button type="button" class="pv-lb-btn" data-pv="lb-close" aria-label="Закрыть">${ic("close",22)}</button></div>
      <div class="pv-lb-stage">${n>1?`<button type="button" class="pv-round pv-lb-prev" data-pv="lb-go" data-v="${i-1}" aria-label="Предыдущее изображение" ${i===0?"disabled":""}>${ic("prev",20)}</button>`:""}
        <div class="pv-lb-img" data-pv-swipe="lb">${photo(ctx,id,1200)}</div>
        ${n>1?`<button type="button" class="pv-round pv-lb-next" data-pv="lb-go" data-v="${i+1}" aria-label="Следующее изображение" ${i===n-1?"disabled":""}>${ic("next",20)}</button>`:""}</div>
      ${n>1?`<div class="pv-dots pv-lb-dots" role="group" aria-label="Выбор изображения">${list.map((x,k)=>`<button type="button" data-pv="lb-go" data-v="${k}" aria-label="Изображение ${k+1} из ${n}" aria-current="${k===i}"></button>`).join("")}</div>`:""}
    </div>`;
  }

  /* ---------- app (after the recording: card at 00:02, viewer at 00:07) ---------- */
  const NAV=[["Главная","home"],["Каталог","catalog"],["Корзина","cart"],["Избранное","heart"],["Профиль","user"]];
  function tabbar(){return `<nav class="pv-tabbar" aria-label="Нижнее меню приложения">${NAV.map(([t,s],i)=>`<span class="${i===0?"on":""}">${ic(s,24)}<small>${t}</small></span>`).join("")}</nav>`;}
  function statusBar(){return `<div class="pv-status"><b>9:41</b><span class="pv-island" aria-hidden="true"></span><span class="pv-sys" aria-hidden="true"><i class="sig"></i><i class="wifi"></i><i class="bat"></i></span></div>`;}
  function appView(ctx,p){
    const list=ids(ctx),n=list.length,idx=clampIdx(p.appIdx,n),pr=ctx.product();
    return `<div class="pv-screen pv-app" style="width:${APP.w}px;height:${APP.h}px" data-w="${APP.w}" data-h="${APP.h}">
      ${statusBar()}
      <div class="pv-app-body"${p.app!=null?" inert":""}>
        <div class="pv-app-top" aria-hidden="true"><span class="pv-chip pv-chip-round">${ic("back",22)}</span><span class="pv-chip">${ic("share",22)}${ic("heart",22)}</span></div>
        <div class="pv-app-car"><div class="pv-track" tabindex="0" role="region" aria-roledescription="карусель" aria-label="Фото товара">${list.map((id,i)=>`<div class="pv-slide"><button type="button" class="pv-open" data-pv-open="${i}" data-frame="${id}" aria-label="Открыть фото ${i+1} из ${n}">${photo(ctx,id,1200)}</button></div>`).join("")}</div>
          ${n>1?`<div class="pv-app-dots" aria-hidden="true">${list.map((id,i)=>`<i aria-current="${i===idx}"></i>`).join("")}</div>`:""}</div>
        <div class="pv-app-info"><h1>${h(pr.name)}</h1><p class="pv-sku">${pr.sku?`# ${h(pr.sku)}${pr.alt?", "+h(pr.alt):""}`:`<span class="pv-nosku">Артикул не указан</span>`}</p><p class="pv-line"><b>Форма выпуска:</b> ${h(pr.pack)}</p></div>
      </div>
      <div class="pv-app-cta"${p.app!=null?" hidden":""}><span class="pv-app-cart" aria-disabled="true">${ic("cart",24)}Добавить в корзину</span></div>
      ${p.app!=null?viewer(ctx,p,list):""}
      ${tabbar()}
    </div>`;
  }
  function viewer(ctx,p,list){
    const n=list.length;
    return `<div class="pv-viewer" role="dialog" aria-modal="true" aria-label="Фото товара">
      <div class="pv-viewer-top"><span class="pv-chip"><button type="button" data-pv="app-share" aria-label="Поделиться">${ic("share",22)}</button><button type="button" data-pv="app-close" aria-label="Закрыть">${ic("close",22)}</button></span></div>
      <div class="pv-viewer-big"><div class="pv-track" tabindex="0" role="region" aria-roledescription="карусель" aria-label="Фото крупно" data-track="viewer">${list.map((id,k)=>`<div class="pv-slide" aria-label="Фото ${k+1} из ${n}">${photo(ctx,id,1200)}</div>`).join("")}</div></div>
      ${n>1?`<div class="pv-thumbs" role="group" aria-label="Миниатюры">${list.map((id,k)=>`<button type="button" data-pv="app-thumb" data-v="${k}" data-frame="${id}" aria-label="Фото ${k+1} из ${n}" aria-current="${k===clampIdx(p.app,n)}">${ctx.pic(id,240,"pv-img")}</button>`).join("")}</div>`:""}
      <p class="pv-share-note" hidden>Системное окно «Поделиться» в прототип не входит.</p>
    </div>`;
  }

  /* ---------- whole preview: screen, then the preview parameters outside it ---------- */
  const seg=(key,items,cur,label)=>`<div class="segment pv-seg" role="group" aria-label="${h(label)}">${items.map(([v,text,extra=""])=>
    `<button type="button" class="plain" data-pv="${key}" data-v="${h(v)}" aria-pressed="${String(v)===String(cur)}" ${extra}>${text}</button>`).join("")}</div>`;
  function toolbar(p){
    const dev=Object.entries(SITE).map(([k,d])=>[k,`${ic(d.symbol,15)}${d.label} <small>${d.w}</small>`,`title="${h(d.label+" · "+d.size)}"`]);
    return `<div class="pv-tools">
      ${seg("channel",[["site","Сайт"],["app","Приложение"]],p.channel,"Канал")}
      ${p.channel==="site"?seg("device",dev,p.device,"Устройство"):`<span class="pv-fixed">${ic("mobile",15)} Телефон 390 × 844</span>`}
    </div>`;
  }
  function params(ctx,p){
    const n=total(ctx),opts=[[0,`Вся серия · ${n}`],...[3,1].filter(c=>c<n).map(c=>[c,`${c} ${plural(c)}`])];
    const cur=lengthTest&&lengthTest<n?lengthTest:0;
    return `<section class="pv-params" aria-label="Параметры предпросмотра"><h4>Параметры предпросмотра</h4>
      <div class="pv-param"><span class="pv-param-label">Тест длины серии</span>${seg("length",opts,cur,"Тест длины серии")}
        <small>${cur?`Показаны первые ${cur} ${plural(cur)} из ${n}. Серия, порядок и статусы не меняются.`:"Показана вся серия в текущем порядке. 3 и 1 кадр — проверка навигации, только в превью."}</small></div>
      <div class="pv-param"><span class="pv-param-label">Масштаб</span>${seg("scale",[["fit","По ширине"],["1:1","1:1"]],p.scale,"Масштаб")}</div>
      <p class="pv-mock-note">${h(source(ctx))} ${p.channel==="app"
        ?"Кнопка «Добавить в корзину», «Избранное» и нижнее меню в прототипе не работают, системное окно «Поделиться» не открывается."
        :`Цены условные («— ₽»), корзина, поиск, меню и выбор города не работают.${ctx.product().pathConfirmed?"":" Категория в хлебных крошках не подтверждена каталогом — уточнить."}`}</p>
    </section>`;
  }
  function source(ctx){const pr=ctx.product();return pr.source||`Название и данные — артикул ${pr.sku}.`;}
  function scaleFor(p,avail){
    const d=p.channel==="app"?APP:SITE[p.device];
    if(p.scale==="1:1")return 1;
    const tall=Math.max(560,(typeof innerHeight==="number"?innerHeight:900)-150);
    return Math.min(1,(avail||lastAvail||860)/d.w,tall/d.h);
  }
  function caption(ctx,p){
    const n=ids(ctx).length;
    if(p.channel==="app")return `Приложение · телефон ${APP.w} × ${APP.h} · фото ${APP.w} × ${APP.w} · ${n} ${plural(n)}`;
    const d=SITE[p.device],w=d.w;
    const lay=w>=1280?"сетка: обложка 708 × 472 и плитки 352 × 352":w>=960?"сетка: обложка 500 × 333 и плитки 248 × 248":`карусель ${w} × ${Math.round(w*2/3)}`;
    return `Сайт · ${d.label} ${d.size} · ${lay} · ${n} ${plural(n)}`;
  }
  function view(ctx,p){
    const d=p.channel==="app"?APP:SITE[p.device],s=scaleFor(p);
    return `${toolbar(p)}<div class="pv-view${p.scale==="1:1"?" pv-actual":""}"><div class="pv-holder" style="--s:${s};width:${Math.round(d.w*s)}px;height:${Math.round(d.h*s)}px">
      ${p.channel==="app"?appView(ctx,p):siteView(ctx,p)}</div></div>
      <p class="micro pv-caption"><span data-pv-caption>${h(caption(ctx,p))}</span> · <span data-pv-scale>масштаб ${Math.round(s*100)}%</span></p>${params(ctx,p)}`;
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
      length:v=>{const p=ensure(ctx.st());lengthTest=Number(v)||0;const n=shown(ctx);p.idx=clampIdx(p.idx,n);p.appIdx=clampIdx(p.appIdx,n);p.lb=null;p.app=null;}
    };
    function openAt(i){
      const p=ensure(ctx.st());
      if(p.channel==="app"){p.app=i;p.appOpener=i;paint(el,ctx,".pv-viewer [data-pv='app-close']");}
      else {p.lb=i;p.opener=i;paint(el,ctx,".pv-lb [data-pv='lb-close']");}
    }
    function lbGo(i){
      const p=ensure(ctx.st()),n=ids(ctx).length;if(i<0||i>=n)return;
      const a=document.activeElement,keep=a?.dataset?.pv==="lb-go"&&a.closest(".pv-lb-stage")?`.pv-lb-stage [aria-label="${a.getAttribute("aria-label")}"]`:null;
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
        case "dot":{const t=b.closest(".pv-car")?.querySelector(".pv-track");if(t){setTrack(t,Number(v),true);markIndex(el,ctx,t,Number(v));}return;}
        case "lb-go":lbGo(Number(v));return;
        case "lb-close":closeLb();return;
        case "download":ctx.download(ids(ctx)[Number(v)],Number(v));return;
        case "app-close":closeViewer();return;
        case "app-share":{const note=el.querySelector(".pv-share-note");if(note){note.hidden=false;clearTimeout(note._t);note._t=setTimeout(()=>note.hidden=true,2600);}return;}
        case "app-thumb":{const t=el.querySelector("[data-track=viewer]"),i=Number(v);if(t){setTrack(t,i,true);markIndex(el,ctx,t,i);}return;}
      }
    });
    el.addEventListener("keydown",e=>{
      const p=ensure(ctx.st()),n=ids(ctx).length;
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
      }else if(d.sw&&Math.abs(dx)>40){const p=ensure(ctx.st());lbGo(clampIdx(p.lb+(dx<0?1:-1),ids(ctx).length));}
    });
  }

  /* ================= checks by window (designer checks) ================= */
  /* A square frame shown in a w × h window. Cover fills the window (a 3:2 window shows the middle
     2/3 of the square unless the frame has its own site framing); contain fits the whole frame. */
  function windowOf(w,h,fitMode,crop){
    if(crop&&fitMode==="cover"){const side=w/crop.w;return {w,h,side,x0:crop.x,x1:crop.x+crop.w,y0:crop.y,y1:crop.y+crop.w*h/w,crop:true};}
    const side=fitMode==="contain"?Math.min(w,h):Math.max(w,h);
    const vy=Math.min(1,h/side),vx=Math.min(1,w/side);
    return {w,h,side,y0:(1-vy)/2,y1:(1+vy)/2,x0:(1-vx)/2,x1:(1+vx)/2};
  }
  function lbArea(d){const pad=d.w<600?16:48;return {w:d.w-pad,h:d.h-116};}
  /* Windows where the frame at position i appears on the chosen channel and device. */
  function windowsFor(p,i,crop=null){
    if(p.channel==="app")return [
      {key:"app-card",label:"карточка",fit:"cover",...windowOf(390,390,"cover")},
      {key:"app-view",label:"крупный просмотр",fit:"contain",...windowOf(390,390,"contain")},
      {key:"app-thumb",label:"миниатюра",fit:"cover",thumb:true,...windowOf(64,64,"cover")}];
    const d=SITE[p.device],a=lbArea(d),out=[];
    if(d.w>=1280)out.push(i===0?{key:"cover",label:"обложка",fit:"cover",...windowOf(708,472,"cover",crop)}:{key:"tile",label:"плитка",fit:"cover",...windowOf(352,352,"cover")});
    else if(d.w>=960)out.push(i===0?{key:"cover",label:"обложка",fit:"cover",...windowOf(500,333,"cover",crop)}:{key:"tile",label:"плитка",fit:"cover",...windowOf(248,248,"cover")});
    else out.push({key:"slide",label:"слайд карусели",fit:"cover",...windowOf(d.w,Math.round(d.w*2/3),"cover",crop)});
    out.push({key:"lb",label:"раскрытый просмотр",fit:"contain",...windowOf(a.w,a.h,"contain")});
    return out;
  }
  const span=(a0,a1,b0,b1)=>Math.max(0,Math.min(a1,b1)-Math.max(a0,b0));
  const readLevel=px=>px>=12?"ok":px>=10?"warn":"error";
  const readWord=px=>px>=12?"читается":px>=10?"мелко":"не читается";
  const px=n=>(Math.floor(n*10)/10).toLocaleString("ru");
  /* Product visibility in a window: share visible, height and the margin under it, in CSS px. */
  function productFit(p,win){
    const vis=span(p.y,p.y+p.height,win.y0,win.y1)/p.height*span(p.x,p.x+p.width,win.x0,win.x1)/p.width;
    return {share:vis,height:p.height*win.side,below:(win.y1-(p.y+p.height))*win.side,above:(p.y-win.y0)*win.side};
  }
  /* Findings for one frame in one window. Sizes are CSS px at the real size of the screen. */
  function inspect(def,m,win){
    const out=[],k=win.side/1200,add=(level,text)=>out.push({level,text});
    if(!m||m.error||m.missing){add("warn",m?.missing?"нет данных для кадра":"нет метрик кадра");return out;}
    const p=m.product;
    if(p){
      const f=productFit(p,win);
      if(f.share<.985)add(f.share<.85?"error":"warn",`товар обрезан: видно ${Math.round(f.share*100)}% (по высоте ${Math.round(span(p.y,p.y+p.height,win.y0,win.y1)/p.height*100)}%)`);
      else add("ok",`товар виден целиком${win.crop?` · отступ снизу ${Math.round(f.below)} px`:""}`);
      /* A thumbnail is for recognising the frame: the silhouette counts, the name is not expected to be read. */
      if(win.thumb)add(f.height>=28?"ok":"warn",`товар ${Math.round(f.height)} px по высоте · ${f.height>=28?"силуэт узнаётся":"силуэт мелкий"}, название не читается`);
      else add(f.height>=120?"ok":f.height>=48?"warn":"error",`товар ${Math.round(f.height)} px по высоте${f.height<48?" · название на упаковке не различить":f.height<120?" · название мелкое, проверьте глазами":""}`);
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
    if(m.lines){
      /* Text inside a ready-made image: where its first and last lines are, and the height of the last line. */
      const l=m.lines,lk=win.side/(l.h||1200),size=l.lastSize*lk;
      if(l.top<win.y0-.002)add(win.fit==="contain"?"error":"warn",`верх текста за краем окна${win.fit==="contain"?"":" · виден в раскрытом просмотре"}`);
      if(l.bottom>win.y1+.002)add(win.fit==="contain"?"error":"warn",`последняя строка за краем окна${win.fit==="contain"?"":" · видна в раскрытом просмотре"}`);
      else add("ok",`последняя строка в окне · запас снизу ${Math.round((win.y1-l.bottom)*win.side)} px`);
      add(readLevel(size),`последняя строка ${px(size)} px · ${readWord(size)}`);
      return out;
    }
    if(def.text==="embedded")add("info","текст внутри изображения — размер проверяется глазами");
    return out;
  }
  function devLabel(p){return p.channel==="app"?"Приложение":`${SITE[p.device].label} ${SITE[p.device].size}`;}
  function worst(list){return list.some(x=>x.level==="error")?"error":list.some(x=>x.level==="warn")?"warn":"ok";}
  async function audit(ctx){
    const p=ensure(ctx.st()),list=ids(ctx),all=ctx.order();
    const ms=Object.fromEntries(await Promise.all(all.map(async id=>[id,await ctx.metrics(id)])));
    const crop=id=>cropOf(ctx,id);
    const rows=list.map((id,i)=>{
      const def=ctx.def(id),wins=windowsFor(p,i,crop(id));
      const cells=wins.map(w=>{const f=inspect(def,ms[id],w);return `<li class="pv-a-${worst(f)}"><b>${h(w.label)} ${w.w} × ${w.h}${w.crop?" · кадр 3:2":""}</b><small>${f.filter(x=>x.level!=="ok"||/^(товар|текст|строки|последняя)/.test(x.text)).map(x=>h(x.text)).join(" · ")||"без замечаний"}</small></li>`;}).join("");
      return `<div class="pv-a-frame"><span class="slide-index">${String(i+1).padStart(2,"0")}</span><b>${h(def.title)}</b><ul>${cells}</ul></div>`;
    }).join("");
    /* Fixed windows the review names, wherever the frame sits in the order. */
    const pos=id=>all.indexOf(id),fixed=[];
    const first=all[0],inside=all.find(id=>ctx.def(id).role==="inside"),comp=all.find(id=>ctx.def(id).role==="composition");
    const groups=[];
    if(first){const w1=windowsFor({channel:"site",device:"desktop"},0,crop(first))[0],w2=windowsFor({channel:"site",device:"tabletL"},0,crop(first))[0];groups.push([first,[["Desktop · "+w1.label,w1],["Tablet 1024 · "+w2.label,w2]]]);}
    if(inside){const i=pos(inside);groups.push([inside,[["Desktop · ",windowsFor({channel:"site",device:"desktop"},i,crop(inside))[0]],["Mobile · ",windowsFor({channel:"site",device:"mobile"},i,crop(inside))[0]],["Приложение · ",windowsFor({channel:"app"},i)[2]]].map(([l,w])=>[l+w.label,w])]);}
    if(comp){const i=pos(comp),m=windowsFor({channel:"site",device:"mobile"},i,crop(comp));groups.push([comp,[["Mobile · "+m[0].label,m[0]],["Mobile · "+m[1].label,m[1]]]]);}
    for(const [id,items] of groups)fixed.push({title:`«${ctx.def(id).title}»`,items:items.map(([l,w])=>({label:`${l} ${w.w} × ${w.h}${w.crop?" · кадр 3:2":""}`,f:inspect(ctx.def(id),ms[id],w)}))});
    const fixedHTML=fixed.map(g=>`<div class="pv-a-frame"><b>${h(g.title)}</b><ul>${g.items.map(x=>`<li class="pv-a-${worst(x.f)}"><b>${h(x.label)}</b><small>${x.f.map(y=>h(y.text)).join(" · ")}</small></li>`).join("")}</ul></div>`).join("");
    return `<p class="micro">Квадратный кадр 1200 × 1200 в окне 3 : 2 без своего кадра показывает середину: сверху и снизу срезается по 1/6. Раскрытый просмотр показывает кадр целиком. Размеры — в CSS px реального экрана. Порог: от 12 px читается, 10–12 мелко, меньше 10 не читается.</p>
      <h4 class="pv-a-h">Сейчас · ${h(devLabel(p))}</h4>${rows}
      <h4 class="pv-a-h">Контрольные окна</h4>${fixedHTML}`;
  }
  let auditTicket=0;
  async function refreshAudit(ctx){
    const box=document.querySelector("[data-pv-audit]");if(!box)return;
    const t=++auditTicket;
    try{const out=await audit(ctx);if(t===auditTicket&&box.isConnected)box.innerHTML=out;}
    catch(e){if(box.isConnected)box.textContent="Не удалось посчитать проверки: "+(e.message||e);}
  }

  window.VSPreview={ensure,html,mount,audit,refreshAudit,inspect,windowsFor,windowOf,productFit,autoCrop,manualCrop,cropOf,centre,SITE,
    lengthTest:()=>lengthTest};
})();
