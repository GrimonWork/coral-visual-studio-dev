/* Coral Visual Studio · interface for the local pilot.
   Catalog preview, product gallery (series and frame), hand-over to Content Manager,
   media library, guidelines, scenes for banners and local export. */
(function(){
  "use strict";
  const D=window.VSData,V=window.VSModel,R=window.VSRender,Z=window.VSZip,M=window.PromoModel;
  const {icon,btn,select,field,toggle,block}=window.StudioControls,{escape:h}=window.PromoView;
  const $=s=>document.querySelector(s);
  let host=null,jobs=[],renderToken=0,exportState=null,liveTimer=0,cropHint="";
  const cache=new Map(),metricsCache=new Map();
  const vs=()=>host.data.vs, ui=()=>host.ui, st=()=>ui().vs;
  const lab=()=>ui().mode==="lab";
  const locale=()=>ui().locale;
  const order=()=>vs().series.order;
  const num=id=>order().indexOf(id)+1;
  const frameTitle=id=>`${num(id)}. ${V.frameDef(id).title}`;
  const kb=n=>(n/1024).toLocaleString("ru",{maximumFractionDigits:0})+" КБ";
  const date=s=>new Date(s).toLocaleString("ru",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
  const chip=(status,prefix="")=>`<span class="vs-chip st-${status}">${prefix}${h(V.STATUS[status]||status)}</span>`;
  const demo=`<span class="vs-demo">Демо</span>`;

  function defaults(){return {screen:"series",frame:"fr-facts",tab:"task",view:"frames",compare:"frame",surface:"grid",catalogView:"draft",card:"2200",role:"art",quality:85,overlays:true,libType:"all",unlock:{},mobileIndex:0};}
  function attach(api){host=api;}
  function ensureUI(u){u.object??="banners";u.vs={...defaults(),...u.vs};if(!V.frameDef(u.vs.frame))u.vs.frame="fr-facts";return u;}

  /* ---------- picture jobs: canvases rendered once per version and cached ---------- */
  function pic(key,make,cls="",alt=""){
    const id=jobs.push({key,make})-1;
    return `<img class="${cls}" data-vs-job="${id}" alt="${h(alt)}" decoding="async">`;
  }
  function runJobs(root,list){
    for(const img of root.querySelectorAll("img[data-vs-job]")){
      const job=list[img.dataset.vsJob];if(!job)continue;
      if(!cache.has(job.key)){
        if(cache.size>240)cache.delete(cache.keys().next().value);
        cache.set(job.key,job.make().then(c=>c.toDataURL("image/jpeg",.9)));
      }
      cache.get(job.key).then(url=>{img.src=url;img.removeAttribute("data-vs-job");},()=>{img.alt="Не удалось построить изображение";img.classList.add("vs-broken");});
    }
  }
  const fkey=(id,size,loc=locale(),extra="")=>`f:${id}:${V.visualHash(vs(),id)}:${V.textHash(vs(),id,loc)}:${loc}:${size}:${extra}`;
  function framePic(id,size,cls="",loc=locale(),options={}){
    return pic(fkey(id,size,loc,JSON.stringify(options)),()=>R.frame(vs(),id,size,loc,options).then(r=>r.canvas),cls,vs().alt[loc]?.[id]||V.frameDef(id).title);
  }
  async function metrics(id,loc=locale()){
    const key=fkey(id,1200,loc,"metrics");
    if(!metricsCache.has(key)){
      if(metricsCache.size>120)metricsCache.delete(metricsCache.keys().next().value);
      metricsCache.set(key,R.frame(vs(),id,1200,loc).then(r=>r.metrics));
    }
    return metricsCache.get(key);
  }
  async function allChecks(loc=locale()){
    const out={};
    for(const id of order())out[id]=R.checks(vs(),id,loc,await metrics(id,loc));
    return out;
  }

  /* ---------- readiness of the series ---------- */
  function readiness(checks,loc=locale()){
    const reasons=[];
    for(const id of order()){
      const def=V.frameDef(id),s=V.frameState(vs(),id,loc);
      for(const c of checks[id]||[])if(c.level==="error")reasons.push({frame:id,text:`${frameTitle(id)}: ${c.text}`});
      if(s.visual.status!=="approved")reasons.push({frame:id,text:`${frameTitle(id)}: визуал — ${V.STATUS[s.visual.status]}`});
      if(!["approved","none"].includes(s.text.status))reasons.push({frame:id,text:`${frameTitle(id)}: ${def.text==="data"?"данные состава":"текст "+loc.toUpperCase()} — ${V.STATUS[s.text.status]}`});
    }
    const set=V.decisionState(vs(),"series:"+vs().series.id,"set",V.seriesHash(vs()));
    if(set.status!=="approved")reasons.push({frame:null,text:`Комплект и порядок кадров — ${V.STATUS[set.status]}`});
    return {reasons,ready:!reasons.length,set};
  }

  /* ---------- header area: objects, library, rules ---------- */
  function objectNames(){return lab()?{banners:"Баннеры",gallery:"Галерея товара",catalog:"Каталог"}:{banners:"Промобаннеры",gallery:"Галереи товаров",catalog:"Каталог"};}
  function headingHTML(){
    const names=objectNames(),o=ui().object;
    const title=o==="banners"?"Promo Banner Builder":o==="gallery"?"Галерея товара · 2200":"Превью каталога · 2200";
    return `<div><div class="breadcrumbs">Интернет-магазин <span>/</span> Инструменты <span>/</span> Coral Visual Studio · пилот</div><h1>${title}</h1></div>
      <div class="vs-heading-actions"><nav class="segment vs-objects" aria-label="Объект работы">${Object.entries(names).map(([k,v])=>btn("object",v,{value:k,pressed:o===k})).join("")}</nav>
      ${btn("vs-library","Медиатека",{symbol:"folder",cls:"plain source-button"})}${btn("vs-guides","Правила",{symbol:"book",cls:"plain source-button"})}${o==="banners"?btn("sources","Источники",{symbol:"book",cls:"plain source-button"}):""}</div>`;
  }

  /* ---------- main render ---------- */
  function render(){
    const token=++renderToken;
    const root=$("#vs-root");
    if(ui().object==="catalog")return renderCatalog(root,token);
    return renderGallery(root,token);
  }
  function shell(head,stage,meta,ribbon,inspector){
    return `<div class="workspace-grid"><div class="workspace-main"><section class="panel preview" aria-label="Предпросмотр">${head}<div class="vs-canvas" id="vs-stage">${stage}</div><div class="vs-meta">${meta}</div></section>
      <section class="panel" id="vs-ribbon" aria-label="Лента объектов">${ribbon}</section></div><aside class="panel" id="vs-inspector" aria-label="Параметры">${inspector}</aside></div>`;
  }
  function commit(root,html,token){
    if(token!==renderToken)return false;
    const list=jobs;jobs=[];
    const active=document.activeElement,activeKey=active&&root.contains(active)?(active.dataset.bind?`[data-bind="${CSS.escape(active.dataset.bind)}"]`:active.dataset.action?`[data-action="${CSS.escape(active.dataset.action)}"]${active.dataset.value!==undefined?`[data-value="${CSS.escape(active.dataset.value)}"]`:""}`:""):"";
    root.innerHTML=html;runJobs(root,list);
    if(activeKey)root.querySelector(activeKey)?.focus({preventScroll:true});
    afterRender(root);
    return true;
  }
  function afterRender(root){
    const strip=root.querySelector(".vs-phone-strip");
    if(strip){
      strip.scrollLeft=st().mobileIndex*strip.clientWidth;
      strip.addEventListener("scroll",()=>{const i=Math.round(strip.scrollLeft/strip.clientWidth);if(i!==st().mobileIndex){st().mobileIndex=i;root.querySelectorAll(".vs-dots i").forEach((d,k)=>d.classList.toggle("on",k===i));root.querySelectorAll(".vs-phone-thumbs button").forEach((b,k)=>b.setAttribute("aria-pressed",String(k===i)));}},{passive:true});
    }
  }

  /* ================= CATALOG ================= */
  const neighborSettings=id=>vs().catalog.neighbors[id]||{zoom:1};
  function cardPic(id,size,view){
    if(id==="2200"){
      const accepted=V.acceptedPackshot(vs());
      if(view==="accepted"){
        if(!accepted)return `<div class="vs-card-empty" style="--s:${size}px">Нет принятой версии</div>`;
        return pic(`pack:${V.hash(accepted)}:${size}`,()=>R.packshot(vs(),size*2,accepted).then(r=>r.canvas),"vs-card-img","Корал-Майн Сильвер");
      }
      return pic(`pack:${V.catalogHash(vs())}:${size}`,()=>R.packshot(vs(),size*2).then(r=>r.canvas),"vs-card-img","Корал-Майн Сильвер");
    }
    const n=D.neighbors.find(x=>x.id===id),s=neighborSettings(id);
    return pic(`nb:${id}:${s.zoom}:${size}`,()=>R.catalogNeighbor(n,size*2,s).then(r=>r.canvas),"vs-card-img",n.name);
  }
  function productCard(id,size,view,surface){
    const sel=st().card===id,is=id==="2200",n=D.neighbors.find(x=>x.id===id);
    const name=is?D.product.name.ru:n.name,line=is?D.product.pack.ru:"Демо-товар";
    if(surface==="search")return `<button type="button" class="vs-search-row" data-action="vs-card" data-value="${id}" aria-pressed="${sel}"><span class="vs-thumb" style="--s:${size}px">${cardPic(id,size,view)}</span><span><b>${h(name)}</b><small>${h(line)}${is?"":" · "}${is?"":demo}</small></span></button>`;
    return `<button type="button" class="vs-pcard ${sel?"sel":""}" data-action="vs-card" data-value="${id}" aria-pressed="${sel}" style="--s:${size}px"><span class="vs-pimg">${cardPic(id,size,view)}${is?"":demo}<i class="vs-fav" aria-hidden="true">♡</i></span><span class="vs-pname">${h(name)}</span><span class="vs-pline">${h(line)}</span><span class="vs-price">— ₽ <small>цена из каталога</small></span></button>`;
  }
  function catalogGrid(view){
    const surface=D.placements["catalog-card"].surfaces[st().surface],ids=["demo-assimilator","demo-chlorella","2200","demo-omega","demo-para","demo-pure","demo-skin","demo-advanced"];
    const list=st().surface==="search"?ids.slice(1,5):st().surface==="reco"?ids.slice(0,5):ids;
    return `<div class="vs-shelf s-${st().surface}" style="--cols:${surface.columns};--s:${surface.size}px">${list.map(id=>productCard(id,surface.size,view,st().surface)).join("")}</div>`;
  }
  async function renderCatalog(root,token){
    const surfaces=D.placements["catalog-card"].surfaces;
    const head=`<div class="panel-head"><div class="head-label"><span class="live-dot"></span><h2>Превью каталога</h2><span class="count">Демо-подборка</span></div>
      <div class="head-actions"><div class="segment">${Object.entries(surfaces).map(([k,s])=>btn("vs-surface",s.label.replace(" · Desktop","").replace("Каталог · ",""),{value:k,pressed:st().surface===k})).join("")}</div></div></div>`;
    const views={draft:"Черновик",accepted:"Принятая",diff:"Было / Стало"};
    const tools=`<div class="stage-tools"><div class="segment">${Object.entries(views).map(([k,v])=>btn("vs-catview",v,{value:k,pressed:st().catalogView===k})).join("")}</div><span class="micro">${h(surfaces[st().surface].label)} · карточка ${surfaces[st().surface].size} px · соседние товары помечены «Демо»</span></div>`;
    let stage;
    if(st().catalogView==="diff")stage=`<div class="vs-diff"><div><h3>Было · принятая версия</h3>${catalogGrid("accepted")}</div><div><h3>Стало · черновик</h3>${catalogGrid("draft")}</div></div>`;
    else stage=catalogGrid(st().catalogView);
    const card=st().card,meta=`<span class="micro">${card==="2200"?"Корал-Майн Сильвер · сцена связана с кадром 1 галереи":"Демо-карточка · изменения касаются только её"}</span>`;
    const ribbon=`<div class="panel-head"><div class="head-label"><h2>Товары группы</h2><span class="count">8</span></div><span class="micro">Пилот на одном артикуле. Массовые изменения — после появления реальных артикулов</span></div>
      <div class="slide-list">${["2200",...D.neighbors.map(n=>n.id)].map(id=>{const n=D.neighbors.find(x=>x.id===id);return `<button class="slide-card" data-action="vs-card" data-value="${id}" aria-pressed="${card===id}"><span class="vs-mini">${cardPic(id,56,"draft")}</span><span class="card-info"><b>${h(n?n.name:D.product.name.ru)}</b><small>${n?"Демо":"Артикул 2200"}</small></span></button>`;}).join("")}</div>`;
    const inspector=card==="2200"?await packInspector(token):neighborInspector(card);
    if(inspector===null)return;
    commit(root,shell(head,tools+stage,meta,ribbon,inspector),token);
  }
  async function packInspector(token){
    const p=vs().packshot,ver=V.version(vs(),p.source),last=V.latest(vs(),p.source.asset);
    const res=await R.packshot(vs(),1200);if(token!==renderToken)return null;
    const checks=R.checks(vs(),"fr-pack",locale(),res.metrics).filter(c=>c.id!=="alt");
    const dec=V.decisionState(vs(),"catalog:2200","visual",V.catalogHash(vs()));
    const pct=(label,key,min,max)=>`<div class="range-control"><span>${label}<output>${Math.round(p[key]*100)}%</output></span><input type="range" min="${min}" max="${max}" step="1" value="${Math.round(p[key]*100)}" data-bind="vs.pack.${key}" aria-label="${label}"></div>`;
    const box=p.box||{x:0,y:0,width:1,height:1};
    const boxField=(k,label)=>`<label class="field"><span>${label}</span><input type="number" min="0" max="100" step="0.5" value="${+(box[k]*100).toFixed(1)}" data-bind="vs.box.${k}"></label>`;
    return `<div class="panel-head inspector-head"><div class="head-label">${icon("grid",19)}<h2>Карточка 2200</h2></div>${chip(dec.status)}</div><div class="inspector-body">
      ${block("Исходник",`<div class="vs-src">${pic("src:"+ver.id+":"+(ver.src||""),()=>R.load(ver.src).then(i=>{const c=document.createElement("canvas");c.width=120;c.height=120;c.getContext("2d").drawImage(i,0,0,120,120);return c;}),"vs-src-img")}<div><b>${h(V.assetDef(p.source.asset).label)}</b><small>Версия ${h(ver.id)} · ${ver.width} × ${ver.height} px</small>${demo}</div></div>
        ${last.id!==ver.id?`<p class="vs-alert">${icon("alert",15)} Источник обновлён: доступна ${h(last.id)}. Принятая карточка не меняется до явного применения.</p>${btn("vs-apply-version","Применить "+last.id+" к черновику",{value:"packshot",cls:"outline",symbol:"reset"})}`:""}
        <p class="micro">Сцена общая с кадром 1 галереи «Упаковка». Изменение шаблона потребует повторной проверки обоих.</p>`)}
      ${block("Шаблон предметной фотографии",`<p class="micro">Пробные настройки ${h(D.placements["catalog-card"].version)}. Сверить с макетами каталога.</p>`+pct("Высота упаковки","height",40,90)+pct("Опорная линия снизу","baseline",0,30)+pct("Боковые поля","side",0,25)+pct("Контактная тень","shadow",0,100)+field("Фон","vs.pack.background",p.background,{type:"color"}))}
      ${block("Границы товара",`<p class="micro">${p.box?"Уточнены вручную":"Автоматически по вырезке без прозрачных полей и тени"}. Доли файла, 0–100%.</p><div class="two-fields">${boxField("x","X")}${boxField("y","Y")}${boxField("width","Ширина")}${boxField("height","Высота")}</div>`+(p.box?btn("vs-box-reset","Вернуть автоматические границы",{cls:"small-link",symbol:"reset"}):""))}
      ${block("Проверки",checksList(checks))}
      ${block("Решение",decisionBox("catalog:2200","visual",V.catalogHash(vs()),"",dec,"Принять для каталога"))}
    </div>`;
  }
  function neighborInspector(id){
    const n=D.neighbors.find(x=>x.id===id),s=neighborSettings(id);
    return `<div class="panel-head inspector-head"><div class="head-label">${icon("grid",19)}<h2>${h(n.name)}</h2></div>${demo}</div><div class="inspector-body">
      ${block("Демо-карточка",`<p class="form-note">Фото из библиотеки баннеров. Не приведено к шаблону каталога и служит соседом для сравнения масштаба.</p>`)}
      ${block("Кадр карточки",`<div class="range-control"><span>Масштаб<output>${Math.round(s.zoom*100)}%</output></span><input type="range" min="60" max="160" step="5" value="${Math.round(s.zoom*100)}" data-bind="vs.neighbor.zoom" aria-label="Масштаб демо-карточки"></div><p class="micro">Изменение касается только этой карточки. Соседи и артикул 2200 остаются прежними.</p>`+(vs().catalog.neighbors[id]?btn("vs-neighbor-reset","Вернуть настройки",{cls:"small-link",symbol:"reset"}):""))}
    </div>`;
  }

  /* ================= GALLERY ================= */
  async function renderGallery(root,token){
    const checks=await allChecks();if(token!==renderToken)return;
    const s=st(),f=s.frame;
    const head=`<div class="panel-head"><div class="head-label"><span class="live-dot"></span><h2>${s.screen==="series"?"Серия":"Кадр "+h(frameTitle(f))}</h2><span class="count">${h(D.product.name.ru)} · ${h(D.product.pack.ru)}</span></div>
      <div class="head-actions"><div class="segment">${btn("vs-screen","Серия",{value:"series",pressed:s.screen==="series"})}${btn("vs-screen","Кадр",{value:"frame",pressed:s.screen==="frame"})}</div>
      <label class="locale-pick">${icon("globe",15)}${select("ui.locale",Object.fromEntries(Object.keys(M.LANGUAGES).map(k=>[k,k.toUpperCase()])),locale(),"Язык")}</label>
      ${lab()?"":`<label class="locale-pick vs-role">${icon("check",15)}${select("vs.role",Object.fromEntries(Object.entries(D.roles).map(([k,v])=>[k,v+" · демо"])),s.role,"Демо-роль")}</label>`}</div></div>`;
    const stage=s.screen==="series"?seriesStage(checks):await frameStage(f,checks[f],token);
    if(stage===null)return;
    const ribbon=`<div class="panel-head"><div class="head-label"><h2>Кадры серии</h2><span class="count">${order().length}</span></div><span class="micro">Шаблон «PDP · 5 кадров» · ${h(vs().series.guideVersion)}</span></div>
      <div class="slide-list">${order().map(id=>{const st2=V.frameState(vs(),id,locale()),err=(checks[id]||[]).some(c=>c.level==="error");
        return `<button class="slide-card" data-action="vs-frame" data-value="${id}" aria-pressed="${s.screen==="frame"&&s.frame===id}"><span class="slide-index">${String(num(id)).padStart(2,"0")}</span><span class="vs-mini">${framePic(id,120)}</span><span class="card-info"><b>${h(V.frameDef(id).title)}</b><small>${dot(st2.visual.status)} визуал ${dot(st2.text.status)} текст${err?` <em class="vs-err">ошибка</em>`:""}</small></span></button>`;}).join("")}</div>`;
    const inspector=s.screen==="series"?seriesInspector(checks):frameInspector(f,checks[f]);
    const meta=`<span class="micro">${s.screen==="series"?`Данные ${h(D.product.dataVersion)} · правила PDP ${h(D.placements["pdp-gallery"].version)}`:`Кадр ${h(f)} · визуал ${V.visualHash(vs(),f)} · текст ${V.textHash(vs(),f,locale())||"—"}`}</span>${s.screen==="frame"?stepper(f):""}`;
    commit(root,shell(head,stage,meta,ribbon,inspector),token);
  }
  const dot=s=>`<i class="vs-dot st-${s}" title="${h(V.STATUS[s])}"></i>`;
  function stepper(f){
    const i=order().indexOf(f);
    return `<div class="stepper">${btn("vs-frame","",{value:order()[(i-1+order().length)%order().length],cls:"icon-button",symbol:"prev",title:"Предыдущий кадр"})}<span class="mono">${String(i+1).padStart(2,"0")} <em>/</em> ${String(order().length).padStart(2,"0")}</span>${btn("vs-frame","",{value:order()[(i+1)%order().length],cls:"icon-button",symbol:"next",title:"Следующий кадр"})}</div>`;
  }

  /* ----- series screen ----- */
  function seriesStage(checks){
    const s=st(),views={frames:"Кадры",desktop:"PDP Desktop",mobile:"PDP Mobile 360"};
    const tools=`<div class="stage-tools"><div class="segment">${Object.entries(views).map(([k,v])=>btn("vs-view",v,{value:k,pressed:s.view===k})).join("")}</div><span class="micro">Язык ${locale().toUpperCase()}</span></div>`;
    if(s.view==="mobile")return tools+mobileSeries();
    if(s.view==="desktop")return tools+desktopSeries();
    return tools+`<div class="vs-series">${order().map((id,i)=>{const def=V.frameDef(id),state=V.frameState(vs(),id,locale()),err=(checks[id]||[]).filter(c=>c.level==="error").length;
      return `<article class="vs-fcard"><button type="button" class="vs-fimg" data-action="vs-frame" data-value="${id}" aria-label="Открыть кадр ${h(def.title)}">${framePic(id,360)}<span class="slide-index">${String(i+1).padStart(2,"0")}</span></button>
        <div class="vs-fbody"><b>${h(def.title)}</b><small>${h(def.goal)}</small><div class="vs-chips">${chip(state.visual.status,"Визуал: ")}${chip(state.text.status,def.text==="data"?"Данные: ":"Текст: ")}${err?`<span class="vs-chip st-missing">Ошибок: ${err}</span>`:`<span class="vs-chip st-approved">Проверки ✓</span>`}</div>
        <div class="vs-order">${btn("vs-move","",{value:id+":-1",cls:"icon-button",symbol:"prev",title:"Сдвинуть раньше",disabled:i===0})}${btn("vs-move","",{value:id+":1",cls:"icon-button",symbol:"next",title:"Сдвинуть позже",disabled:i===order().length-1})}${btn("vs-frame","Открыть",{value:id,cls:"small-link"})}</div></div></article>`;}).join("")}</div>`;
  }
  function mobileSeries(){
    const s=st(),idx=Math.min(s.mobileIndex,order().length-1);
    return `<div class="vs-phone-wrap"><div class="vs-phone" style="width:${D.placements["pdp-gallery"].mobileCard}px"><div class="vs-phone-bar"><span>‹</span><b>coral club</b><span>♡</span></div>
      <div class="vs-phone-strip" tabindex="0" aria-label="Листание серии">${order().map(id=>`<div class="vs-phone-slide">${framePic(id,720)}</div>`).join("")}</div>
      <div class="vs-dots">${order().map((id,i)=>`<i class="${i===idx?"on":""}"></i>`).join("")}</div>
      <div class="vs-phone-thumbs">${order().map((id,i)=>`<button type="button" data-action="vs-mobile-go" data-value="${i}" aria-pressed="${i===idx}" aria-label="Кадр ${i+1}">${framePic(id,120)}</button>`).join("")}</div>
      <div class="vs-phone-info"><b>${h(D.product.name.ru)}</b><small>${h(D.product.pack.ru)} · Артикул 2200</small><span class="vs-price">— ₽ <small>цена из каталога</small></span></div></div>
      <p class="micro vs-phone-note">Карточка ${D.placements["pdp-gallery"].mobileCard} CSS px · реальная зона изображения ${D.placements["pdp-gallery"].mobileCard} × ${D.placements["pdp-gallery"].mobileCard} px · листайте пальцем, стрелками или миниатюрами</p></div>`;
  }
  function desktopSeries(){
    const s=st(),cur=order()[Math.min(s.mobileIndex,order().length-1)];
    return `<div class="vs-pdp"><div class="vs-pdp-thumbs">${order().map((id,i)=>`<button type="button" data-action="vs-mobile-go" data-value="${i}" aria-pressed="${id===cur}">${framePic(id,120)}</button>`).join("")}</div>
      <div class="vs-pdp-main">${framePic(cur,1120)}</div><div class="vs-pdp-info"><small>Артикул 2200</small><h3>${h(D.product.name.ru)}</h3><p>${h(D.product.pack.ru)}</p><span class="vs-price">— ₽</span><span class="vs-fake-btn">В корзину</span><p class="micro">Название, цена и кнопка выводит компонент сайта. В изображении они не повторяются.</p></div></div>`;
  }
  function seriesInspector(checks){
    const r=readiness(checks),ex=exportState,web=D.placements["pdp-gallery"].export.web;
    const rows=order().map(id=>{const s=V.frameState(vs(),id,locale()),err=(checks[id]||[]).filter(c=>c.level==="error").length;
      return `<tr><td><button class="small-link" data-action="vs-frame" data-value="${id}">${h(frameTitle(id))}</button></td><td>${dot(s.visual.status)}</td><td>${dot(s.text.status)}</td><td>${err?`<span class="vs-err">${err}</span>`:"✓"}</td></tr>`;}).join("");
    const reasons=r.reasons.length?`<ul class="vs-reasons">${r.reasons.map(x=>`<li>${x.frame?`<button class="small-link" data-action="vs-goto" data-value="${x.frame}">${h(x.text)}</button>`:h(x.text)}</li>`).join("")}</ul>`:`<p class="vs-ok">${icon("check",15)} Все обязательные кадры готовы, версии совпадают, согласования получены.</p>`;
    const files=ex?.results?`<table class="vs-files"><thead><tr><th>Файл</th><th>Размер</th><th>Вес</th></tr></thead><tbody>${ex.results.map(f=>`<tr class="${f.over?"over":""}"><td>${h(f.name)}</td><td>${f.width}×${f.height}</td><td>${kb(f.bytes)}${f.over?" &gt; 400":""}</td></tr>`).join("")}</tbody></table>${ex.warnings.length?`<ul class="vs-warn">${ex.warnings.map(w=>`<li>${h(w)}</li>`).join("")}</ul>`:""}`:"";
    const set=r.set;
    return `<div class="panel-head inspector-head"><div class="head-label">${icon("stack",19)}<h2>Готовность серии</h2></div>${r.ready?chip("approved"):`<span class="vs-chip st-changes">Блокировок: ${r.reasons.length}</span>`}</div><div class="inspector-body">
      ${block("Статусы · "+locale().toUpperCase(),`<table class="vs-status"><thead><tr><th>Кадр</th><th>Визуал</th><th>Текст</th><th>Ошибки</th></tr></thead><tbody>${rows}</tbody></table>`)}
      ${block("Комплект и порядок",`<p class="micro">Порядок кадров и полнота серии. Решения по содержанию кадров при перестановке сохраняются.</p>`+(lab()?chip(set.status):decisionBox("series:"+vs().series.id,"set",V.seriesHash(vs()),"",set,"Подтвердить комплект")))}
      ${block("Финальная выгрузка",`<p class="micro">Мастер PNG 2000 × 2000 · веб ${web.size} × ${web.size} WebP · лимит 400 КБ на файл. Профиль пилота, согласовать с каталогом.</p>
        <div class="range-control"><span>Качество WebP<output>${st().quality}</output></span><input type="range" min="50" max="95" step="1" value="${st().quality}" data-bind="vs.quality" aria-label="Качество WebP"></div>
        <div class="vs-export-buttons">${btn("vs-check-files",ex?.busy?"Проверка…":"Проверить файлы",{cls:"outline",symbol:"ruler",disabled:!!ex?.busy})}${btn("vs-zip","Скачать ZIP",{cls:"primary",symbol:"down",disabled:!!ex?.busy})}</div>
        ${r.ready?"":`<p class="vs-alert">${icon("alert",15)} Финальный экспорт заблокирован. До готовности не хватает:</p>`}${reasons}${files}`)}
      ${block("Выпуски",vs().releases.length?`<ul class="vs-history">${vs().releases.slice().reverse().map(x=>`<li><b>${h(x.status)}</b> · ${date(x.date)} · ${h(x.locale.toUpperCase())} · ${x.files} файлов<small>${h(x.name)}</small></li>`).join("")}</ul>`:`<p class="micro">Выгрузок пока нет. «Выгружено» ≠ «Опубликовано»: публикацию подтверждает принимающая система.</p>`)}
      ${block("Журнал",`<ul class="vs-history">${vs().log.slice(-8).reverse().map(x=>`<li>${date(x.date)} · ${h(x.text)}</li>`).join("")||"<li>Пока пусто</li>"}</ul>`)}
    </div>`;
  }

  /* ----- frame screen ----- */
  function reference(id){return id==="fr-facts"?"a-ref-claims":id==="fr-comp"?"a-ref-composition":null;}
  async function frameStage(id,checks,token){
    const s=st(),compares={frame:"Кадр",side:"Рядом с эталоном",mobile:"Mobile 360",actual:"1:1"};
    const res=await R.frame(vs(),id,1200,locale());if(token!==renderToken)return null;
    const m=res.metrics;
    const tools=`<div class="stage-tools"><div class="segment">${Object.entries(compares).map(([k,v])=>btn("vs-compare",v,{value:k,pressed:s.compare===k})).join("")}</div>${btn("vs-overlays","Поля и границы",{pressed:s.overlays})}</div>`;
    const overlays=s.overlays?overlayHTML(id,m,checks):"";
    const main=`<figure class="vs-frame-view"><div class="vs-frame-box">${framePic(id,1200,"vs-frame-img")}${overlays}</div><figcaption>${h(variantCaption(id))}</figcaption></figure>`;
    if(s.compare==="side"){
      const ref=reference(id),refVer=ref?V.versions(vs(),ref)[0]:null;
      return tools+`<div class="vs-side">${main}<figure class="vs-frame-view"><div class="vs-frame-box">${refVer?`<img src="${h(refVer.src)}" alt="Эталон" class="vs-frame-img">`:`<div class="vs-noref">Эталон для этого кадра не задан</div>`}</div><figcaption>${refVer?h(V.assetDef(ref).label)+" · "+h(V.assetDef(ref).origin):"—"}</figcaption></figure></div><p class="micro vs-center">Одинаковый масштаб. Эталон показывает композицию и стиль, не данные.</p>`;
    }
    if(s.compare==="mobile")return tools+`<div class="vs-phone-wrap"><div class="vs-phone" style="width:360px"><div class="vs-phone-bar"><span>‹</span><b>coral club</b><span>♡</span></div><div class="vs-phone-slide single">${framePic(id,720)}</div><div class="vs-phone-info"><b>${h(D.product.name.ru)}</b><small>Кадр ${num(id)} из ${order().length}</small></div></div><p class="micro vs-phone-note">Кадр в карточке 360 CSS px: проверьте читаемость пунктов на телефоне.</p></div>`;
    if(s.compare==="actual")return tools+`<div class="vs-actual">${framePic(id,1200,"vs-actual-img")}</div><p class="micro vs-center">Просмотр 1:1 · веб-версия 1200 × 1200 px. Мастер 2000 px строится при выгрузке.</p>`;
    return tools+main;
  }
  function variantCaption(id){
    if(id==="fr-facts"){const v=D.factVariants.find(x=>x.id===vs().frames[id].variant);return `Черновик · ${v.label} · ${v.origin}`;}
    if(id==="fr-pack")return "Шаблон предметной фотографии · общий со сценой каталога";
    if(id==="fr-comp")return vs().productState.composition==="connected"?"Таблица из данных "+D.product.dataVersion:"Источник состава не подключён";
    const src=vs().frames[id].source;return `Импорт · ${V.assetDef(src.asset).label} · ${src.version}`;
  }
  function overlayHTML(id,m,checks){
    const pct=v=>(v*100).toFixed(3)+"%";
    let out="";
    if(id==="fr-facts"&&vs().rules.pdpTest){const g=D.placements["pdp-gallery"].text.margin;out+=`<i class="vs-guide" style="left:${pct(g)};top:${pct(g)};right:${pct(g)};bottom:${pct(g)}"></i>`;}
    if(m.product)out+=`<i class="vs-obox product" style="left:${pct(m.product.x)};top:${pct(m.product.y)};width:${pct(m.product.width)};height:${pct(m.product.height)}" data-label="упаковка"></i>`;
    if(m.text){const t=m.text,bad=(checks||[]).find(c=>c.id==="margin-left"&&c.level==="error");
      out+=`<i class="vs-obox text ${bad?"bad":""}" style="left:${pct(t.left/1200)};top:${pct(t.top/1200)};width:${pct((t.right-t.left)/1200)};height:${pct((t.bottom-t.top)/1200)}" data-label="текст"></i>`;
      if(bad)out+=`<span class="vs-fix" style="left:${pct(t.left/1200)};top:${pct(t.bottom/1200)}">← ${Math.round(bad.fix)} px · ${h(bad.text.split(". ").pop())}</span>`;}
    return `<div class="vs-overlays" aria-hidden="true">${out}</div>`;
  }
  function frameInspector(id,checks){
    const s=st(),tabs={task:"Задание",variants:"Варианты",layers:"Слои и текст",checks:"Проверки"};
    const state=V.frameState(vs(),id,locale());
    const body=s.tab==="task"?taskTab(id):s.tab==="variants"?variantsTab(id):s.tab==="layers"?layersTab(id,state):checksTab(id,checks,state);
    return `<div class="panel-head inspector-head"><div class="head-label">${icon(lab()?"lab":"image",19)}<h2>${h(frameTitle(id))}</h2></div><span class="index-tag">${chip(state.visual.status)}</span></div>
      <div class="inspector-tabs" role="group" aria-label="Раздел кадра">${Object.entries(tabs).map(([k,v])=>btn("vs-tab",v,{value:k,pressed:s.tab===k})).join("")}</div><div class="inspector-body">${body}</div>`;
  }
  function sourceRow(ref,label){
    const def=V.assetDef(ref.asset),ver=V.version(vs(),ref),last=V.latest(vs(),ref.asset);
    return `<div class="vs-srcrow"><b>${h(label)}</b><small>${h(def.label)} · ${h(ref.version)} · ${ver?ver.width+" × "+ver.height+" px":"нет файла"}</small><small>${h(def.origin)}</small>${last.id!==ref.version?`<span class="vs-chip st-recheck">Источник обновлён: ${h(last.id)}</span>`:""}</div>`;
  }
  function taskTab(id){
    const def=V.frameDef(id),f=vs().frames[id];
    const sources=[];
    if(def.method==="template")sources.push(sourceRow(vs().packshot.source,"Упаковка"));
    if(def.method==="import")sources.push(sourceRow(f.source,"Импорт"));
    if(def.method==="layers"){const v=D.factVariants.find(x=>x.id===f.variant);sources.push(sourceRow({asset:v.asset,version:"v1"},"Фон"));if(v.kind==="layers")sources.push(sourceRow(f.pack,"Слой упаковки"));}
    const ref=reference(id);if(ref)sources.push(sourceRow({asset:ref,version:"v1"},"Эталон"));
    const data=def.method==="table"?block("Данные состава",`<p class="form-note">${h(D.product.dataSource)}</p>`+toggle("Источник состава подключён (демо)","vs.composition",vs().productState.composition==="connected")+`<p class="micro">Выключите, чтобы увидеть статус «Нужны данные» и блокировку выгрузки.</p>`):"";
    return block("Назначение",`<p class="form-note"><b>${h(def.goal)}.</b> ${h(def.check)}</p><p class="micro">Способ: ${({template:"шаблон из исходника",import:"импорт подготовленного кадра",layers:"сборка из слоёв",table:"таблица из данных"})[def.method]} · обязательный кадр · id ${h(id)}</p>`)
      +block("Товар",`<p class="form-note">${h(D.product.name.ru)} · ${h(D.product.pack.ru)}<br>${h(D.product.size)}</p><p class="micro">${h(D.product.frameRule)}</p><p class="micro">Данные ${h(D.product.dataVersion)} · ${h(vs().series.guideVersion)}</p>`)
      +data+block("Источники",sources.join(""))
      +block("Alt-текст · "+locale().toUpperCase(),field("Описание изображения","vs.alt."+id,vs().alt[locale()]?.[id]||"",{multi:true}))
      +(["fr-inside","fr-facts"].includes(id)?block("Использование",`<p class="micro">Сцена без текста PDP подходит для промобаннера: B на Desktop, A/C на Mobile.</p>`+btn("vs-to-banner","Использовать в баннере…",{value:id,cls:"outline",symbol:"layers"})):"");
  }
  function variantsTab(id){
    const f=vs().frames[id];
    if(id!=="fr-facts"){
      if(id==="fr-pack")return block("Варианты",`<p class="form-note">Кадр собирается шаблоном предметной фотографии. Масштаб, опорную линию и тень настройте в превью каталога.</p>`+btn("object","Открыть каталог",{value:"catalog",cls:"outline",symbol:"grid"}));
      if(id==="fr-comp")return block("Варианты",`<p class="form-note">Таблица строится из структурированных данных. Вариантов оформления в пилоте нет.</p>`);
      const list=V.versions(vs(),f.source.asset);
      return block("Версии импорта",list.map(v=>`<div class="vs-variant ${v.id===f.source.version?"sel":""}"><img src="${h(v.src)}" alt=""><span><b>${h(v.id)} · ${v.width} × ${v.height}</b><small>${h(v.note||"")}</small></span>${v.id===f.source.version?`<span class="vs-chip st-approved">В черновике</span>`:btn("vs-import-version","Применить",{value:id+":"+v.id,cls:"outline"})}</div>`).join("")+`<p class="micro">Импорт подготовленных вариантов. Генерация окружения через сервер — следующий этап.</p>`);
    }
    const editable=lab();
    return block("Варианты сцены",`<p class="micro">Одинаковые упаковка, текст, подложка и кадр. Меняется только фон.</p><div class="vs-variants">${D.factVariants.map(v=>{const on=v.id===f.variant;
      const preview={...vs(),frames:{...vs().frames,"fr-facts":{...f,variant:v.id}}};
      return `<div class="vs-variant-card ${on?"sel":""}">${pic(`var:${v.id}:${V.textHash(vs(),id,locale())}:${V.hash(f.pack)}:${f.bgShift}:${f.substrate}:${locale()}`,()=>R.frame(preview,id,360,locale()).then(r=>r.canvas),"","Вариант "+v.label)}<b>${h(v.label)}</b><small>${h(v.origin)}</small>${on?`<span class="vs-chip st-approved">В черновике</span>`:editable?btn("vs-variant","Применить к черновику",{value:v.id,cls:"outline"}):`<span class="micro">Применяет дизайнер в Design Lab</span>`}</div>`;}).join("")}</div>
      <p class="micro">«Применить» меняет черновик. «Утвердить» фиксирует решение о конкретной версии. Генерация окружения через сервер — следующий этап.</p>`);
  }
  function layersTab(id,state){
    const f=vs().frames[id],def=V.frameDef(id),edit=lab();
    if(id==="fr-inside"){
      const c=f.crop;
      return block("Кадр импорта",(edit?rangeInput("Сдвиг по X","vs.inside.x",Math.round(c.x*100),0,100,"%")+rangeInput("Сдвиг по Y","vs.inside.y",Math.round(c.y*100),0,100,"%")+rangeInput("Масштаб","vs.inside.zoom",Math.round(c.zoom*100),100,200,"%"):`<p class="form-note">Кадрирование импорта — в Design Lab.</p>`)+`<p class="micro">Позиция хранится в долях доступного сдвига.</p>`);
    }
    if(def.method!=="layers")return block("Слои",`<p class="form-note">${id==="fr-pack"?"Фон #EFEFEF · контактная тень · упаковка (защищена). Шаблон настраивается в каталоге.":id==="fr-howto"?"Цельный файл: текст встроен в изображение. Изменения — новой версией импорта.":"Таблица строится из данных. Текст редактируется только в источнике данных."}</p>`);
    const variant=D.factVariants.find(v=>v.id===f.variant),t=f.text[locale()];
    const unlocked=st().unlock[id+":"+locale()],textLocked=state.text.status==="approved"&&!unlocked,packLocked=!st().unlock[id+":pack"];
    const order=[["Обязательные элементы","нет для этого размещения",""],["CTA","не используется в галерее",""],["Текст · "+locale().toUpperCase(),textLocked?"утверждён · защищён":"редактируемый слой","text"],["Защитная подложка",f.substrate?"включена":"выключена","sub"],["Упаковка",packLocked?"защищена":"разблокирована","pack"],["Контактная тень","под упаковкой",""],["Предметы и окружение",variant.kind==="whole"?"в цельном снимке":"из фона",""],["Фон",variant.label,"bg"]];
    const layers=`<ol class="vs-layers">${order.map(([n,d,k])=>`<li class="${k?"":"muted"}"><b>${h(n)}</b><small>${h(d)}</small>${k==="pack"||k==="text"&&state.text.status==="approved"?icon(k==="pack"&&packLocked||k==="text"&&textLocked?"info":"edit",14):""}</li>`).join("")}</ol><p class="micro">Сверху вниз. Включены только разрешённые слои.</p>`;
    let text="";
    if(!t){text=`<p class="vs-alert">${icon("alert",15)} Нет текста для ${locale().toUpperCase()}.</p>`+btn("vs-add-text","Создать текст из RU для перевода",{cls:"outline",symbol:"plus"});}
    else if(textLocked)text=`<div class="vs-locked"><p><b>${h(t.title)}</b></p><ul>${t.bullets.map(b=>`<li>${h(b)}</li>`).join("")}</ul></div><p class="micro">Текст ${locale().toUpperCase()} утверждён. Изменение отправит локаль и вёрстку на повторную проверку.</p>`+btn("vs-unlock","Изменить утверждённый текст",{value:id+":"+locale(),cls:"outline",symbol:"edit"});
    else text=(state.text.status==="approved"?`<p class="micro">Текст разблокирован для правки. ${btn("vs-lock","Защитить текст",{value:id+":"+locale(),cls:"small-link",symbol:"check"})}</p>`:"")+field("Заголовок","vs.facts.title",t.title)+t.bullets.map((b,i)=>field("Пункт "+(i+1),"vs.facts.bullet."+i,b,{multi:true})).join("")+(t.bullets.length<5?btn("vs-bullet-add","Добавить пункт",{cls:"small-link",symbol:"plus"}):"")+(t.bullets.length>1?btn("vs-bullet-remove","Убрать последний",{cls:"small-link",symbol:"trash"}):"")
      +`<div class="two-fields">${numberInput("Левое поле, %","vs.facts.x",+(f.textBox.x*100).toFixed(2),0,40,.5)}${numberInput("Верх, %","vs.facts.y",+(f.textBox.y*100).toFixed(2),0,60,.5)}</div>`
      +`<div class="two-fields">${numberInput("Ширина, %","vs.facts.width",+(f.textBox.width*100).toFixed(1),20,80,1)}${numberInput("Заголовок, px","vs.facts.titleSize",f.titleSize,40,110,1)}</div>`+numberInput("Текст, px","vs.facts.bodySize",f.bodySize,24,60,1);
    const bg=edit?rangeInput("Сдвиг фона","vs.facts.bgShift",Math.round(f.bgShift*100),0,100,"%"):"";
    const pack=variant.kind==="layers"?(packLocked?`<p class="micro">Положение упаковки защищено от случайного изменения.</p>`+(edit?btn("vs-unlock","Разблокировать упаковку",{value:id+":pack",cls:"small-link",symbol:"edit"}):""):rangeInput("Упаковка · X","vs.facts.packX",Math.round(f.pack.x*100),20,95,"%")+rangeInput("Упаковка · опора","vs.facts.packY",Math.round(f.pack.y*100),50,98,"%")+rangeInput("Упаковка · высота","vs.facts.packH",Math.round(f.pack.height*100),10,45,"%")+btn("vs-lock","Защитить упаковку",{value:id+":pack",cls:"small-link",symbol:"check"})):"";
    return block("Порядок слоёв",layers)+block("Текст · "+locale().toUpperCase(),text)+block("Подложка и фон",toggle("Защитная подложка под текстом","vs.facts.substrate",f.substrate)+bg+(edit?"":`<p class="micro">Фон и положение упаковки меняет дизайнер в Design Lab.</p>`))+(variant.kind==="layers"?block("Упаковка",pack):"");
  }
  function rangeInput(label,bind,value,min,max,unit){return `<div class="range-control"><span>${h(label)}<output>${value}${unit}</output></span><input type="range" min="${min}" max="${max}" step="1" value="${value}" data-bind="${bind}" aria-label="${h(label)}"></div>`;}
  function numberInput(label,bind,value,min,max,step){return `<label class="field"><span>${h(label)}</span><input type="number" min="${min}" max="${max}" step="${step}" value="${value}" data-bind="${bind}"></label>`;}
  function checksList(list){
    const order={error:0,warn:1,manual:2,info:3,ok:4},labels={error:"Ошибка",warn:"Внимание",manual:"Вручную",info:"Справка",ok:"Пройдено"};
    return `<ul class="vs-checks">${list.slice().sort((a,b)=>order[a.level]-order[b.level]).map(c=>`<li class="lv-${c.level}"><span>${labels[c.level]}</span>${h(c.text)}</li>`).join("")}</ul>`;
  }
  function checksTab(id,checks,state){
    const def=V.frameDef(id),obj="frame:"+id;
    const text=def.text==="none"?`<p class="micro">Текст для этого кадра не требуется правилами размещения.</p>`:state.text.status==="missing"?`<p class="vs-alert">${icon("alert",15)} Нужны данные: источник состава не подключён.</p>`:state.text.status==="untranslated"?`<p class="vs-alert">${icon("alert",15)} Нет текста для ${locale().toUpperCase()}.</p>`
      :decisionBox(obj,def.text==="data"?"data":"text",V.textHash(vs(),id,locale()),locale(),state.text,def.text==="data"?"Подтвердить данные":"Утвердить текст "+locale().toUpperCase());
    const history=vs().decisions.filter(d=>d.object===obj).slice().reverse().map(d=>`<li><b>${h(V.STATUS[d.status])}</b> · ${h(d.kind==="visual"?"визуал":d.kind==="data"?"данные":"текст "+d.locale.toUpperCase())} · ${h(d.author)} · ${date(d.date)} · версия ${h(d.hash)}${d.comment?`<small>«${h(d.comment)}»</small>`:""}</li>`).join("");
    return block("Автоматические проверки",checksList(checks||[]))
      +block("Визуал",decisionBox(obj,"visual",V.visualHash(vs(),id),"",state.visual,"Утвердить визуал"))
      +block(def.text==="data"?"Данные":"Текст · "+locale().toUpperCase(),text)
      +block("История решений",history?`<ul class="vs-history">${history}</ul>`:`<p class="micro">Решений пока нет.</p>`);
  }
  function decisionBox(object,kind,hashValue,loc,state,approveLabel){
    const d=state.decision,prev=state.previous;
    const info=state.status==="recheck"?`<p class="vs-alert">${icon("alert",15)} Изменено после решения от ${date(d.date)} (версия ${h(d.hash)} → ${h(hashValue)}). Нужна повторная проверка.</p>`:d?`<p class="micro">${h(d.author)} · ${date(d.date)} · версия ${h(d.hash)}${d.comment?` · «${h(d.comment)}»`:""}</p>`:"";
    const prevInfo=prev&&state.status==="recheck"?`<p class="micro">Последняя утверждённая версия ${h(prev.hash)} остаётся в истории.</p>`:"";
    if(lab())return `${chip(state.status)}${info}${prevInfo}<p class="micro">Решения принимаются в Content Manager.</p>${btn("mode","Открыть в Content Manager",{value:"cm",cls:"small-link",symbol:"layers"})}`;
    const value=[object,kind,hashValue,loc].join("|");
    return `${chip(state.status)}${info}${prevInfo}<label class="field"><span>Комментарий · ${h(D.roles[st().role])} (демо)</span><textarea rows="2" id="vs-comment-${h(kind)}" aria-label="Комментарий к решению" placeholder="Что исправить или почему утверждено"></textarea></label>
      <div class="vs-decide">${btn("vs-approve",approveLabel,{value,cls:"primary",symbol:"check",disabled:state.status==="approved"})}${btn("vs-changes","На доработку",{value,cls:"outline"})}</div>`;
  }

  /* ================= DIALOGS: library, guidelines, scene picker ================= */
  function library(){
    const type=st().libType,list=D.assets.filter(a=>type==="all"||a.type===type);
    const all=V.usages(vs(),host.data);
    const cards=list.map(a=>{
      const vers=V.versions(vs(),a.id),last=vers.at(-1),uses=all.filter(u=>u.asset===a.id);
      const usesHTML=uses.length?`<ul class="vs-uses">${uses.map(u=>`<li><span>${h(u.where.label)}</span><span class="mono">${h(u.version)}</span>${u.version!==last.id&&u.where.kind!=="reference"?`<span class="vs-chip st-recheck">Источник обновлён</span>${btn("vs-apply-usage","Применить "+last.id,{value:[u.where.kind,u.where.id,u.layer||"",a.id].join("|"),cls:"small-link"})}`:""}</li>`).join("")}</ul>`:`<p class="micro">Не используется</p>`;
      const pending=uses.filter(u=>u.version!==last.id&&u.where.kind!=="reference");
      const versionsHTML=`<ul class="vs-versions">${vers.map(v=>`<li class="${v.id===last.id?"latest":""}"><b>${h(v.id)}</b> ${v.width} × ${v.height} · ${h(v.author||"")} · ${h(v.created?.slice(0,10)||"")}<small>${h(v.note||"")}</small></li>`).join("")}</ul>`;
      const box=last.productBox?`<p class="micro">Область товара x ${last.productBox.x.toFixed(2)} · y ${last.productBox.y.toFixed(2)} · ${last.productBox.width.toFixed(2)} × ${last.productBox.height.toFixed(2)}</p>`:"";
      const actions=a.type==="source"?`<div class="vs-lib-actions"><label class="outline file-pick">${icon("upload",15)} Загрузить новую версию<input type="file" data-vs-upload="${h(a.id)}" accept="image/png,image/jpeg,image/webp"></label>${vers.some(v=>v.id==="v2")?"":btn("vs-demo-v2","Демо: новая упаковка v2",{cls:"outline",symbol:"plus"})}</div>`:"";
      const compatible=a.type==="scene"&&a.id!=="a-howto"?`<details class="vs-compat"><summary>Использовать в…</summary><ul><li>B на Desktop — квадратный фотоблок ✓</li><li>A/C на Mobile — вертикальный фрагмент ✓</li><li>A/C на Desktop — ${(last.width/last.height)>2?"✓":"квадрат: нужен широкий кадр или расширение фона"}</li><li>Превью каталога — только чистое предметное фото</li></ul></details>`:"";
      return `<article class="vs-asset"><img src="${h(last.src)}" alt=""><div><div class="vs-asset-head"><b>${h(a.label)}</b>${a.origin.startsWith("Демо")||a.rights.startsWith("Демо")?demo:""}</div>
        <p class="micro">${h(a.kind)} · артикул ${h(a.sku.join(", ")||"—")} · ${h(a.rights)}</p><p class="micro">${h(a.origin)}</p>${a.note?`<p class="vs-alert small">${icon("info",14)} ${h(a.note)}</p>`:""}
        <h4>Версии</h4>${versionsHTML}${box}<h4>Где используется</h4>${usesHTML}${pending.length>1?btn("vs-apply-all","Применить "+last.id+" ко всем черновикам ("+pending.length+")",{value:a.id,cls:"outline"}):""}${actions}${compatible}</div></article>`;
    }).join("");
    host.dialog("Медиатека",`<div class="gallery-tools"><span>${select("vs.libType",{all:"Все типы",source:"Исходники",scene:"Сцены",background:"Фоны",reference:"Эталоны"},type,"Тип материала")}</span><span>Артикул 2200 · ${D.assets.length} материалов</span></div>
      <p class="gallery-note">Новая версия не меняет принятые материалы. Каждое использование переходит на неё только после явного «Применить».</p><div class="vs-library">${cards}</div>`,true);
  }
  function guidelines(){
    host.dialog("Правила и эталоны",`<p class="dialog-intro">Версии правил, применимые к пилоту. Это пробные пороги, не производственные правила.</p>
      ${D.guides.map(g=>`<div class="vs-guide-row"><div><b>${h(g.title)}</b> <span class="mono micro">${h(g.version)}</span><p class="form-note">${h(g.rule)}</p><p class="micro">${h(g.source)}</p></div></div>`).join("")}
      ${toggle("Тестовое правило PDP: поля 10%, пункты, кегли","vs.pdpTest",vs().rules.pdpTest)}
      <h4 class="vs-h4">Места размещения</h4><ul class="vs-history">${Object.values(D.placements).map(p=>`<li><b>${h(p.id)}</b> · версия ${h(p.version)} · ${h(p.owner)}<small>${h(p.checked||p.note||"")}</small></li>`).join("")}</ul>`,true);
  }
  function scenePicker(){
    const r=host.selected();
    if(!r){host.toast("Выберите баннер.");return;}
    const items=order().map(id=>{
      const def=V.frameDef(id),allowed=["fr-inside","fr-facts","fr-pack"].includes(id),state=V.frameState(vs(),id,"ru");
      const why=id==="fr-howto"?"Кадр инструкции исключён из промобаннера по умолчанию":id==="fr-comp"?"Таблица состава исключена из промобаннера":id==="fr-pack"?"Предметное фото для каталога. Для баннера лучше сцена 2 или 3":"";
      return `<div class="vs-scene ${allowed?"":"off"}">${framePic(id,360,"","ru",{text:false,substrate:false})}<div><b>${h(frameTitle(id))}</b><small>Без текста PDP · визуал: ${h(V.STATUS[state.visual.status])}</small>${why?`<small>${h(why)}</small>`:""}${allowed?btn("vs-use-scene","Использовать",{value:id,cls:id==="fr-pack"?"outline":"primary"}):""}</div></div>`;
    }).join("");
    const list=jobs;jobs=[];
    host.dialog("Из галереи товара · 2200",`<p class="dialog-intro">Сцена попадает в баннер без текста галереи. Оффер, CTA и маркировка остаются полями баннера «${h(r.name)}».</p><div class="vs-scenes">${items}</div><p class="form-note">После выбора: B на Desktop, A на Mobile. Tablet наследует общую композицию — проверьте её и промежуточную ширину.</p>`,true);
    runJobs($("#dialog"),list);
  }

  /* ---------- scene → banner asset with per-device variants ---------- */
  async function applyScene(frameId,record=host.selected()){
    const sq=await R.scene(vs(),frameId,1200),vert=R.vertical(sq.canvas,sq.product),wide=R.wide(sq.canvas,sq.product);
    const key="vs-scene-"+frameId+"-"+V.visualHash(vs(),frameId);
    const toBlob=(c,q=.9)=>new Promise(ok=>c.toBlob(ok,"image/jpeg",q));
    const entries=[["square",sq],["mobileCover",vert],["desktopCover",wide]];
    const stored={};
    for(const [name,item] of entries){
      const blob=await toBlob(item.canvas),blobId=key+"/"+name;
      await V.putBlob(blobId,blob);
      stored[name]={src:await V.urlFor(blobId),blobId,width:item.canvas.width,height:item.canvas.height,product:item.product,extended:!!item.extended};
    }
    host.data.uploads[key]={label:`2200 · сцена кадра «${V.frameDef(frameId).title}»`,...stored.square,ready:false,locale:"",node:null,
      alt:vs().alt.ru[frameId]||"",vs:{series:vs().series.id,frame:frameId,hash:V.visualHash(vs(),frameId),created:new Date().toISOString(),noText:true},
      variants:{desktopSplit:stored.square,mobileSplit:stored.square,mobileCover:stored.mobileCover,desktopCover:stored.desktopCover}};
    record.common.photo=key;
    delete record.common.crop;
    for(const d of Object.keys(record.overrides)){delete record.overrides[d].photo;delete record.overrides[d].crop;}
    record.overrides.desktop.preset="B";
    if(M.layout(record,"mobile").preset==="B")record.overrides.mobile.preset="A";
    if(!record.copy.ru.alt)record.copy.ru.alt=vs().alt.ru[frameId]||"";
    V.log(vs(),`Сцена кадра «${V.frameDef(frameId).title}» (${V.visualHash(vs(),frameId)}) назначена баннеру «${record.name}»`);
    return key;
  }
  /* Notes for the banner preview: where the scene came from and how the package fits each window. */
  function bannerNotes(article,record,ui){
    const key=M.layout(record,ui.device).photo,upload=host.data.uploads[key];
    if(!upload?.vs)return [];
    const notes=[`Сцена из галереи · кадр «${V.frameDef(upload.vs.frame)?.title}» · версия ${upload.vs.hash} · без текста PDP`];
    if(V.visualHash(vs(),upload.vs.frame)!==upload.vs.hash)notes.push(`Источник обновлён: кадр «${V.frameDef(upload.vs.frame).title}» изменён после выбора. Баннер показывает прежнюю версию до «Применить новую версию».`);
    const img=article.querySelector(".creative-img"),slot=article.querySelector(".split-photo,.media-window");
    if(!img||!slot||!img.naturalWidth)return notes;
    const variant=Object.values(upload.variants||{}).find(v=>v.src===img.getAttribute("src"))||upload;
    if(variant.extended)notes.push("Desktop A/C: широкая версия с расширением фона. Отдельная версия, требует визуальной проверки.");
    const p=variant.product;if(!p)return notes;
    const scale=article.getBoundingClientRect().width/article.offsetWidth;
    const sr=slot.getBoundingClientRect(),ir=img.getBoundingClientRect();
    const W=img.naturalWidth,H=img.naturalHeight,ew=img.offsetWidth,eh=img.offsetHeight;
    const cs=getComputedStyle(img),fit=cs.objectFit==="contain"?Math.min(ew/W,eh/H):Math.max(ew/W,eh/H);
    const [fx,fy]=cs.objectPosition.split(" ").map(v=>parseFloat(v)/100);
    const zoom=parseFloat((cs.transform.match(/matrix\(([^,]+)/)||[])[1])||1;
    const cw=W*fit,ch=H*fit,ox=(ew-cw)*fx,oy=(eh-ch)*fy;
    const tx=v=>fx*ew+(v-fx*ew)*zoom,ty=v=>fy*eh+(v-fy*eh)*zoom;
    const base={x:(ir.left-sr.left)/scale-(ew*(zoom-1)*fx),y:(ir.top-sr.top)/scale-(eh*(zoom-1)*fy)};
    const px={x:base.x+tx(ox+p.x*cw),y:base.y+ty(oy+p.y*ch)},pr={x:base.x+tx(ox+(p.x+p.width)*cw),y:base.y+ty(oy+(p.y+p.height)*ch)};
    const sw=sr.width/scale,sh=sr.height/scale;
    const vis=Math.max(0,Math.min(pr.x,sw)-Math.max(px.x,0))*Math.max(0,Math.min(pr.y,sh)-Math.max(px.y,0));
    const area=(pr.x-px.x)*(pr.y-px.y),share=area>0?vis/area:0;
    const device=M.DEVICES[ui.device].name;
    notes.push(share>.97?`${device} ${ui.width} px: упаковка видна полностью`:`${device} ${ui.width} px: упаковка видна на ${Math.round(share*100)}%. Сдвиньте кадр или выберите B`);
    const offer=article.querySelector(".offer");
    if(offer){const o=offer.getBoundingClientRect(),ab=article.getBoundingClientRect();
      const ax=(sr.left-ab.left)/scale,ay=(sr.top-ab.top)/scale;
      const ob={x:(o.left-ab.left)/scale,y:(o.top-ab.top)/scale,r:(o.right-ab.left)/scale,b:(o.bottom-ab.top)/scale};
      const inter=Math.max(0,Math.min(ob.r,ax+pr.x)-Math.max(ob.x,ax+px.x))*Math.max(0,Math.min(ob.b,ay+pr.y)-Math.max(ob.y,ay+px.y));
      if(area>0&&inter/area>.05)notes.push(`Оффер перекрывает упаковку на ${Math.round(inter/area*100)}%. Сдвиньте кадр или смените позицию текста`);}
    return notes;
  }
  function regionsFor(img){
    const src=img.getAttribute("src");
    for(const upload of Object.values(host.data.uploads)){if(!upload.vs)continue;
      for(const v of [upload,...Object.values(upload.variants||{})])if(v.src===src&&v.product)return [["упаковка",v.product.x,v.product.y,v.product.width,v.product.height]];}
    return null;
  }

  /* ================= EXPORT ================= */
  const blobOf=(c,type,q)=>new Promise((ok,fail)=>c.toBlob(b=>b?ok(b):fail(new Error("Браузер не смог закодировать "+type)),type,q));
  async function encode(loc){
    const web=D.placements["pdp-gallery"].export.web,master=D.placements["pdp-gallery"].export.master,q=st().quality/100;
    const files=[],results=[],warnings=[],frames=[];
    const checks=await allChecks(loc);
    for(const [i,id] of order().entries()){
      const n=String(i+1).padStart(2,"0"),slug=V.frameDef(id).role;
      const m=await R.frame(vs(),id,master.size,loc),w=await R.frame(vs(),id,web.size,loc);
      const pm=await blobOf(m.canvas,"image/png"),pw=await blobOf(w.canvas,"image/webp",q);
      const realM=await createImageBitmap(pm),realW=await createImageBitmap(pw);
      const names={master:`master/${n}_${slug}_2200_${loc}.png`,web:`web/${n}_${slug}_2200_${loc}.webp`};
      files.push({name:names.master,data:new Uint8Array(await pm.arrayBuffer())},{name:names.web,data:new Uint8Array(await pw.arrayBuffer())});
      results.push({name:names.master,width:realM.width,height:realM.height,bytes:pm.size,over:false},{name:names.web,width:realW.width,height:realW.height,bytes:pw.size,over:pw.size>web.limit});
      if(pw.size>web.limit)warnings.push(`${n} ${V.frameDef(id).title}: ${kb(pw.size)} при лимите 400 КБ. Уменьшите качество и проверьте снова.`);
      const up=checks[id].find(c=>c.id==="upscale");if(up)warnings.push(`${n} ${V.frameDef(id).title}: ${up.text}`);
      const s=V.frameState(vs(),id,loc);
      frames.push({order:i+1,frameId:id,role:slug,title:V.frameDef(id).title,alt:vs().alt[loc]?.[id]||"",
        files:{master:{name:names.master,format:"PNG",width:realM.width,height:realM.height,bytes:pm.size},web:{name:names.web,format:"WebP",quality:st().quality,width:realW.width,height:realW.height,bytes:pw.size}},
        sources:sourcesOf(id),visualVersion:V.visualHash(vs(),id),textVersion:V.textHash(vs(),id,loc)||null,
        checks:checks[id].map(c=>({level:c.level,text:c.text})),
        approvals:{visual:approval(s.visual),text:s.text.status==="none"?{status:"not-required"}:approval(s.text)}});
      realM.close();realW.close();
    }
    return {files,results,warnings,frames};
  }
  function approval(state){const d=state.decision;return {status:state.status,author:d?.author||null,date:d?.date||null,version:d?.hash||null,comment:d?.comment||null};}
  function sourcesOf(id){
    const def=V.frameDef(id),f=vs().frames[id],refs=[];
    if(def.method==="template")refs.push(vs().packshot.source);
    if(def.method==="import")refs.push(f.source);
    if(def.method==="layers"){const v=D.factVariants.find(x=>x.id===f.variant);refs.push({asset:v.asset,version:"v1"});if(v.kind==="layers")refs.push(f.pack);}
    if(def.method==="table")refs.push({asset:"product-data",version:D.product.dataVersion});
    return refs.map(r=>{const a=V.assetDef(r.asset);return {asset:r.asset,version:r.version,label:a?.label||"Данные продукта",origin:a?.origin||D.product.dataSource,demo:true};});
  }
  async function checkFiles(){
    exportState={busy:true};render();
    try{const out=await encode(locale());exportState={results:out.results,warnings:out.warnings};}
    catch(e){exportState=null;host.toast(e.message);}
    render();
  }
  async function downloadZip(){
    const checks=await allChecks(),r=readiness(checks);
    if(!r.ready){exportState={...(exportState||{}),blocked:true};render();host.toast(`Финальный экспорт заблокирован: ${r.reasons.length} причин. Список — в панели «Готовность серии».`);return;}
    exportState={busy:true};render();
    try{
      const loc=locale(),out=await encode(loc);
      exportState={results:out.results,warnings:out.warnings};
      if(out.results.some(f=>f.over)){render();host.toast("Веб-файл превышает 400 КБ. Уменьшите качество WebP и повторите.");return;}
      const set=r.set.decision;
      const manifest={sku:"2200",product:D.product.name[loc]||D.product.name.ru,locale:loc,market:host.ui.country||"RU",generated:new Date().toISOString(),
        tool:"Coral Visual Studio · локальный пилот",demo:true,note:"Демоданные и демо-роли. Не для публикации без сверки с владельцем данных.",
        series:{id:vs().series.id,template:vs().series.template,guideVersion:vs().series.guideVersion,order:order()},
        dataVersion:D.product.dataVersion,rules:{pdp:D.placements["pdp-gallery"].version,catalog:D.placements["catalog-card"].version,pdpTestRule:vs().rules.pdpTest},
        export:{master:{format:"PNG",size:2000},web:{format:"WebP",size:1200,quality:st().quality,limitBytes:D.placements["pdp-gallery"].export.web.limit}},
        approval:{set:{status:"approved",author:set.author,date:set.date,version:set.hash}},frames:out.frames};
      const files=[...out.files,{name:"manifest.json",data:new TextEncoder().encode(JSON.stringify(manifest,null,2))}];
      const blob=Z.zip(files),name=`coral-2200-gallery-${loc}-${new Date().toISOString().slice(0,10)}.zip`;
      const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
      vs().releases.push({id:"rel-"+Date.now().toString(36),date:new Date().toISOString(),locale:loc,files:files.length,name,status:"Выгружено",bytes:blob.size,versions:Object.fromEntries(order().map(id=>[id,V.visualHash(vs(),id)]))});
      V.log(vs(),`Выгружен ZIP ${name} · ${files.length} файлов`);
      host.mark();render();host.toast("ZIP сохранён. Статус «Выгружено» — не «Опубликовано».");
    }catch(e){exportState=null;render();host.toast(e.message||"Не удалось собрать ZIP.");}
  }

  /* ================= ACTIONS AND BINDINGS ================= */
  function mutate(){metricsCache.clear();host.mark();render();}
  function applyVersion(kind,id,layer,asset){
    const last=V.latest(vs(),asset).id;
    if(kind==="catalog"||(kind==="frame"&&id==="fr-pack"))vs().packshot.source={asset,version:last};
    else if(kind==="frame"&&layer==="pack")vs().frames[id].pack={...vs().frames[id].pack,asset,version:last};
    else if(kind==="frame")vs().frames[id].source={asset,version:last};
    else if(kind==="banner"){const r=host.data.records.find(x=>x.id===id),key=M.layout(r,"desktop").photo,frame=host.data.uploads[key]?.vs?.frame;if(frame)return applyScene(frame,r);}
    V.log(vs(),`Применена ${last} · ${V.assetDef(asset).label} → ${kind} ${id}${layer?" · "+layer:""}`);
  }
  async function handle(action,value){
    const s=st();
    switch(action){
      case "vs-library":library();return true;
      case "vs-guides":guidelines();return true;
      case "vs-surface":s.surface=value;render();return true;
      case "vs-catview":s.catalogView=value;render();return true;
      case "vs-card":s.card=value;render();return true;
      case "vs-box-reset":vs().packshot.box=null;mutate();return true;
      case "vs-neighbor-reset":delete vs().catalog.neighbors[s.card];mutate();return true;
      case "vs-screen":s.screen=value;render();return true;
      case "vs-view":s.view=value;render();return true;
      case "vs-frame":s.frame=value;s.screen="frame";render();return true;
      case "vs-goto":s.frame=value;s.screen="frame";s.tab="checks";render();return true;
      case "vs-tab":s.tab=value;render();return true;
      case "vs-compare":s.compare=value;render();return true;
      case "vs-overlays":s.overlays=!s.overlays;render();return true;
      case "vs-mobile-go":{s.mobileIndex=Number(value);const strip=$(".vs-phone-strip");if(strip){strip.scrollTo({left:s.mobileIndex*strip.clientWidth,behavior:"smooth"});}else render();if(s.view==="desktop")render();return true;}
      case "vs-move":{const [id,by]=value.split(":"),o=order(),i=o.indexOf(id),j=i+Number(by);if(j<0||j>=o.length)return true;[o[i],o[j]]=[o[j],o[i]];V.log(vs(),`Порядок серии: «${V.frameDef(id).title}» → позиция ${j+1}`);mutate();return true;}
      case "vs-variant":vs().frames["fr-facts"].variant=value;V.log(vs(),`Кадр «Факты»: фон → ${D.factVariants.find(v=>v.id===value).label}`);mutate();return true;
      case "vs-import-version":{const [id,ver]=value.split(":");vs().frames[id].source={...vs().frames[id].source,version:ver};mutate();return true;}
      case "vs-unlock":s.unlock[value]=true;render();return true;
      case "vs-lock":delete s.unlock[value];render();return true;
      case "vs-add-text":{const ru=vs().frames["fr-facts"].text.ru;vs().frames["fr-facts"].text[locale()]={title:ru.title,bullets:ru.bullets.map(b=>"["+locale().toUpperCase()+"] "+b)};mutate();return true;}
      case "vs-bullet-add":vs().frames["fr-facts"].text[locale()].bullets.push("Новый пункт");mutate();return true;
      case "vs-bullet-remove":vs().frames["fr-facts"].text[locale()].bullets.pop();mutate();return true;
      case "vs-approve":case "vs-changes":{
        const [object,kind,hashValue,loc]=value.split("|"),comment=$(`#vs-comment-${CSS.escape(kind)}`)?.value.trim()||"";
        if(action==="vs-changes"&&!comment){host.toast("Опишите, что нужно доработать.");$(`#vs-comment-${CSS.escape(kind)}`)?.focus();return true;}
        const snapshot=object==="catalog:2200"&&action==="vs-approve"?structuredClone(vs().packshot):undefined;
        V.decide(vs(),{object,kind,hash:hashValue,locale:loc,status:action==="vs-approve"?"approved":"changes",role:s.role,comment,snapshot});
        if(kind==="text")delete s.unlock[object.slice(6)+":"+loc];
        host.mark();render();host.toast(action==="vs-approve"?"Решение зафиксировано для версии "+hashValue+".":"Кадр возвращён на доработку с комментарием.");return true;}
      case "vs-apply-version":applyVersion("catalog","2200","",vs().packshot.source.asset);mutate();return true;
      case "vs-apply-usage":{const [kind,id,layer,asset]=value.split("|");await applyVersion(kind,id,layer,asset);metricsCache.clear();host.mark();host.render();library();host.toast("Новая версия применена только к выбранному материалу.");return true;}
      case "vs-apply-all":{const all=V.usages(vs(),host.data).filter(u=>u.asset===value&&u.where.kind!=="reference"&&u.version!==V.latest(vs(),value).id);
        const seen=new Set();for(const u of all){const k=[u.where.kind,u.where.id,u.layer].join("|");if(seen.has(k))continue;seen.add(k);await applyVersion(u.where.kind,u.where.id,u.layer||"",value);}
        metricsCache.clear();host.mark();host.render();library();host.toast(`Применено к ${seen.size} черновикам. Утверждённые решения ждут повторной проверки.`);return true;}
      case "vs-demo-v2":{V.addVersion(vs(),"a-pack",{...D.packV2,created:new Date().toISOString().slice(0,10)});host.mark();library();host.render();
        const n=V.usages(vs(),host.data).filter(u=>u.asset==="a-pack").length;host.toast(`Загружена v2. Зависимых материалов: ${n}. Принятые версии не изменены.`);return true;}
      case "vs-to-banner":{host.ui.object="banners";host.ui.mode="cm";host.ui.tab="layout";host.render();scenePicker();return true;}
      case "vs-scene-pick":scenePicker();return true;
      case "vs-use-scene":{host.toast("Готовлю сцену для Desktop, Tablet и Mobile…");try{await applyScene(value);host.closeDialog();host.mark();host.render();host.toast("Сцена назначена: B на Desktop, A на Mobile. Проверьте Tablet и промежуточную ширину.");}catch(e){host.toast(e.message||"Не удалось подготовить сцену.");}return true;}
      case "vs-check-files":await checkFiles();return true;
      case "vs-zip":await downloadZip();return true;
    }
    return false;
  }
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function bind(input,live){
    const path=input.dataset.bind.split(".").slice(1),s=st(),value=input.type==="checkbox"?input.checked:input.value;
    const n=Number(value),out=input.closest(".range-control")?.querySelector("output");
    if(out&&input.type==="range")out.textContent=value+(/zoom|quality/.test(input.dataset.bind)?"":"%");
    const f=vs().frames["fr-facts"];
    const set=(fn)=>{fn();metricsCache.clear();host.mark();if(live)schedulePreview();else render();};
    switch(path[0]){
      case "role":s.role=value;render();return;
      case "libType":s.libType=value;library();return;
      case "quality":s.quality=clamp(n,50,95);if(!live){exportState=null;render();}return;
      case "pdpTest":vs().rules.pdpTest=!!value;metricsCache.clear();host.mark();host.render();guidelines();return;
      case "composition":set(()=>vs().productState.composition=value?"connected":"missing");return;
      case "pack":
        if(path[1]==="background"){if(!/^#[0-9a-f]{6}$/i.test(value))return;set(()=>vs().packshot.background=value.toUpperCase());return;}
        set(()=>vs().packshot[path[1]]=clamp(n,0,100)/100);return;
      case "box":{if(!input.validity.valid)return;const b=vs().packshot.box||{x:0,y:0,width:1,height:1};set(()=>vs().packshot.box={...b,[path[1]]:clamp(n,0,100)/100});return;}
      case "neighbor":set(()=>vs().catalog.neighbors[s.card]={zoom:clamp(n,60,160)/100});return;
      case "alt":(vs().alt[locale()]??={})[path[1]]=value;metricsCache.clear();host.mark();if(!live)render();else schedulePreview();return;
      case "inside":set(()=>{const c=vs().frames["fr-inside"].crop;c[path[1]]=path[1]==="zoom"?clamp(n,100,200)/100:clamp(n,0,100)/100;});return;
      case "facts":{
        const t=f.text[locale()],k=path[1];
        if(k==="title"){set(()=>t.title=value);return;}
        if(k==="bullet"){set(()=>t.bullets[Number(path[2])]=value);return;}
        if(!input.validity.valid&&input.type==="number"){if(!live)input.reportValidity();return;}
        if(k==="x"||k==="y"||k==="width"){set(()=>f.textBox[k]=Math.round(n*100)/10000);return;}
        if(k==="titleSize"||k==="bodySize"){set(()=>f[k]=n);return;}
        if(k==="substrate"){set(()=>f.substrate=!!value);return;}
        if(k==="bgShift"){set(()=>f.bgShift=n/100);return;}
        if(k==="packX"||k==="packY"||k==="packH"){set(()=>f.pack[{packX:"x",packY:"y",packH:"height"}[k]]=n/100);return;}
      }
    }
  }
  /* Live edits refresh the preview and ribbon without rebuilding the inspector, so typing keeps focus. */
  function schedulePreview(){
    clearTimeout(liveTimer);
    liveTimer=setTimeout(async()=>{
      const root=$("#vs-root"),token=++renderToken;
      const fresh=document.createElement("div");
      if(ui().object==="catalog"){
        const view=st().catalogView;
        fresh.innerHTML=view==="diff"?`<div class="vs-diff"><div><h3>Было · принятая версия</h3>${catalogGrid("accepted")}</div><div><h3>Стало · черновик</h3>${catalogGrid("draft")}</div></div>`:catalogGrid(view);
        const list=jobs;jobs=[];const stage=root.querySelector("#vs-stage");if(!stage)return;
        stage.querySelector(".vs-shelf,.vs-diff")?.replaceWith(fresh.firstElementChild);runJobs(stage,list);return;
      }
      const checks=await allChecks();if(token!==renderToken)return;
      if(st().screen==="frame"){
        const html=await frameStage(st().frame,checks[st().frame],token);if(html===null)return;
        const list=jobs;jobs=[];const stage=root.querySelector("#vs-stage");if(!stage)return;stage.innerHTML=html;runJobs(stage,list);
      }else{const html=seriesStage(checks),list=jobs;jobs=[];const stage=root.querySelector("#vs-stage");if(!stage)return;stage.innerHTML=html;runJobs(stage,list);afterRender(root);}
    },140);
  }
  async function upload(input){
    const file=input.files[0],asset=input.dataset.vsUpload;if(!file)return;
    if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>20*1024*1024){host.toast("Поддерживаются JPG, PNG и WebP до 20 МБ.");return;}
    try{
      const url=URL.createObjectURL(file),img=new Image();img.src=url;await img.decode();
      const n=V.versions(vs(),asset).length+1,id="v"+n,blobId=`asset/${asset}/${id}/${Date.now().toString(36)}`;
      await V.putBlob(blobId,file);
      const prev=V.latest(vs(),asset);
      V.addVersion(vs(),asset,{id,src:await V.urlFor(blobId),blobId,name:file.name,width:img.naturalWidth,height:img.naturalHeight,productBox:prev?.productBox||null,created:new Date().toISOString().slice(0,10),author:D.roles[st().role]+" (демо)",note:`Загружено: ${file.name}. Границы товара перенесены из ${prev?.id||"—"}, проверьте вручную`});
      URL.revokeObjectURL(url);host.mark();library();host.render();
      host.toast(`Версия ${id} сохранена в браузере. Принятые материалы не изменены.`);
    }catch(e){host.toast(e.message||"Не удалось прочитать файл.");}
  }

  window.VS={state:()=>({data:host.data,ui:host.ui}),attach,ensureUI,migrate:data=>V.migrate(data),hydrate:data=>V.hydrate(data),render,handle,bind,upload,headingHTML,scenePicker,applyScene,bannerNotes,regionsFor};
})();
