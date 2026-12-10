/* Coral Visual Studio · interface for the local pilot.
   Catalog preview, product gallery (series and frame), hand-over to Content Manager,
   media library, guidelines, scenes for banners and local export. */
(function(){
  "use strict";
  const D=window.VSData,V=window.VSModel,R=window.VSRender,Z=window.VSZip,M=window.PromoModel,P=window.VSPreview;
  const {icon,btn,select,field,toggle,block}=window.StudioControls,{escape:h}=window.PromoView;
  const $=s=>document.querySelector(s);
  let host=null,jobs=[],renderToken=0,exportState=null,liveTimer=0,cropHint="",hashUsed=false;
  const cache=new Map(),metricsCache=new Map(),metricsReady=new Map();
  const vs=()=>host.data.vs, ui=()=>host.ui, st=()=>ui().vs;
  const lab=()=>ui().mode==="lab";
  const locale=()=>ui().locale;
  /* What the screen shows. In Content Manager the gallery shows the version handed over from
     Design Lab; if the designer changed the draft afterwards, that submitted snapshot is shown. */
  let cur=null;
  const src=()=>cur||vs();
  function openSub(){const list=vs().submissions||[];return list.find(x=>x.id===st().sub)||list.at(-1)||null;}
  function refreshView(){
    cur=null;
    if(lab()||ui().object!=="gallery")return;
    const sub=openSub();if(!sub)return;
    if(V.driftFrom(vs(),sub,sub.locale).length)cur=V.snapshotView(vs(),sub.snapshot);
  }
  const order=()=>src().series.order;
  const num=id=>order().indexOf(id)+1;
  const frameTitle=id=>`${num(id)}. ${V.frameDef(id).title}`;
  const kb=n=>(n/1024).toLocaleString("ru",{maximumFractionDigits:0})+" КБ";
  const date=s=>new Date(s).toLocaleString("ru",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
  const chip=(status,prefix="")=>`<span class="vs-chip st-${status}">${prefix}${h(V.STATUS[status]||status)}</span>`;
  const demo=`<span class="vs-demo">Демо</span>`;

  function defaults(){return {screen:"series",frame:"fr-facts",tab:"task",view:"frames",compare:"frame",surface:"grid",catalogView:"draft",card:"2200",role:"marketer",quality:85,overlays:true,libType:"all",unlock:{},
    step:"article",product:"2200",q:"",pick:null,after:null,sub:null,bgOff:false};}
  function attach(api){host=api;}
  function ensureUI(u){u.object??="banners";u.vs={...defaults(),...u.vs};if(!V.frameDef(u.vs.frame))u.vs.frame="fr-facts";if(!CM_ROLES.includes(u.vs.role))u.vs.role="marketer";if(!STEPS.some(([k])=>k===u.vs.step))u.vs.step="article";
    if(!["frames","buyer"].includes(u.vs.view))u.vs.view="buyer";delete u.vs.mobileIndex;P.ensure(u.vs);
    /* #preview opens the buyer preview of the gallery in Design Lab (step «Проверка»);
       #preview/<series> opens a ready-made series from Figma, e.g. #preview/hydro-boost. */
    const hash=typeof location!=="undefined"?location.hash:"",m=/^#preview(?:\/([\w-]+))?$/.exec(hash);
    if(!hashUsed&&m){hashUsed=true;u.object="gallery";u.mode="lab";u.vs.step="review";u.vs.product=m[1]&&(D.readySeries||[]).some(r=>r.id===m[1])?m[1]:"2200";}
    return u;}
  /* Gallery route in Design Lab, after the sketch: one primary action per step. */
  const STEPS=[["article","Артикул"],["storyboard","Раскадровка"],["editor","Редактор"],["variants","Варианты"],["review","Проверка"],["export","Экспорт"]];
  const CM_ROLES=["marketer","cm"];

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
  const fkey=(id,size,loc=locale(),extra="")=>`f:${id}:${V.visualHash(src(),id)}:${V.textHash(src(),id,loc)}:${loc}:${size}:${extra}`;
  function framePic(id,size,cls="",loc=locale(),options={}){
    return pic(fkey(id,size,loc,JSON.stringify(options)),()=>R.frame(src(),id,size,loc,options).then(r=>r.canvas),cls,src().alt[loc]?.[id]||V.frameDef(id).title);
  }
  async function metrics(id,loc=locale()){
    const key=fkey(id,1200,loc,"metrics");
    if(!metricsCache.has(key)){
      if(metricsCache.size>120)metricsCache.delete(metricsCache.keys().next().value);
      metricsCache.set(key,R.frame(src(),id,1200,loc).then(r=>{metricsReady.set(key,r.metrics);if(metricsReady.size>240)metricsReady.delete(metricsReady.keys().next().value);return r.metrics;}));
    }
    return metricsCache.get(key);
  }
  async function allChecks(loc=locale()){
    const out={};
    for(const id of order())out[id]=R.checks(src(),id,loc,await metrics(id,loc));
    return out;
  }

  /* ---------- readiness of the series ---------- */
  function readiness(checks,loc=locale()){
    const reasons=[];
    for(const id of order()){
      const def=V.frameDef(id),s=V.frameState(src(),id,loc);
      for(const c of checks[id]||[])if(c.level==="error")reasons.push({frame:id,text:`${frameTitle(id)}: ${c.text}`});
      if(s.visual.status!=="approved")reasons.push({frame:id,text:`${frameTitle(id)}: визуал — ${V.STATUS[s.visual.status]}`});
      if(!["approved","none"].includes(s.text.status))reasons.push({frame:id,text:`${frameTitle(id)}: ${def.text==="data"?"данные состава":"текст "+loc.toUpperCase()} — ${V.STATUS[s.text.status]}`});
    }
    const set=V.decisionState(src(),"series:"+src().series.id,"set",V.seriesHash(src()));
    if(set.status!=="approved")reasons.push({frame:null,text:`Комплект и порядок кадров — ${V.STATUS[set.status]}`});
    return {reasons,ready:!reasons.length,set};
  }

  /* ---------- header area: objects, library, rules ---------- */
  function objectNames(){return lab()?{banners:"Баннеры",gallery:"Галерея товара",catalog:"Каталог"}:{banners:"Промобаннеры",gallery:"Галереи товаров",catalog:"Каталог"};}
  function headingHTML(){
    const names=objectNames(),o=ui().object;
    const title=o==="banners"?"Promo Banner Builder":o==="gallery"?"Галерея товара · "+(figma()?.name||"2200"):"Превью каталога · 2200";
    return `<div><div class="breadcrumbs">Интернет-магазин <span>/</span> Инструменты <span>/</span> Coral Visual Studio · пилот</div><h1>${title}</h1></div>
      <div class="vs-heading-actions"><nav class="segment vs-objects" aria-label="Объект работы">${Object.entries(names).map(([k,v])=>btn("object",v,{value:k,pressed:o===k})).join("")}</nav>
      ${btn("vs-library","Медиатека",{symbol:"folder",cls:"plain source-button"})}${btn("vs-guides","Правила",{symbol:"book",cls:"plain source-button"})}${o==="banners"?btn("sources","Источники",{symbol:"book",cls:"plain source-button"}):""}</div>`;
  }

  /* ---------- main render ---------- */
  function render(){
    const token=++renderToken;refreshView();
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
    if(root.querySelector("[data-pv-root]")){const ctx=curCtx();P.mount(root,ctx);void P.refreshAudit(ctx);}
  }
  /* What the buyer preview needs from the studio. It reads the series and pictures; it never writes data. */
  const pvCtx={
    st:()=>st(),order:()=>order(),def:id=>V.frameDef(id),
    pic:(id,size,cls)=>framePic(id,size,cls),
    flush:el=>{const list=jobs;jobs=[];runJobs(el,list);},
    metrics:id=>metrics(id),
    /* Resolved metrics without waiting: every render awaits allChecks() first, so they are there. */
    metricsNow:id=>metricsReady.get(fkey(id,1200,locale(),"metrics"))||null,
    siteCrop:id=>vs().siteCrops?.[id]||null,
    file:(id,i)=>`${String(i+1).padStart(2,"0")}_${V.frameDef(id).role}_2200_${locale()}.webp`,
    product:()=>({name:D.product.name[locale()]||D.product.name.ru,alt:locale()==="ru"?D.product.name.de:"",sku:D.product.sku,pack:D.product.pack[locale()]||D.product.pack.ru,
      path:D.product.catalogPath[locale()]||D.product.catalogPath.ru,pathConfirmed:!!D.product.catalogPath.confirmed}),
    async download(id,i){
      try{const r=await R.frame(src(),id,D.placements["pdp-gallery"].export.web.size,locale()),b=await blobOf(r.canvas,"image/webp",st().quality/100);
        const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=pvCtx.file(id,i);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);}
      catch(e){host.toast(e.message||"Не удалось подготовить файл.");}
    }
  };
  /* ---------- ready-made series from Figma: five images, viewed as the buyer sees them ---------- */
  const RS=D.readySeries||[];
  const readyOf=id=>RS.find(x=>x.id===id)||null;
  /* The series open in Design Lab when a Figma series is chosen in «Артикул»; otherwise null (series 2200). */
  const figma=()=>lab()&&ui().object==="gallery"?readyOf(st().product):null;
  const readyCtxs=new Map();
  function readyCtx(r){
    if(readyCtxs.has(r.id))return readyCtxs.get(r.id);
    const fr=id=>r.frames.find(f=>f.id===id),first=r.frames[0].id;
    const metric=id=>{const f=fr(id);if(!f)return null;return f.role==="pack"?{product:{...r.cover.productBox}}:f.role==="composition"?{lines:{...r.lines}}:{};};
    const ctx={
      st:()=>st(),order:()=>r.frames.map(f=>f.id),
      def:id=>{const f=fr(id);return {title:f.title,role:f.role,text:f.text,method:"figma"};},
      pic:(id,size,cls="")=>{const f=fr(id);return `<img class="${h(cls)}" src="${h(f.src)}" alt="${h(r.name+" · "+f.title)}" decoding="async" data-rs="${h(id)}">`;},
      flush:()=>{},metrics:async id=>metric(id),metricsNow:metric,
      /* The cover is framed by the package unless the designer chose otherwise. */
      siteCrop:id=>vs().readyCrops?.[id]||(id===first?{mode:"auto"}:null),
      edge:id=>id===first?r.cover.edge:null,
      file:(id,i)=>`${String(i+1).padStart(2,"0")}_${fr(id).role}_${r.id}.webp`,
      product:()=>({name:r.name,alt:"",sku:"",pack:r.pack,path:["Все продукты"],pathConfirmed:false,
        source:"Название и форма выпуска — из макета Figma, артикул в макете не указан."}),
      download(id,i){const a=document.createElement("a");a.href=fr(id).src;a.download=ctx.file(id,i);document.body.append(a);a.click();a.remove();}
    };
    readyCtxs.set(r.id,ctx);return ctx;
  }
  const curCtx=()=>{const r=figma();return r?readyCtx(r):pvCtx;};
  const cropStore=()=>figma()?(vs().readyCrops??={}):(vs().siteCrops??={});
  const auditBlock=()=>block("Проверка по окнам",`<div class="pv-audit" data-pv-audit><p class="micro">Считаю видимую часть товара и размер текста…</p></div>`);
  /* Site framing of the cover: the first frame of the series in the 3:2 windows of the site. */
  const COVER_MODES={center:"По центру квадрата",auto:"Подобрать по товару",manual:"Вручную"};
  function coverBlock(edit){
    const ctx=curCtx(),id=ctx.order()[0],def=ctx.def(id),c=ctx.siteCrop(id)||{mode:"center"},m=ctx.metricsNow(id),p=m?.product;
    const win=(w,h,crop)=>P.windowOf(w,h,"cover",crop);
    const before=p?P.productFit(p,win(708,472,null)):null,crop=P.cropOf(ctx,id),after=p&&crop?P.productFit(p,win(708,472,crop)):null;
    const fmt=f=>`товар ${f.share>=.985?"виден целиком":"обрезан, видно "+Math.round(f.share*100)+"%"} · высота ${Math.round(f.height)} px · сверху ${Math.max(0,Math.round(f.above))} px · снизу ${Math.round(f.below)} px`;
    const why=p?`Кадр квадратный. Товар занимает ${Math.round(p.y*100)}–${Math.round((p.y+p.height)*100)}% высоты${def.method==="template"?": широкий блок упаковок ограничен боковыми полями шаблона и стоит на опорной линии у нижнего края":""}. Окно 708 × 472 без своего кадра показывает 17–83% высоты квадрата.${crop&&crop.w>1?" Высокая упаковка не помещается в часть квадрата 3:2: обложка показывает кадр почти по всей высоте, а поля по бокам заполнены цветом фона кадра.":""}`:"Нет границ товара: подобрать кадр автоматически нельзя.";
    const manual=c.mode==="manual"?{zoom:Math.round((c.zoom||1)*100),pos:Math.round(c.pos??50)}:null;
    const modes=`<div class="segment fill" role="group" aria-label="Кадр обложки">${Object.entries(COVER_MODES).map(([k,v])=>btn("vs-cover-mode",v,{value:k,pressed:c.mode===k,disabled:!edit||(k!=="center"&&!p)})).join("")}</div>`;
    return block("Обложка сайта · кадр 3:2",`<p class="micro"><b>01 ${h(def.title)}${figma()?" · "+h(figma().name):""}.</b> ${h(why)}</p>
      ${modes}
      ${manual&&edit?rangeInput("Масштаб","vs.cover.zoom",manual.zoom,100,160,"%")+rangeInput("По вертикали","vs.cover.pos",manual.pos,0,100,"%"):""}
      <ul class="vs-keeps pv-cover-fit">${before?`<li><b>По центру квадрата</b><small>${h(fmt(before))}</small></li>`:""}${after?`<li><b>${h(COVER_MODES[c.mode])}</b><small>${h(fmt(after))}</small></li>`:""}</ul>
      <p class="micro">Действует только в окнах 3:2 сайта: обложка Desktop и Tablet 1024, слайд карусели Tablet 834 и Mobile. Квадратные плитки, раскрытый просмотр, приложение${figma()?" и сам файл из Figma":", сам кадр, его согласования и комплект экспорта"} не меняются.${edit?"":" Кадр задаёт дизайнер в Design Lab."}</p>`);
  }

  /* ================= CATALOG ================= */
  const neighborSettings=id=>src().catalog.neighbors[id]||{zoom:1};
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
    if(lab())return renderLabGallery(root,token,checks);
    const s=st(),f=s.frame;
    const head=`<div class="panel-head"><div class="head-label"><span class="live-dot"></span><h2>${s.screen==="series"?"Серия":"Кадр "+h(frameTitle(f))}</h2><span class="count">${h(D.product.name.ru)} · ${h(D.product.pack.ru)}</span></div>
      <div class="head-actions"><div class="segment">${btn("vs-screen","Серия",{value:"series",pressed:s.screen==="series"})}${btn("vs-screen","Кадр",{value:"frame",pressed:s.screen==="frame"})}</div>
      <label class="locale-pick">${icon("globe",15)}${select("ui.locale",Object.fromEntries(Object.keys(M.LANGUAGES).map(k=>[k,k.toUpperCase()])),locale(),"Язык")}</label>
      <label class="locale-pick vs-role">${icon("check",15)}${select("vs.role",Object.fromEntries(CM_ROLES.map(k=>[k,D.roles[k]+" · демо"])),s.role,"Демо-роль")}</label></div></div>`;
    const body=s.screen==="series"?seriesStage(checks):await frameStage(f,checks[f],token);
    if(body===null)return;
    const stage=submissionBanner()+body;
    const ribbon=`<div class="panel-head"><div class="head-label"><h2>Кадры серии</h2><span class="count">${order().length}</span></div><span class="micro">Шаблон «PDP · 5 кадров» · ${h(src().series.guideVersion)}</span></div>
      <div class="slide-list">${order().map(id=>{const st2=V.frameState(src(),id,locale()),err=(checks[id]||[]).some(c=>c.level==="error");
        return `<button class="slide-card" data-action="vs-frame" data-value="${id}" aria-pressed="${s.screen==="frame"&&s.frame===id}"><span class="slide-index">${String(num(id)).padStart(2,"0")}</span><span class="vs-mini">${framePic(id,120)}</span><span class="card-info"><b>${h(V.frameDef(id).title)}</b><small>${dot(st2.visual.status)} визуал ${dot(st2.text.status)} текст${err?` <em class="vs-err">ошибка</em>`:""}</small></span></button>`;}).join("")}</div>`;
    const inspector=s.screen==="series"?seriesInspector(checks):frameInspector(f,checks[f]);
    const meta=`<span class="micro">${s.screen==="series"?`Данные ${h(D.product.dataVersion)} · правила PDP ${h(D.placements["pdp-gallery"].version)}`:`Кадр ${h(f)} · визуал ${V.visualHash(src(),f)} · текст ${V.textHash(src(),f,locale())||"—"}`}</span>${s.screen==="frame"?stepper(f):""}`;
    commit(root,shell(head,stage,meta,ribbon,inspector),token);
  }
  const dot=s=>`<i class="vs-dot st-${s}" title="${h(V.STATUS[s])}"></i>`;
  function stepper(f){
    const i=order().indexOf(f);
    return `<div class="stepper">${btn("vs-frame","",{value:order()[(i-1+order().length)%order().length],cls:"icon-button",symbol:"prev",title:"Предыдущий кадр"})}<span class="mono">${String(i+1).padStart(2,"0")} <em>/</em> ${String(order().length).padStart(2,"0")}</span>${btn("vs-frame","",{value:order()[(i+1)%order().length],cls:"icon-button",symbol:"next",title:"Следующий кадр"})}</div>`;
  }

  /* ================= DESIGN LAB ROUTE: Артикул → Раскадровка → Редактор → Варианты → Проверка → Экспорт ================= */
  const METHOD={template:"Предметное фото по шаблону",import:"Импорт подготовленного кадра",layers:"Сборка из слоёв",table:"Таблица из данных артикула"};
  function products(){
    const pack=V.latest(vs(),"a-pack");
    return [{id:"2200",name:D.product.name.ru,pack:D.product.pack.ru,sku:"2200",src:pack.src,ready:true},
      ...RS.map(r=>({id:r.id,name:r.name,pack:r.pack,sku:"",src:r.frames[0].src,ready:true,figma:r})),
      ...D.neighbors.map(n=>({id:n.id,name:n.name,pack:"Демо-товар",sku:"",src:n.src,ready:false}))];
  }
  const activeProduct=()=>products().find(p=>p.id===st().product)||products()[0];
  /* Open remarks: the last decision on a frame is «На доработку» (also after the designer changed it). */
  function remarks(){
    const out=[];
    for(const id of order()){const s=V.frameState(vs(),id,locale());
      for(const [kind,state] of [["visual",s.visual],["text",s.text]]){const d=state.decision;
        if(d&&d.status==="changes")out.push({frame:id,kind,decision:d,addressed:state.status==="recheck"});}}
    return out;
  }
  function remarkHTML(r){
    const what=r.kind==="visual"?"визуал":"текст "+(r.decision.locale||"").toUpperCase();
    return `<div class="vs-remark ${r.addressed?"done":""}"><b>${h(frameTitle(r.frame))} · ${what}</b><small>${h(r.decision.author)} · ${date(r.decision.date)} · версия ${h(r.decision.hash)}${r.decision.submission?" · передача №"+h(String((vs().submissions.find(x=>x.id===r.decision.submission)||{}).n||"")):""}</small><p>«${h(r.decision.comment)}»</p>${r.addressed?`<small>Кадр изменён после замечания. Передайте серию повторно.</small>`:""}
      <div class="vs-remark-actions">${btn("vs-frame","Открыть кадр",{value:r.frame,cls:"small-link",symbol:"arrow"})}${r.frame==="fr-facts"?btn("vs-step","Вернуться к вариантам",{value:"variants",cls:"small-link",symbol:"image"}):""}</div></div>`;
  }
  /* What blocks the hand-over: composition not accepted by the designer, or errors of automatic checks. */
  function handoverReasons(checks){
    const out=[];
    for(const id of order()){
      const s=V.frameState(vs(),id,locale()),errs=(checks[id]||[]).filter(c=>c.level==="error");
      if(s.visual.status!=="approved")out.push({frame:id,text:`${frameTitle(id)}: композиция — ${V.STATUS[s.visual.status]}`});
      for(const e of errs)out.push({frame:id,text:`${frameTitle(id)}: ${e.text}`});
    }
    return out;
  }
  function stepCaption(){
    const s=st(),p=activeProduct(),f=s.frame,n=`кадр ${num(f)} из ${order().length} «${V.frameDef(f).title}»`;
    if(p.figma)return {
      article:["Исходные материалы",`${p.name} · готовая серия из Figma`,"Пять готовых кадров слева направо по холсту. Текст, инструкции и состав — внутри изображений."],
      review:["Проверка",`${p.name} · серия глазами покупателя`,"Обложка и четыре следующих кадра на сайте (Desktop, Tablet, Mobile) и в приложении. Кадры из Figma не редактируются."]
    }[s.step==="article"?"article":"review"];
    return {
      article:["Исходные материалы",p.ready?`${p.name} · артикул ${p.sku}`:p.name,"Начните с артикула. Из гайда подтянутся состав серии, задачи кадров и референсы."],
      storyboard:["Раскадровка",`${p.name} · пять кадров серии`,"Кадры в порядке показа. Выберите кадр, чтобы увидеть задачу и способ сборки."],
      editor:["Редактор",`${p.name} · ${n}`,"Настройте кадр. Текст, упаковка и подложка — отдельные слои."],
      variants:["Варианты",`${p.name} · ${n} · варианты фона`,"Сравните фоны при одном масштабе, с той же упаковкой, текстом и подложкой. Эталон из гайда — рядом."],
      review:["Проверка",`${p.name} · серия глазами покупателя`,"Посмотрите серию на сайте (Desktop, Tablet, Mobile) и в приложении, проверьте окна справа и примите композицию кадров."],
      export:["Экспорт",`${p.name} · комплект`,"Комплект формирует контент-менеджер, когда согласованы все обязательные кадры."]
    }[s.step];
  }
  function controls(note,actions){return `<div class="vs-controls"><p>${note}</p><div class="vs-controls-actions">${actions}</div></div>`;}
  function next(id){const i=order().indexOf(id);return order()[i+1]||null;}
  function stepFooter(checks){
    const s=st(),p=activeProduct(),f=s.frame,title=V.frameDef(f).title,sub=vs().submissions.at(-1);
    if(p.figma)return s.step==="article"
      ?controls(`Готовая серия из Figma · ${p.figma.frames.length} кадров · ${h(p.pack)}.`,btn("vs-step","Открыть превью покупателя",{value:"review",cls:"primary",symbol:"next"}))
      :controls(`Серия «${h(p.name)}» только для просмотра. Серия «${h(D.product.name.ru)}», её черновики и решения не меняются.`,btn("vs-step","К выбору товара",{value:"article",cls:"outline",symbol:"prev"}));
    switch(s.step){
      case "article":return controls(p.ready?"Сценарий для одного товара · 5 кадров по шаблону PDP.":`Для «${h(p.name)}» нет фото артикула, гайда серии и данных. Нужен источник.`,btn("vs-step","Открыть серию",{value:"storyboard",cls:"primary",symbol:"next",disabled:!p.ready}));
      case "storyboard":return controls(`Выбран кадр ${num(f)} «${h(title)}» · ${h(METHOD[V.frameDef(f).method])}.`,btn("vs-frame",`Редактировать кадр «${h(title)}»`,{value:f,cls:"primary",symbol:"next"}));
      case "editor":{
        if(f==="fr-facts")return controls("Упаковка, текст и подложка остаются. Меняется только окружение.",btn("vs-step","Посмотреть варианты фона",{value:"variants",cls:"primary",symbol:"next"}));
        const n=next(f);return controls(`Кадр ${num(f)} из ${order().length}.`,(n?btn("vs-frame",`Следующий кадр «${h(V.frameDef(n).title)}»`,{value:n,cls:"outline",symbol:"next"}):"")+btn("vs-step","Проверить серию",{value:"review",cls:"primary",symbol:"check"}));
      }
      case "variants":{
        if(f!=="fr-facts")return controls(`У кадра «${h(title)}» нет вариантов фона.`,btn("vs-frame","Открыть кадр «Факты»",{value:"fr-facts",cls:"primary",symbol:"next"}));
        if(s.after){const n=next("fr-facts");
          return controls(`Фон «${h(s.after.to)}» применён к кадру «Факты» (было: «${h(s.after.from)}»). Кадру нужна новая визуальная проверка.`,(n?btn("vs-frame",`Следующий кадр «${h(V.frameDef(n).title)}»`,{value:n,cls:"outline",symbol:"next"}):"")+btn("vs-step","Проверить серию",{value:"review",cls:"primary",symbol:"check"}));}
        const pick=s.pick||src().frames["fr-facts"].variant,inDraft=pick===vs().frames["fr-facts"].variant,label=D.factVariants.find(v=>v.id===pick).label;
        return controls(inDraft?`«${h(label)}» уже в черновике. Выберите другой фон или переходите к проверке.`:`Выбран «${h(label)}». Фон обновит только кадр «Факты».`,
          inDraft?btn("vs-step","Проверить серию",{value:"review",cls:"primary",symbol:"check"}):btn("vs-variant","Применить к кадру «Факты»",{value:pick,cls:"primary",symbol:"check"}));
      }
      case "review":{
        const reasons=handoverReasons(checks),drift=sub?V.driftFrom(vs(),sub,sub.locale):null;
        if(sub&&!drift.length&&sub.locale===locale())return controls(`Версия №${sub.n} передана ${date(sub.date)}. Изменений после передачи нет.`,btn("vs-open-cm","Открыть версию в Content Manager",{value:needsText()?"marketer":"cm",cls:"primary",symbol:"next"}));
        return controls(reasons.length?`До передачи: ${reasons.length} ${plural(reasons.length,"пункт","пункта","пунктов")}. Список — справа, по ссылке откроется нужный кадр.`:"Все композиции приняты, ошибок нет. Content Manager получит эту версию серии.",
          btn("vs-submit","Передать серию на проверку",{cls:"primary",symbol:"next",disabled:!!reasons.length}));
      }
      case "export":{
        const drift=sub?V.driftFrom(vs(),sub,sub.locale):null;
        if(!sub||drift.length)return controls(sub?`После передачи №${sub.n} изменено: ${drift.map(id=>"«"+V.frameDef(id).title+"»").join(", ")}.`:"Серия ещё не передана в Content Manager.",btn("vs-step","Передать серию на проверку",{value:"review",cls:"primary",symbol:"next"}));
        return controls(`Версия №${sub.n} у контент-менеджера. Комплект скачивается там после согласований.`,btn("vs-open-cm","Открыть комплект в Content Manager",{value:"cm",cls:"primary",symbol:"next"}));
      }
    }
    return "";
  }
  const plural=(n,a,b,c)=>{const m=n%10,k=n%100;return m===1&&k!==11?a:m>=2&&m<=4&&(k<12||k>14)?b:c;};
  const needsText=()=>order().some(id=>{const t=V.frameState(vs(),id,locale()).text.status;return !["approved","none","missing","untranslated"].includes(t);});

  function articleStage(){
    const s=st(),q=s.q.trim().toLowerCase(),p=activeProduct(),match=x=>!q||(x.name+" "+x.sku).toLowerCase().includes(q),list=products();
    const cards=list.map(x=>`<button type="button" class="vs-prod" data-action="vs-product" data-value="${h(x.id)}" data-search="${h((x.name+" "+x.sku).toLowerCase())}" aria-pressed="${x.id===p.id}" ${match(x)?"":"hidden"}><img src="${h(x.src)}" alt=""><span><b>${h(x.name)}</b><small>${x.sku?"Артикул "+h(x.sku):x.figma?"Артикул не указан":"Демо-товар · без артикула"}</small><small>${x.figma?"Figma · 5 готовых кадров":x.ready?"Материалы пилота":"Нет материалов"}</small></span></button>`).join("")+`<p class="micro vs-prods-empty" ${list.some(match)?"hidden":""}>Ничего не найдено. Попробуйте название или артикул 2200.</p>`;
    return `<div class="vs-article"><label class="vs-search"><span>Товар</span><input type="search" data-bind="vs.q" value="${h(s.q)}" placeholder="Название или артикул, например 2200" aria-label="Поиск товара по названию и артикулу"></label>
      <div class="vs-prods">${cards}</div>
      <section class="vs-hero"><img src="${h(p.src)}" alt="${h(p.name)}"${p.figma?` style="background:${h(p.figma.cover.edge[0])}"`:""}><div><span class="vs-kicker">${p.figma?"Готовая серия":p.ready?"Выбранный артикул":"Просмотр"}</span><h3>${h(p.name)}</h3><p>${h(p.pack)}${p.sku?" · артикул "+h(p.sku):""}</p>
        <p class="micro">${p.figma?`Figma «${h(p.figma.figma.name)}» · ${h(p.figma.figma.page)} · 5 кадров 1200 × 1200 px`:p.ready?"Галерея PDP · 5 кадров · "+h(src().series.guideVersion):"Демо-товар из сетки каталога. Для галереи нужны фото артикула, гайд серии и данные."}</p></div></section>
      ${p.figma?`<ol class="vs-rs-strip" aria-label="Кадры серии ${h(p.name)}">${p.figma.frames.map((f,i)=>`<li><button type="button" data-action="vs-rs-open" data-value="${i}" aria-label="Открыть кадр ${i+1} «${h(f.title)}» в превью покупателя"><img src="${h(f.src)}" alt=""><span class="slide-index">${String(i+1).padStart(2,"0")}</span></button><b>${h(f.title)}</b></li>`).join("")}</ol>`:""}</div>`;
  }
  function readySource(r){
    return `<ul class="vs-keeps">${r.frames.map((f,i)=>`<li><b>${String(i+1).padStart(2,"0")} · ${h(f.title)}</b><small>Слой «${h(f.layer)}» · узел ${h(f.node)} · ${f.width} × ${f.height} px</small></li>`).join("")}</ul>
      <p class="micro">Figma «${h(r.figma.name)}» · страница ${h(r.figma.page)} · секция ${h(r.section)}. Кадры взяты слева направо по холсту и выгружены в 2× (1200 px).</p>`;
  }
  function articleInspector(){
    const p=activeProduct(),pack=V.latest(vs(),"a-pack");
    const item=(t,d,ok)=>`<div class="vs-need ${ok?"":"missing"}"><b>${h(t)}</b><small>${d}</small>${ok?"":`<span class="vs-chip st-missing">Нужен источник</span>`}</div>`;
    if(p.figma)return `<div class="panel-head inspector-head"><div class="head-label">${icon("folder",19)}<h2>Готовая серия</h2></div><span class="micro">Figma</span></div><div class="inspector-body">
      ${block("Кадры серии",readySource(p.figma))}
      ${block("Что внутри изображений",`<p class="micro">Текст, инструкции и состав уже входят в изображения. Их не нужно собирать из слоёв и данных артикула, поэтому шаги «Раскадровка», «Редактор», «Варианты» и «Экспорт» для этой серии закрыты.</p>`)}
      ${block("Нужно уточнить",item("Артикул","В макетах не указан. На карточке товара показано «Артикул не указан».",false)+item("Категория каталога","Не указана. В хлебных крошках — «Все продукты».",false))}</div>`;
    const body=p.ready?item("Фото артикула",`${h(V.assetDef("a-pack").label)} · ${h(pack.id)} · ${pack.width} × ${pack.height} px · ${demo} подлинный исходник не загружен`,true)
      +item("Гайд по галерее",`${h(src().series.guideVersion)} · задачи пяти кадров, тексты RU/DE, профиль полей ${h(D.placements["pdp-gallery"].version)}`,true)
      +item("Визуальные референсы",`Эталоны «Факты» и «Состав» · ${h(V.assetDef("a-ref-claims").origin)}`,true)
      +item("Данные артикула",`${h(D.product.dataVersion)} · ${h(D.product.dataSource)}`,vs().productState.composition==="connected")
      :item("Фото артикула","Не загружено",false)+item("Гайд по галерее","Серия для этого товара не описана",false)+item("Данные артикула","Не подключены",false);
    return `<div class="panel-head inspector-head"><div class="head-label">${icon("folder",19)}<h2>Что будет в проекте</h2></div>${p.ready?"":demo}</div><div class="inspector-body">${block("Исходные материалы",body)}
      ${block("Другие входы",`<p class="micro">Каталог и промобаннеры открываются переключателем над холстом. Перенос сцены в баннер — из готовой галереи.</p>`)}</div>`;
  }
  function storyboardStage(checks){
    const s=st(),rm=remarks();
    const tiles=order().map((id,i)=>{const def=V.frameDef(id),state=V.frameState(src(),id,locale()),err=(checks[id]||[]).filter(c=>c.level==="error").length,r=rm.find(x=>x.frame===id);
      return `<button type="button" class="vs-tile" data-action="vs-select" data-value="${id}" aria-pressed="${s.frame===id}">${framePic(id,360)}<span class="slide-index">${String(i+1).padStart(2,"0")}</span><b>${h(def.title)}</b><small>${h(METHOD[def.method])}</small>
        <span class="vs-chips">${chip(state.visual.status,"Композиция: ")}${def.text==="none"?"":chip(state.text.status,def.text==="data"?"Данные: ":"Текст: ")}${err?`<span class="vs-chip st-missing">Ошибок: ${err}</span>`:""}${r?`<span class="vs-chip st-changes">Замечание</span>`:""}</span></button>`;}).join("");
    const f=s.frame,def=V.frameDef(f),i=order().indexOf(f);
    return `<div class="vs-board">${tiles}</div><div class="vs-board-detail"><div><span class="vs-kicker">Кадр ${i+1} · ${h(METHOD[def.method])}</span><h3>${h(def.title)}</h3></div><p><b>${h(def.goal)}.</b> ${h(def.check)}</p>
      <div class="vs-order">${btn("vs-move","",{value:f+":-1",cls:"icon-button",symbol:"prev",title:"Показывать раньше",disabled:i===0})}${btn("vs-move","",{value:f+":1",cls:"icon-button",symbol:"next",title:"Показывать позже",disabled:i===order().length-1})}</div></div>`;
  }
  function storyboardInspector(){
    const rm=remarks();
    return `<div class="panel-head inspector-head"><div class="head-label">${icon("stack",19)}<h2>Серия PDP · 2200</h2></div><span class="micro">5 кадров</span></div><div class="inspector-body">
      ${block("Замечания",rm.length?rm.map(remarkHTML).join(""):`<p class="micro">Замечаний нет. Возвраты на доработку из Content Manager появятся здесь со ссылкой на кадр.</p>`)}
      ${block("Шаблон серии",`<p class="form-note">«PDP · 5 кадров» · ${h(src().series.guideVersion)} · данные ${h(D.product.dataVersion)}</p><p class="micro">Порядок меняется стрелками под раскадровкой. Решения по кадрам при перестановке сохраняются.</p>`)}</div>`;
  }
  function variantsStage(){
    const s=st(),f=src().frames["fr-facts"],pick=s.pick||f.variant,ref=V.versions(vs(),"a-ref-claims")[0],refDef=V.assetDef("a-ref-claims");
    const preview=v=>({...src(),frames:{...src().frames,"fr-facts":{...f,variant:v}}});
    const big=v=>pic(`var:${v}:${V.textHash(src(),"fr-facts",locale())}:${V.hash(f.pack)}:${f.bgShift}:${f.substrate}:${locale()}:720`,()=>R.frame(preview(v),"fr-facts",720,locale()).then(r=>r.canvas),"vs-frame-img","Вариант "+D.factVariants.find(x=>x.id===v).label);
    const cur=D.factVariants.find(x=>x.id===pick);
    const choices=D.factVariants.map(v=>`<button type="button" class="vs-choice" data-action="vs-pick" data-value="${v.id}" aria-pressed="${v.id===pick}">${pic(`var:${v.id}:${V.textHash(src(),"fr-facts",locale())}:${V.hash(f.pack)}:${f.bgShift}:${f.substrate}:${locale()}`,()=>R.frame(preview(v.id),"fr-facts",360,locale()).then(r=>r.canvas),"","Вариант "+v.label)}<b>${h(v.label)}</b><small>${v.id===f.variant?"● В черновике":v.id===pick?"● Выбран для сравнения":"○ Сравнить"}</small></button>`).join("");
    return `<div class="vs-side vs-compare-pair"><figure class="vs-frame-view"><div class="vs-frame-box"><img src="${h(ref.src)}" alt="Эталон кадра «Факты»" class="vs-frame-img"></div><figcaption>Эталон · ${h(refDef.origin)} · ${h(ref.id)}</figcaption></figure>
      <figure class="vs-frame-view"><div class="vs-frame-box">${big(pick)}</div><figcaption>${pick===f.variant?"Черновик":"Вариант"} · ${h(cur.label)} · ${h(cur.origin)}</figcaption></figure></div>
      <div class="vs-choices" role="group" aria-label="Варианты фона">${choices}</div><p class="micro vs-center">Одинаковый масштаб, упаковка, текст ${locale().toUpperCase()} и подложка. Эталон показывает композицию и стиль, не данные.</p>`;
  }
  function variantsInspector(){
    const s=st(),f=vs().frames["fr-facts"],pick=D.factVariants.find(v=>v.id===(s.pick||f.variant)),state=V.frameState(vs(),"fr-facts",locale());
    const keeps=[["Упаковка",pick.kind==="layers"?`слой из исходника ${f.pack.version} · защищён`:"внутри цельного снимка"],["Текст "+locale().toUpperCase(),"отдельный слой, не меняется"],["Подложка",f.substrate?"включена":"выключена"],["Фон",pick.label+" · "+V.assetDef(pick.asset).label+" · v1"]];
    return `<div class="panel-head inspector-head"><div class="head-label">${icon("image",19)}<h2>3. Факты · фон</h2></div>${chip(state.visual.status)}</div><div class="inspector-body">
      ${block("Что меняется",`<ul class="vs-keeps">${keeps.map(([a,b])=>`<li><b>${h(a)}</b><small>${h(b)}</small></li>`).join("")}</ul><p class="micro">${h(pick.origin)}. Генерация окружения через сервер — следующий этап.</p>`)}
      ${block("Решения",`<p class="micro">«Применить» меняет только черновик. Композицию затем принимает дизайнер на шаге «Проверка», формулировку — маркетолог в Content Manager.</p>`)}</div>`;
  }
  function readyReviewInspector(r){
    return `<div class="panel-head inspector-head"><div class="head-label">${icon("check",19)}<h2>Проверка серии</h2></div><span class="micro">Figma · только просмотр</span></div><div class="inspector-body">
      ${coverBlock(true)}${auditBlock()}
      ${block("Кадры серии",readySource(r))}
      ${block("Черновики",`<p class="micro">Серия «${h(D.product.name.ru)}» (артикул 2200), её черновики, решения и передачи в Content Manager не меняются. Обложка этой серии хранится отдельно.</p>`)}</div>`;
  }
  function reviewInspector(checks){
    if(figma())return readyReviewInspector(figma());
    const reasons=handoverReasons(checks),rm=remarks(),sub=vs().submissions.at(-1);
    const rows=order().map(id=>{const s=V.frameState(vs(),id,locale()),err=(checks[id]||[]).filter(c=>c.level==="error").length,value=["frame:"+id,"visual",V.visualHash(vs(),id),""].join("|");
      return `<li><span><b>${h(frameTitle(id))}</b><small>${chip(s.visual.status,"Композиция: ")}${err?` <em class="vs-err">ошибок ${err}</em>`:""}</small></span>${s.visual.status==="approved"?`<span class="micro">✓</span>`:err?btn("vs-goto","К ошибкам",{value:id,cls:"small-link"}):btn("vs-approve","Принять композицию",{value,cls:"outline"})}</li>`;}).join("");
    return `<div class="panel-head inspector-head"><div class="head-label">${icon("check",19)}<h2>Проверка дизайнера</h2></div>${reasons.length?`<span class="vs-chip st-changes">Осталось: ${reasons.length}</span>`:chip("approved")}</div><div class="inspector-body">
      ${coverBlock(true)}${auditBlock()}
      ${block("Композиция кадров",`<ul class="vs-accept">${rows}</ul><p class="micro">Дизайнер (демо) принимает композицию конкретной версии кадра. После смены фона или упаковки кадр снова ждёт решения.</p>`)}
      ${reasons.length?block("До передачи",`<ul class="vs-reasons">${reasons.map(x=>`<li>${btn("vs-goto",h(x.text),{value:x.frame,cls:"small-link"})}</li>`).join("")}</ul>`):""}
      ${rm.length?block("Замечания",rm.map(remarkHTML).join("")):""}
      ${block("Передачи",sub?`<ul class="vs-history">${vs().submissions.slice().reverse().slice(0,4).map(x=>`<li><b>№${x.n}</b> · ${date(x.date)} · ${h(x.locale.toUpperCase())}<small>${x.changed.length?"Изменено: "+x.changed.map(id=>V.frameDef(id).title).join(", "):"Без изменений"}</small></li>`).join("")}</ul>`:`<p class="micro">Серия ещё не передавалась.</p>`)}
      ${btn("vs-step","Вернуться к вариантам",{value:"variants",cls:"outline",symbol:"prev"})}</div>`;
  }
  function exportStage(){
    const web=D.placements["pdp-gallery"].export.web;
    return `<div class="vs-kit">${order().map((id,i)=>{const n=String(i+1).padStart(2,"0"),slug=V.frameDef(id).role;return `<figure>${framePic(id,360)}<figcaption><b>${n} · ${h(V.frameDef(id).title)}</b><small>master/${n}_${slug}_2200_${locale()}.png · 2000²</small><small>web/${n}_${slug}_2200_${locale()}.webp · ${web.size}² · до 400 КБ</small></figcaption></figure>`;}).join("")}</div>
      <p class="micro vs-center">Порядок файлов совпадает с порядком серии. В архив добавляется manifest.json с версиями кадров, источниками и решениями.</p>`;
  }
  function exportInspector(checks){
    const r=readiness(checks),sub=vs().submissions.at(-1);
    return `<div class="panel-head inspector-head"><div class="head-label">${icon("down",19)}<h2>Комплект</h2></div>${r.ready?chip("approved"):`<span class="vs-chip st-changes">Блокировок: ${r.reasons.length}</span>`}</div><div class="inspector-body">
      ${block("Состав комплекта",`<p class="form-note">Мастер-файлы: 5 × PNG 2000 × 2000 px<br>Для сайта: 5 × WebP 1200 × 1200 px, качество ${st().quality}, до 400 КБ</p>`)}
      ${block("Что держит выгрузку",r.reasons.length?`<ul class="vs-reasons">${r.reasons.map(x=>`<li>${x.frame?btn("vs-goto",h(x.text),{value:x.frame,cls:"small-link"}):h(x.text)}</li>`).join("")}</ul>`:`<p class="vs-ok">${icon("check",15)} Все решения получены. Контент-менеджер может скачать комплект.</p>`)}
      ${block("Передача",sub?`<p class="micro">Последняя передача №${sub.n} · ${date(sub.date)} · ${h(sub.locale.toUpperCase())}</p>`:`<p class="micro">Серия ещё не передана.</p>`)}
      ${block("Сцена для баннера",`<p class="micro">Отдельный перенос: кадр 2 или 3 без текста галереи попадает в промобаннер. Оффер и CTA берутся из кампании.</p>${btn("vs-to-banner","Примерить кадр «Факты» в баннере…",{value:"fr-facts",cls:"outline",symbol:"layers"})}`)}</div>`;
  }
  async function labStage(checks,token){
    const s=st();
    switch(s.step){
      case "article":return articleStage();
      case "storyboard":return storyboardStage(checks);
      case "editor":return frameStage(s.frame,checks[s.frame],token);
      case "variants":return s.frame==="fr-facts"?variantsStage():`<div class="vs-noref">У кадра «${h(V.frameDef(s.frame).title)}» нет вариантов фона. ${h(METHOD[V.frameDef(s.frame).method])}.</div>`;
      case "review":return buyerStage();
      case "export":return exportStage();
    }
  }
  function labInspector(checks){
    const s=st();
    switch(s.step){
      case "article":return articleInspector();
      case "storyboard":return storyboardInspector();
      case "editor":return frameInspector(s.frame,checks[s.frame]);
      case "variants":return s.frame==="fr-facts"?variantsInspector():frameInspector(s.frame,checks[s.frame]);
      case "review":return reviewInspector(checks);
      case "export":return exportInspector(checks);
    }
  }
  async function renderLabGallery(root,token,checks){
    const s=st(),fig=figma();
    /* A Figma series has only the choice of the product and the buyer preview. */
    if(fig&&!["article","review"].includes(s.step))s.step="review";
    const [kicker,title,lead]=stepCaption(),ready=activeProduct().ready;
    const head=`<div class="panel-head vs-route-head"><div class="vs-caption"><span class="vs-kicker">${h(kicker)}</span><h2>${h(title)}</h2><p>${h(lead)}</p></div>
      <div class="head-actions"><label class="locale-pick">${icon("globe",15)}${select("ui.locale",Object.fromEntries(Object.keys(M.LANGUAGES).map(k=>[k,k.toUpperCase()])),locale(),"Язык")}</label></div></div>
      <nav class="vs-steps" aria-label="Этапы галереи товара">${STEPS.map(([k,v],i)=>`<button type="button" data-action="vs-step" data-value="${k}" aria-current="${k===s.step?"step":"false"}" ${(!ready&&k!=="article")||(fig&&!["article","review"].includes(k))?"disabled":""}><i>${String(i+1).padStart(2,"0")}</i>${v}</button>`).join("")}</nav>`;
    const stage=await labStage(checks,token);if(stage===null||token!==renderToken)return;
    const ribbon=fig?`<div class="panel-head"><div class="head-label"><h2>Кадры серии</h2><span class="count">${fig.frames.length}</span></div><span class="micro">Открывает кадр в превью покупателя</span></div>
      <div class="slide-list">${fig.frames.map((f,i)=>`<button class="slide-card" data-action="vs-rs-open" data-value="${i}"><span class="slide-index">${String(i+1).padStart(2,"0")}</span><span class="vs-mini"><img src="${h(f.src)}" alt=""></span><span class="card-info"><b>${h(f.title)}</b><small>Figma · слой «${h(f.layer)}»${f.text==="embedded"?" · текст в изображении":""}</small></span></button>`).join("")}</div>`
      :`<div class="panel-head"><div class="head-label"><h2>Кадры серии</h2><span class="count">${order().length}</span></div><span class="micro">Прямой вход в любой кадр</span></div>
      <div class="slide-list">${order().map(id=>{const st2=V.frameState(vs(),id,locale()),err=(checks[id]||[]).some(c=>c.level==="error");
        return `<button class="slide-card" data-action="vs-frame" data-value="${id}" aria-pressed="${["editor","variants"].includes(s.step)&&s.frame===id}"><span class="slide-index">${String(num(id)).padStart(2,"0")}</span><span class="vs-mini">${framePic(id,120)}</span><span class="card-info"><b>${h(V.frameDef(id).title)}</b><small>${dot(st2.visual.status)} композиция ${dot(st2.text.status)} текст${err?` <em class="vs-err">ошибка</em>`:""}</small></span></button>`;}).join("")}</div>`;
    commit(root,shell(head,stage,stepFooter(checks),ribbon,labInspector(checks)),token);
  }

  /* ================= CONTENT MANAGER: the version received from Design Lab ================= */
  function submissionBanner(){
    const list=vs().submissions||[],sub=openSub(),s=st();
    if(!sub)return `<div class="vs-received none">${icon("info",16)}<span><b>Design Lab ещё не передавал серию.</b> Показан рабочий черновик. Решения можно принимать, но версию для согласования передаёт дизайнер.</span></div>`;
    const drift=V.driftFrom(vs(),sub,sub.locale);
    const picker=list.length>1?`<label class="vs-subpick">${select("vs.sub",Object.fromEntries(list.slice().reverse().map(x=>[x.id,"Версия №"+x.n+" · "+date(x.date)])),sub.id,"Переданная версия")}</label>`:"";
    return `<div class="vs-received">${icon("layers",16)}<span><span><b>Версия №${sub.n} из Design Lab</b> · ${h(sub.author)} · ${date(sub.date)} · ${h(sub.locale.toUpperCase())}${sub.changed.length&&sub.n>1?` · изменено: ${h(sub.changed.map(id=>V.frameDef(id).title).join(", "))}`:""}</span>
      ${drift.length?`<small class="vs-drift">После передачи дизайнер изменил: ${h(drift.map(id=>V.frameDef(id).title).join(", "))}. Здесь показана переданная версия №${sub.n}.</small>`:""}${sub.locale!==locale()?`<small class="vs-drift">Передана для ${h(sub.locale.toUpperCase())}. Сейчас открыт ${h(locale().toUpperCase())}.</small>`:""}</span>
      ${picker}${s.screen==="frame"?btn("vs-open-lab","Открыть кадр в Design Lab",{value:s.frame+":editor",cls:"small-link",symbol:"arrow"}):""}</div>`;
  }
  /* ----- series screen ----- */
  function seriesStage(checks){
    const s=st(),views={frames:"Кадры",buyer:"Превью покупателя"};
    const tools=`<div class="stage-tools"><div class="segment">${Object.entries(views).map(([k,v])=>btn("vs-view",v,{value:k,pressed:s.view===k})).join("")}</div><span class="micro">Язык ${locale().toUpperCase()}</span></div>`;
    if(s.view==="buyer")return tools+buyerStage();
    return tools+`<div class="vs-series">${order().map((id,i)=>{const def=V.frameDef(id),state=V.frameState(src(),id,locale()),err=(checks[id]||[]).filter(c=>c.level==="error").length;
      return `<article class="vs-fcard"><button type="button" class="vs-fimg" data-action="vs-frame" data-value="${id}" aria-label="Открыть кадр ${h(def.title)}">${framePic(id,360)}<span class="slide-index">${String(i+1).padStart(2,"0")}</span></button>
        <div class="vs-fbody"><b>${h(def.title)}</b><small>${h(def.goal)}</small><div class="vs-chips">${chip(state.visual.status,"Композиция: ")}${chip(state.text.status,def.text==="data"?"Данные: ":"Текст: ")}${err?`<span class="vs-chip st-missing">Ошибок: ${err}</span>`:`<span class="vs-chip st-approved">Проверки ✓</span>`}</div>
        <div class="vs-order">${btn("vs-move","",{value:id+":-1",cls:"icon-button",symbol:"prev",title:"Сдвинуть раньше",disabled:i===0})}${btn("vs-move","",{value:id+":1",cls:"icon-button",symbol:"next",title:"Сдвинуть позже",disabled:i===order().length-1})}${btn("vs-frame","Открыть",{value:id,cls:"small-link"})}</div></div></article>`;}).join("")}</div>`;
  }
  /* The series through the buyer's eyes: site (Desktop, Tablet in both orientations, Mobile) and app. */
  function buyerStage(){return P.html(curCtx());}
  function seriesInspector(checks){
    const r=readiness(checks),ex=exportState,web=D.placements["pdp-gallery"].export.web;
    const rows=order().map(id=>{const s=V.frameState(src(),id,locale()),err=(checks[id]||[]).filter(c=>c.level==="error").length;
      return `<tr><td><button class="small-link" data-action="vs-frame" data-value="${id}">${h(frameTitle(id))}</button></td><td>${dot(s.visual.status)}</td><td>${dot(s.text.status)}</td><td>${err?`<span class="vs-err">${err}</span>`:"✓"}</td></tr>`;}).join("");
    const reasons=r.reasons.length?`<ul class="vs-reasons">${r.reasons.map(x=>`<li>${x.frame?`<button class="small-link" data-action="vs-goto" data-value="${x.frame}">${h(x.text)}</button>`:h(x.text)}</li>`).join("")}</ul>`:`<p class="vs-ok">${icon("check",15)} Все обязательные кадры готовы, версии совпадают, согласования получены.</p>`;
    const files=ex?.results?`<table class="vs-files"><thead><tr><th>Файл</th><th>Размер</th><th>Вес</th></tr></thead><tbody>${ex.results.map(f=>`<tr class="${f.over?"over":""}"><td>${h(f.name)}</td><td>${f.width}×${f.height}</td><td>${kb(f.bytes)}${f.over?" &gt; 400":""}</td></tr>`).join("")}</tbody></table>${ex.warnings.length?`<ul class="vs-warn">${ex.warnings.map(w=>`<li>${h(w)}</li>`).join("")}</ul>`:""}`:"";
    const set=r.set;
    return `<div class="panel-head inspector-head"><div class="head-label">${icon("stack",19)}<h2>Готовность серии</h2></div>${r.ready?chip("approved"):`<span class="vs-chip st-changes">Блокировок: ${r.reasons.length}</span>`}</div><div class="inspector-body">
      ${st().view==="buyer"?coverBlock(false)+auditBlock():""}
      ${block("Статусы · "+locale().toUpperCase(),`<table class="vs-status"><thead><tr><th>Кадр</th><th>Визуал</th><th>Текст</th><th>Ошибки</th></tr></thead><tbody>${rows}</tbody></table>`)}
      ${block("Комплект и порядок",`<p class="micro">Порядок кадров и полнота серии. Решения по содержанию кадров при перестановке сохраняются.</p>`+decisionBox("series:"+src().series.id,"set",V.seriesHash(src()),"",set,"Сформировать комплект",r.reasons.some(x=>x.frame)?"Комплект формируется, когда согласованы все обязательные кадры":""))}
      ${block("Финальная выгрузка",`<p class="micro">Мастер PNG 2000 × 2000 · веб ${web.size} × ${web.size} WebP · лимит 400 КБ на файл. Профиль пилота, согласовать с каталогом.</p>
        <div class="range-control"><span>Качество WebP<output>${st().quality}</output></span><input type="range" min="50" max="95" step="1" value="${st().quality}" data-bind="vs.quality" aria-label="Качество WebP"></div>
        <div class="vs-export-buttons">${btn("vs-check-files",ex?.busy?"Проверка…":"Проверить файлы",{cls:"outline",symbol:"ruler",disabled:!!ex?.busy})}${btn("vs-zip","Скачать комплект",{cls:"primary",symbol:"down",disabled:!!ex?.busy})}</div>
        ${r.ready?"":`<p class="vs-alert">${icon("alert",15)} Финальный экспорт заблокирован. До готовности не хватает:</p>`}${reasons}${files}`)}
      ${block("Выпуски",src().releases.length?`<ul class="vs-history">${src().releases.slice().reverse().map(x=>`<li><b>${h(x.status)}</b> · ${date(x.date)} · ${h(x.locale.toUpperCase())} · ${x.files} файлов<small>${h(x.name)}</small></li>`).join("")}</ul>`:`<p class="micro">Выгрузок пока нет. «Выгружено» ≠ «Опубликовано»: публикацию подтверждает принимающая система.</p>`)}
      ${block("Журнал",`<ul class="vs-history">${src().log.slice(-8).reverse().map(x=>`<li>${date(x.date)} · ${h(x.text)}</li>`).join("")||"<li>Пока пусто</li>"}</ul>`)}
    </div>`;
  }

  /* ----- frame screen ----- */
  function reference(id){return id==="fr-facts"?"a-ref-claims":id==="fr-comp"?"a-ref-composition":null;}
  async function frameStage(id,checks,token){
    const s=st(),compares={frame:"Кадр",side:"Рядом с эталоном",mobile:"Mobile 360",actual:"1:1"};
    const res=await R.frame(src(),id,1200,locale());if(token!==renderToken)return null;
    const m=res.metrics;
    const bgOff=id==="fr-facts"&&s.bgOff&&lab(),layered=id==="fr-facts"&&D.factVariants.find(v=>v.id===src().frames[id].variant)?.kind==="layers";
    const tools=`<div class="stage-tools"><div class="segment">${Object.entries(compares).map(([k,v])=>btn("vs-compare",v,{value:k,pressed:s.compare===k})).join("")}</div><div class="vs-tool-row">${id==="fr-facts"&&lab()?btn("vs-bg-off","Без окружения",{pressed:bgOff,disabled:!layered,title:layered?"Скрыть фон и показать продукт из исходного фото":"Цельный снимок: фон не отделён от продукта"}):""}${btn("vs-overlays","Поля и границы",{pressed:s.overlays})}</div></div>`;
    const overlays=s.overlays?overlayHTML(id,m,checks):"";
    const main=`<figure class="vs-frame-view"><div class="vs-frame-box">${framePic(id,1200,"vs-frame-img",locale(),bgOff?{background:false}:{})}${overlays}</div><figcaption>${bgOff?"Окружение скрыто · слой упаковки из исходника "+h(src().frames[id].pack.version)+" · текст и подложка без изменений":h(variantCaption(id))}</figcaption></figure>`;
    if(s.compare==="side"){
      const ref=reference(id),refVer=ref?V.versions(src(),ref)[0]:null;
      return tools+`<div class="vs-side">${main}<figure class="vs-frame-view"><div class="vs-frame-box">${refVer?`<img src="${h(refVer.src)}" alt="Эталон" class="vs-frame-img">`:`<div class="vs-noref">Эталон для этого кадра не задан</div>`}</div><figcaption>${refVer?h(V.assetDef(ref).label)+" · "+h(V.assetDef(ref).origin):"—"}</figcaption></figure></div><p class="micro vs-center">Одинаковый масштаб. Эталон показывает композицию и стиль, не данные.</p>`;
    }
    if(s.compare==="mobile")return tools+`<div class="vs-phone-wrap"><div class="vs-phone" style="width:360px"><div class="vs-phone-bar"><span>‹</span><b>coral club</b><span>♡</span></div><div class="vs-phone-slide single">${framePic(id,720)}</div><div class="vs-phone-info"><b>${h(D.product.name.ru)}</b><small>Кадр ${num(id)} из ${order().length}</small></div></div><p class="micro vs-phone-note">Кадр в карточке 360 CSS px: проверьте читаемость пунктов на телефоне.</p></div>`;
    if(s.compare==="actual")return tools+`<div class="vs-actual">${framePic(id,1200,"vs-actual-img")}</div><p class="micro vs-center">Просмотр 1:1 · веб-версия 1200 × 1200 px. Мастер 2000 px строится при выгрузке.</p>`;
    return tools+main;
  }
  function variantCaption(id){
    if(id==="fr-facts"){const v=D.factVariants.find(x=>x.id===src().frames[id].variant);return `Черновик · ${v.label} · ${v.origin}`;}
    if(id==="fr-pack")return "Шаблон предметной фотографии · общий со сценой каталога";
    if(id==="fr-comp")return src().productState.composition==="connected"?"Таблица из данных "+D.product.dataVersion:"Источник состава не подключён";
    const ref=src().frames[id].source;return `Импорт · ${V.assetDef(ref.asset).label} · ${ref.version}`;
  }
  function overlayHTML(id,m,checks){
    const pct=v=>(v*100).toFixed(3)+"%";
    let out="";
    if(id==="fr-facts"&&src().rules.pdpTest){const g=D.placements["pdp-gallery"].text.margin;out+=`<i class="vs-guide" style="left:${pct(g)};top:${pct(g)};right:${pct(g)};bottom:${pct(g)}"></i>`;}
    if(m.product)out+=`<i class="vs-obox product" style="left:${pct(m.product.x)};top:${pct(m.product.y)};width:${pct(m.product.width)};height:${pct(m.product.height)}" data-label="упаковка"></i>`;
    if(m.text){const t=m.text,bad=(checks||[]).find(c=>c.id==="margin-left"&&c.level==="error");
      out+=`<i class="vs-obox text ${bad?"bad":""}" style="left:${pct(t.left/1200)};top:${pct(t.top/1200)};width:${pct((t.right-t.left)/1200)};height:${pct((t.bottom-t.top)/1200)}" data-label="текст"></i>`;
      if(bad){const pp=(bad.gap*100).toLocaleString("ru",{maximumFractionDigits:1});
        out+=`<i class="vs-gap" style="left:${pct(t.left/1200)};top:${pct(t.top/1200)};width:${pct(bad.gap)};height:${pct((t.bottom-t.top)/1200)}"></i>`;
        out+=`<span class="vs-fix" style="left:${pct(t.left/1200)};top:${pct(t.bottom/1200)}">${h(bad.element)}: не хватает ${pp} п.п. · ${h(bad.text.split(". ").pop())}</span>`;}}
    return `<div class="vs-overlays" aria-hidden="true">${out}</div>`;
  }
  function frameInspector(id,checks){
    const s=st(),method=V.frameDef(id).method;
    const tabs=lab()?{task:"Задание",...(method==="import"?{variants:"Версии"}:{}),layers:method==="table"?"Данные":"Слои и текст",checks:"Проверки"}:{task:"Задание",variants:"Варианты",layers:method==="table"?"Данные":"Слои и текст",checks:"Проверки"};
    if(!tabs[s.tab])s.tab="task";
    const state=V.frameState(src(),id,locale());
    const body=s.tab==="task"?taskTab(id):s.tab==="variants"?variantsTab(id):s.tab==="layers"?layersTab(id,state):checksTab(id,checks,state);
    return `<div class="panel-head inspector-head"><div class="head-label">${icon(lab()?"lab":"image",19)}<h2>${h(frameTitle(id))}</h2></div><span class="index-tag">${chip(state.visual.status)}</span></div>
      <div class="inspector-tabs" role="group" aria-label="Раздел кадра">${Object.entries(tabs).map(([k,v])=>btn("vs-tab",v,{value:k,pressed:s.tab===k})).join("")}</div><div class="inspector-body">${body}</div>`;
  }
  function sourceRow(ref,label){
    const def=V.assetDef(ref.asset),ver=V.version(src(),ref),last=V.latest(src(),ref.asset);
    return `<div class="vs-srcrow"><b>${h(label)}</b><small>${h(def.label)} · ${h(ref.version)} · ${ver?ver.width+" × "+ver.height+" px":"нет файла"}</small><small>${h(def.origin)}</small>${last.id!==ref.version?`<span class="vs-chip st-recheck">Источник обновлён: ${h(last.id)}</span>`:""}</div>`;
  }
  function taskTab(id){
    const def=V.frameDef(id),f=src().frames[id];
    const sources=[];
    if(def.method==="template")sources.push(sourceRow(src().packshot.source,"Упаковка"));
    if(def.method==="import")sources.push(sourceRow(f.source,"Импорт"));
    if(def.method==="layers"){const v=D.factVariants.find(x=>x.id===f.variant);sources.push(sourceRow({asset:v.asset,version:"v1"},"Фон"));if(v.kind==="layers")sources.push(sourceRow(f.pack,"Слой упаковки"));}
    const ref=reference(id);if(ref)sources.push(sourceRow({asset:ref,version:"v1"},"Эталон"));
    const data=def.method==="table"?block("Данные состава",`<p class="form-note">${h(D.product.dataSource)}</p>`+toggle("Источник состава подключён (демо)","vs.composition",src().productState.composition==="connected")+`<p class="micro">Выключите, чтобы увидеть статус «Нужен источник» и блокировку выгрузки.</p>`):"";
    return block("Назначение",`<p class="form-note"><b>${h(def.goal)}.</b> ${h(def.check)}</p><p class="micro">Способ: ${({template:"шаблон из исходника",import:"импорт подготовленного кадра",layers:"сборка из слоёв",table:"таблица из данных"})[def.method]} · обязательный кадр · id ${h(id)}</p>`)
      +block("Товар",`<p class="form-note">${h(D.product.name.ru)} · ${h(D.product.pack.ru)}<br>${h(D.product.size)}</p><p class="micro">${h(D.product.frameRule)}</p><p class="micro">Данные ${h(D.product.dataVersion)} · ${h(src().series.guideVersion)}</p>`)
      +data+block("Источники",sources.join(""))
      +block("Alt-текст · "+locale().toUpperCase(),field("Описание изображения","vs.alt."+id,src().alt[locale()]?.[id]||"",{multi:true}))
      +(["fr-inside","fr-facts"].includes(id)?block("Использование",`<p class="micro">Сцена без текста PDP подходит для промобаннера: B на Desktop, A/C на Mobile.</p>`+btn("vs-to-banner","Примерить в баннере…",{value:id,cls:"outline",symbol:"layers"})):"");
  }
  function variantsTab(id){
    const f=src().frames[id];
    if(id!=="fr-facts"){
      if(id==="fr-pack")return block("Варианты",`<p class="form-note">Кадр собирается шаблоном предметной фотографии. Масштаб, опорную линию и тень настройте в превью каталога.</p>`+btn("object","Открыть каталог",{value:"catalog",cls:"outline",symbol:"grid"}));
      if(id==="fr-comp")return block("Варианты",`<p class="form-note">Таблица строится из структурированных данных. Вариантов оформления в пилоте нет.</p>`);
      const list=V.versions(src(),f.source.asset);
      return block("Версии импорта",list.map(v=>`<div class="vs-variant ${v.id===f.source.version?"sel":""}"><img src="${h(v.src)}" alt=""><span><b>${h(v.id)} · ${v.width} × ${v.height}</b><small>${h(v.note||"")}</small></span>${v.id===f.source.version?`<span class="vs-chip st-approved">В черновике</span>`:btn("vs-import-version","Применить",{value:id+":"+v.id,cls:"outline"})}</div>`).join("")+`<p class="micro">Импорт подготовленных вариантов. Генерация окружения через сервер — следующий этап.</p>`);
    }
    const editable=lab();
    return block("Варианты сцены",`<p class="micro">Одинаковые упаковка, текст, подложка и кадр. Меняется только фон.</p><div class="vs-variants">${D.factVariants.map(v=>{const on=v.id===f.variant;
      const preview={...src(),frames:{...src().frames,"fr-facts":{...f,variant:v.id}}};
      return `<div class="vs-variant-card ${on?"sel":""}">${pic(`var:${v.id}:${V.textHash(src(),id,locale())}:${V.hash(f.pack)}:${f.bgShift}:${f.substrate}:${locale()}`,()=>R.frame(preview,id,360,locale()).then(r=>r.canvas),"","Вариант "+v.label)}<b>${h(v.label)}</b><small>${h(v.origin)}</small>${on?`<span class="vs-chip st-approved">В черновике</span>`:editable?btn("vs-variant","Применить к черновику",{value:v.id,cls:"outline"}):`<span class="micro">Применяет дизайнер в Design Lab</span>`}</div>`;}).join("")}</div>
      <p class="micro">«Применить» меняет черновик. «Утвердить» фиксирует решение о конкретной версии. Генерация окружения через сервер — следующий этап.</p>`);
  }
  function layersTab(id,state){
    const f=src().frames[id],def=V.frameDef(id),edit=lab();
    if(id==="fr-inside"){
      const c=f.crop;
      return block("Кадр импорта",(edit?rangeInput("Сдвиг по X","vs.inside.x",Math.round(c.x*100),0,100,"%")+rangeInput("Сдвиг по Y","vs.inside.y",Math.round(c.y*100),0,100,"%")+rangeInput("Масштаб","vs.inside.zoom",Math.round(c.zoom*100),100,200,"%"):`<p class="form-note">Кадрирование импорта — в Design Lab.</p>`)+`<p class="micro">Позиция хранится в долях доступного сдвига.</p>`);
    }
    if(def.method==="table")return compositionTab();
    if(def.method!=="layers")return block("Слои",`<p class="form-note">${id==="fr-pack"?"Фон #EFEFEF · контактная тень · упаковка (защищена). Шаблон настраивается в каталоге.":"Цельный файл: текст встроен в изображение. Изменения — новой версией импорта."}</p>`);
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
    const packVer=V.version(vs(),f.pack),demoSource=V.assetDef(f.pack.asset).origin.startsWith("Демо")&&!packVer?.blobId;
    const source=block("Исходное предметное фото",`<div class="vs-srcrow"><b>${h(V.assetDef(f.pack.asset).label)}</b><small>${h(f.pack.version)} · ${packVer?packVer.width+" × "+packVer.height+" px":"нет файла"}</small>${demoSource?`<span class="vs-chip st-missing">Нужен подлинный исходник</span>`:""}</div>
      ${edit?`<label class="outline file-pick">${icon("upload",15)} Загрузить предметное фото<input type="file" data-vs-upload="${h(f.pack.asset)}" accept="image/png,image/jpeg,image/webp"></label><p class="micro">Новая версия попадёт в медиатеку. В кадр — только после «Применить».</p>`:""}`);
    return block("Порядок слоёв",layers)+source+block("Текст · "+locale().toUpperCase(),text)+block("Подложка и фон",toggle("Защитная подложка под текстом","vs.facts.substrate",f.substrate)+bg+(edit?"":`<p class="micro">Фон и положение упаковки меняет дизайнер в Design Lab.</p>`))+(variant.kind==="layers"?block("Упаковка",pack):"");
  }
  function compDiffHTML(diff){
    return `<div class="vs-comp-diff" aria-live="polite">${diff.length?`<ul class="vs-diffs">${diff.map(d=>`<li>${h(d.text)}</li>`).join("")}</ul><p class="micro">Расхождения блокируют подтверждение данных и выгрузку.</p>`:`<p class="vs-ok">${icon("check",15)} Импорт совпадает с данными артикула.</p>`}</div>`;
  }
  /* Typing in an import cell keeps focus: only the row marks and the list of differences are redrawn. */
  function refreshCompDiff(){
    const box=$(".vs-comp-diff");if(!box)return;
    const diff=V.compDiff(src()),rows=V.compRows();box.outerHTML=compDiffHTML(diff);
    document.querySelectorAll(".vs-comp tbody tr").forEach((tr,i)=>tr.classList.toggle("bad",diff.some(d=>d.row===rows[i]?.name)));
  }
  function compositionTab(){
    const connected=src().productState.composition==="connected",imp=vs().compImport,diff=V.compDiff(src()),src0=V.compRows(),edit=true;
    const table=`<table class="vs-comp"><thead><tr><th>Строка</th><th>Данные артикула</th>${imp.enabled?"<th>Импорт</th>":""}</tr></thead><tbody>${src0.map((r,i)=>{const got=imp.rows[i]||{},bad=diff.find(d=>d.row===r.name);
      return `<tr class="${bad?"bad":""}"><td>${h(r.name)}</td><td class="n">${h(r.value)} ${h(r.unit)}</td>${imp.enabled?`<td><span class="vs-imp"><input type="text" inputmode="decimal" data-bind="vs.imp.value.${i}" value="${h(got.value??"")}" aria-label="Импорт: ${h(r.name)}, значение"><input type="text" data-bind="vs.imp.unit.${i}" value="${h(got.unit??"")}" aria-label="Импорт: ${h(r.name)}, единица"></span></td>`:""}</tr>`;}).join("")}</tbody></table>`;
    return block("Источник данных",`<p class="form-note">${h(D.product.dataSource)}</p><p class="micro">Артикул 2200 · версия данных ${h(D.product.dataVersion)}</p>`+toggle("Данные артикула подключены (демо)","vs.composition",connected)+(connected?"":`<p class="vs-alert">${icon("alert",15)} Нужен источник: таблица не собирается из пустых или придуманных значений. Выгрузка заблокирована.</p>`))
      +(connected?block("Таблица и импорт",toggle("Сравнить с тестовым импортом","vs.imp.enabled",imp.enabled)+table
        +(imp.enabled?compDiffHTML(diff):`<p class="micro">Кадр «Состав» строится из данных артикула. Импорт (например, таблица из макета) сверяется построчно по значению и единице.</p>`)):"");
  }
  function rangeInput(label,bind,value,min,max,unit){return `<div class="range-control"><span>${h(label)}<output>${value}${unit}</output></span><input type="range" min="${min}" max="${max}" step="1" value="${value}" data-bind="${bind}" aria-label="${h(label)}"></div>`;}
  function numberInput(label,bind,value,min,max,step){return `<label class="field"><span>${h(label)}</span><input type="number" min="${min}" max="${max}" step="${step}" value="${value}" data-bind="${bind}"></label>`;}
  function checksList(list){
    const order={error:0,warn:1,manual:2,info:3,ok:4},labels={error:"Ошибка",warn:"Внимание",manual:"Вручную",info:"Справка",ok:"Пройдено"};
    return `<ul class="vs-checks">${list.slice().sort((a,b)=>order[a.level]-order[b.level]).map(c=>`<li class="lv-${c.level}"><span>${labels[c.level]}</span>${h(c.text)}</li>`).join("")}</ul>`;
  }
  function checksTab(id,checks,state){
    const def=V.frameDef(id),obj="frame:"+id;
    const text=def.text==="none"?`<p class="micro">Текст для этого кадра не требуется правилами размещения.</p>`:state.text.status==="missing"?`<p class="vs-alert">${icon("alert",15)} Нужен источник: данные состава артикула не подключены.</p>`:state.text.status==="untranslated"?`<p class="vs-alert">${icon("alert",15)} Нет текста для ${locale().toUpperCase()}.</p>`
      :decisionBox(obj,def.text==="data"?"data":"text",V.textHash(src(),id,locale()),locale(),state.text,def.text==="data"?"Подтвердить данные":"Утвердить текст "+locale().toUpperCase(),def.text==="data"&&V.compDiff(src()).length?"Есть расхождения импорта с данными артикула. Подтвердить нельзя до исправления":"");
    const history=src().decisions.filter(d=>d.object===obj).slice().reverse().map(d=>`<li><b>${h(V.STATUS[d.status])}</b> · ${h(d.kind==="visual"?"визуал":d.kind==="data"?"данные":"текст "+d.locale.toUpperCase())} · ${h(d.author)} · ${date(d.date)} · версия ${h(d.hash)}${d.comment?`<small>«${h(d.comment)}»</small>`:""}</li>`).join("");
    return block("Автоматические проверки",checksList(checks||[]))
      +block("Визуал",decisionBox(obj,"visual",V.visualHash(src(),id),"",state.visual,"Утвердить визуал"))
      +block(def.text==="data"?"Данные":"Текст · "+locale().toUpperCase(),text)
      +block("История решений",history?`<ul class="vs-history">${history}</ul>`:`<p class="micro">Решений пока нет.</p>`);
  }
  function decisionBox(object,kind,hashValue,loc,state,approveLabel,blocked=""){
    const d=state.decision,prev=state.previous;
    const info=state.status==="recheck"?`<p class="vs-alert">${icon("alert",15)} Изменено после решения от ${date(d.date)} (версия ${h(d.hash)} → ${h(hashValue)}). Нужна повторная проверка.</p>`:d?`<p class="micro">${h(d.author)} · ${date(d.date)} · версия ${h(d.hash)}${d.comment?` · «${h(d.comment)}»`:""}</p>`:"";
    const prevInfo=prev&&state.status==="recheck"?`<p class="micro">Последняя утверждённая версия ${h(prev.hash)} остаётся в истории.</p>`:"";
    const need=V.ROLE_FOR[kind],who=D.roles[need]+" (демо)";
    if(need==="designer"&&!lab())return `${chip(state.status)}${info}${prevInfo}<p class="micro">Композицию принимает ${h(who.toLowerCase())} в Design Lab.</p>${btn("vs-open-lab","Открыть в Design Lab",{value:(object.startsWith("frame:")?object.slice(6):st().frame)+":"+(object.startsWith("frame:")?"editor":"review"),cls:"small-link",symbol:"arrow"})}`;
    if(need!=="designer"&&lab())return `${chip(state.status)}${info}${prevInfo}<p class="micro">Решение принимает ${h(who.toLowerCase())} в Content Manager.</p>`;
    if(need!=="designer"&&st().role!==need)return `${chip(state.status)}${info}${prevInfo}<p class="micro">Решение принимает ${h(who.toLowerCase())}.</p>${btn("vs-role","Переключить роль: "+h(D.roles[need]),{value:need,cls:"small-link",symbol:"check"})}`;
    if(blocked)return `${chip(state.status)}${info}${prevInfo}<p class="vs-alert">${icon("alert",15)} ${h(blocked)}</p>`;
    const value=[object,kind,hashValue,loc].join("|");
    return `${chip(state.status)}${info}${prevInfo}<label class="field"><span>Комментарий · ${h(who)}</span><textarea rows="2" id="vs-comment-${h(kind)}" aria-label="Комментарий к решению" placeholder="Что исправить или почему утверждено"></textarea></label>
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
  /* ---------- scene → banner: choose a scene, try it on a slide, then apply ---------- */
  let picker=null;
  const SCENE_FRAMES=["fr-inside","fr-facts","fr-pack"];
  function scenePicker(frame){
    const r=host.selected();
    picker={frame:frame&&SCENE_FRAMES.includes(frame)?frame:null,target:r?.id||host.data.records[0]?.id,joint:false,presets:"keep"};
    drawPicker();
  }
  function sceneStatus(id){
    const s=V.frameState(vs(),id,"ru").visual;
    return s.status==="approved"?`${chip("approved","Композиция: ")} <span class="micro">версия ${h(V.visualHash(vs(),id))}</span>`:`${chip(s.status,"Композиция: ")} <span class="micro">баннер с этой сценой потребует проверки</span>`;
  }
  function drawPicker(){
    const p=picker,records=host.data.records,target=records.find(x=>x.id===p.target)||records[0];
    if(!target){host.toast("Сначала создайте слайд.");return;}
    const head=`<p class="dialog-intro">Источник — <b>${h(D.product.name.ru)} · артикул ${h(D.product.sku)}</b>. Назначение — слайд <b>«${h(target.name)}»</b>. Сцена переносится без текста галереи и подложки.</p>`;
    let html;
    if(!p.frame){
      html=head+`<div class="vs-scenes">${order().map(id=>{
        const allowed=SCENE_FRAMES.includes(id);
        const why=id==="fr-howto"?"Кадр инструкции исключён из промобаннера":id==="fr-comp"?"Таблица состава исключена из промобаннера":id==="fr-pack"?"Предметное фото для каталога. Для баннера лучше кадр 2 или 3":"";
        return `<div class="vs-scene ${allowed?"":"off"}">${framePic(id,360,"","ru",{text:false,substrate:false})}<div><b>${h(frameTitle(id))}</b><small>Без текста PDP</small><span>${sceneStatus(id)}</span>${why?`<small>${h(why)}</small>`:""}${allowed?btn("vs-scene-try",`Примерить к «${h(target.name)}»`,{value:id,cls:id==="fr-pack"?"outline":"primary"}):""}</div></div>`;}).join("")}</div>`;
    }else{
      const id=p.frame,mismatch=target.sku!==D.product.sku,copy=target.copy.ru||{};
      const presets=`Desktop ${M.layout(target,"desktop").preset} · Tablet ${M.layout(target,"tablet").preset} · Mobile ${M.layout(target,"mobile").preset}`;
      const sq=()=>R.scene(vs(),id,600);
      const previews=`<div class="vs-tryon"><figure>${pic("try-sq:"+id+":"+V.visualHash(vs(),id),()=>sq().then(r=>r.canvas),"","Сцена для Desktop B")}<figcaption>Desktop B · квадратный фотоблок</figcaption></figure>
        <figure>${pic("try-v:"+id+":"+V.visualHash(vs(),id),()=>sq().then(r=>R.vertical(r.canvas,r.product).canvas),"","Сцена для Mobile A/C")}<figcaption>Mobile A/C · вертикальный фрагмент</figcaption></figure></div>`;
      const kept=[["Заголовок",copy.title],["Оффер",[copy.discount,copy.deadline,copy.phrase].filter(Boolean).join(" · ")],["CTA",target.showCta===false?"скрыта":copy.cta],["Маркировка",copy.warning]].filter(([,v])=>v);
      html=head+`<div class="vs-tryon-grid">${previews}<div class="vs-tryon-side">
        ${block("Источник",`<p class="form-note">${h(D.product.name.ru)} · ${h(frameTitle(id))}</p><p>${sceneStatus(id)}</p>`)}
        ${block("Слайд назначения",field("Слайд","vs.pickTarget",target.id,{options:Object.fromEntries(records.map(x=>[x.id,x.name+(x.sku?" · "+x.sku:"")]))})
          +(mismatch?`<p class="vs-alert">${icon("alert",15)} ${target.sku?`Слайд про артикул ${h(target.sku)}, сцена — про ${h(D.product.sku)}.`:`У слайда «${h(target.name)}» не указан артикул, по названию это другой товар.`} Выберите подходящий слайд или подтвердите совместное промо.</p>`
            +toggle("Подтверждаю совместное промо","vs.pickJoint",p.joint)+btn("vs-scene-newslide",`Создать слайд «${h(D.product.name.ru)}»`,{cls:"outline",symbol:"plus"}):`<p class="vs-ok">${icon("check",15)} Слайд про тот же артикул ${h(D.product.sku)}.</p>`))}
        ${block("Что заменится",`<p class="form-note">Только визуал. Остаются без изменений:</p><ul class="vs-keeps">${kept.map(([a,b])=>`<li><b>${h(a)}</b><small>${h(b)}</small></li>`).join("")||"<li><small>Текстовых полей нет</small></li>"}</ul>`)}
        ${block("Композиции",field("Композиции","vs.pickPresets",p.presets,{options:{keep:"Оставить текущие: "+presets,recommended:"Сменить: B на Desktop, A на Mobile"}})+`<p class="micro">Смена композиций — отдельное решение. Tablet и промежуточную ширину проверьте после переноса.</p>`)}
      </div></div><div class="vs-dialog-actions">${btn("vs-scene-back","Другие сцены",{cls:"outline",symbol:"prev"})}${btn("vs-use-scene",`Применить к слайду «${h(target.name)}»`,{cls:"primary",symbol:"check",disabled:mismatch&&!p.joint})}</div>`;
    }
    const list=jobs;jobs=[];
    host.dialog("Сцена из галереи → баннер",html,true);
    runJobs($("#dialog"),list);
  }
  function newProductSlide(){
    const rec=M.makeRecord("new"),name=D.product.name;
    rec.name=name.ru;rec.sku=D.product.sku;rec.order=Math.max(0,...host.data.records.map(x=>x.order))+100;
    Object.assign(rec.copy.ru,{title:name.ru,description:D.product.pack.ru,alt:vs().alt.ru["fr-facts"]||name.ru,url:"/ru/test/products/coral-mine-silver"});
    Object.assign(rec.copy.de,{title:name.de,description:D.product.pack.de,alt:name.de,url:"/de/test/products/coral-mine-silver"});
    host.data.records.push(rec);host.ui.id=rec.id;
    V.log(vs(),`Создан слайд «${rec.name}» для сцены из галереи 2200`);
    return rec;
  }

  /* ---------- scene → banner asset with per-device variants ---------- */
  async function applyScene(frameId,record=host.selected(),{presets="recommended",joint=false}={}){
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
      alt:vs().alt.ru[frameId]||"",vs:{series:vs().series.id,sku:D.product.sku,frame:frameId,hash:V.visualHash(vs(),frameId),created:new Date().toISOString(),noText:true,status:V.frameState(vs(),frameId,"ru").visual.status,joint:joint?{slide:record.name,sku:record.sku||null}:null},
      variants:{desktopSplit:stored.square,mobileSplit:stored.square,mobileCover:stored.mobileCover,desktopCover:stored.desktopCover}};
    record.common.photo=key;
    delete record.common.crop;
    for(const d of Object.keys(record.overrides)){delete record.overrides[d].photo;delete record.overrides[d].crop;}
    if(presets==="recommended"){record.overrides.desktop.preset="B";if(M.layout(record,"mobile").preset==="B")record.overrides.mobile.preset="A";}
    if(!record.copy.ru.alt)record.copy.ru.alt=vs().alt.ru[frameId]||"";
    V.log(vs(),`Сцена кадра «${V.frameDef(frameId).title}» (${V.visualHash(vs(),frameId)}) назначена баннеру «${record.name}»${joint?" · совместное промо подтверждено":""}${presets==="recommended"?" · композиции B/A":" · композиции без изменений"}`);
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
      const m=await R.frame(src(),id,master.size,loc),w=await R.frame(src(),id,web.size,loc);
      const pm=await blobOf(m.canvas,"image/png"),pw=await blobOf(w.canvas,"image/webp",q);
      const realM=await createImageBitmap(pm),realW=await createImageBitmap(pw);
      const names={master:`master/${n}_${slug}_2200_${loc}.png`,web:`web/${n}_${slug}_2200_${loc}.webp`};
      files.push({name:names.master,data:new Uint8Array(await pm.arrayBuffer())},{name:names.web,data:new Uint8Array(await pw.arrayBuffer())});
      results.push({name:names.master,width:realM.width,height:realM.height,bytes:pm.size,over:false},{name:names.web,width:realW.width,height:realW.height,bytes:pw.size,over:pw.size>web.limit});
      if(pw.size>web.limit)warnings.push(`${n} ${V.frameDef(id).title}: ${kb(pw.size)} при лимите 400 КБ. Уменьшите качество и проверьте снова.`);
      const up=checks[id].find(c=>c.id==="upscale");if(up)warnings.push(`${n} ${V.frameDef(id).title}: ${up.text}`);
      const s=V.frameState(src(),id,loc);
      frames.push({order:i+1,frameId:id,role:slug,title:V.frameDef(id).title,alt:src().alt[loc]?.[id]||"",
        files:{master:{name:names.master,format:"PNG",width:realM.width,height:realM.height,bytes:pm.size},web:{name:names.web,format:"WebP",quality:st().quality,width:realW.width,height:realW.height,bytes:pw.size}},
        sources:sourcesOf(id),visualVersion:V.visualHash(src(),id),textVersion:V.textHash(src(),id,loc)||null,
        checks:checks[id].map(c=>({level:c.level,text:c.text})),
        approvals:{visual:approval(s.visual),text:s.text.status==="none"?{status:"not-required"}:approval(s.text)}});
      realM.close();realW.close();
    }
    return {files,results,warnings,frames};
  }
  function approval(state){const d=state.decision;return {status:state.status,author:d?.author||null,date:d?.date||null,version:d?.hash||null,comment:d?.comment||null};}
  function sourcesOf(id){
    const def=V.frameDef(id),f=src().frames[id],refs=[];
    if(def.method==="template")refs.push(src().packshot.source);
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
        series:{id:src().series.id,template:src().series.template,guideVersion:src().series.guideVersion,order:order()},
        dataVersion:D.product.dataVersion,rules:{pdp:D.placements["pdp-gallery"].version,catalog:D.placements["catalog-card"].version,pdpTestRule:src().rules.pdpTest},
        export:{master:{format:"PNG",size:2000},web:{format:"WebP",size:1200,quality:st().quality,limitBytes:D.placements["pdp-gallery"].export.web.limit}},
        approval:{set:{status:"approved",author:set.author,date:set.date,version:set.hash}},frames:out.frames};
      const files=[...out.files,{name:"manifest.json",data:new TextEncoder().encode(JSON.stringify(manifest,null,2))}];
      const blob=Z.zip(files),name=`coral-2200-gallery-${loc}-${new Date().toISOString().slice(0,10)}.zip`;
      const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
      src().releases.push({id:"rel-"+Date.now().toString(36),date:new Date().toISOString(),locale:loc,files:files.length,name,status:"Выгружено",bytes:blob.size,versions:Object.fromEntries(order().map(id=>[id,V.visualHash(src(),id)]))});
      V.log(src(),`Выгружен ZIP ${name} · ${files.length} файлов`);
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
    const s=st();refreshView();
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
      case "vs-cover-mode":{const ctx=curCtx(),id=ctx.order()[0],crops=cropStore(),prev=ctx.siteCrop(id)?.mode||"center";if(prev===value)return true;
        if(value==="manual"){const c=P.cropOf(ctx,id)||{w:1,y:1/6},w=Math.min(1,c.w),hh=w*2/3;crops[id]={mode:"manual",zoom:Math.round(100/w)/100,pos:hh<1?Math.round(Math.max(0,c.y)/(1-hh)*100):50};}
        else crops[id]={mode:value};
        V.log(vs(),`Обложка сайта · ${figma()?figma().name+" · ":""}«${ctx.def(id).title}»: ${COVER_MODES[prev]} → ${COVER_MODES[value]}`);host.mark();render();return true;}
      case "vs-rs-open":{const p=P.ensure(s),i=Number(value)||0;s.step="review";if(p.channel==="app"){p.app=i;p.appIdx=i;p.appOpener=i;}else{p.lb=i;p.idx=i;p.opener=i;}render();return true;}
      case "vs-frame":s.frame=value;s.screen="frame";s.step="editor";s.after=null;if(s.tab==="variants"&&value==="fr-facts")s.tab="task";render();window.scrollTo({top:0,behavior:"smooth"});return true;
      case "vs-goto":s.frame=value;s.screen="frame";s.step="editor";s.tab="checks";render();return true;
      case "vs-step":s.step=value;s.after=null;if(value!=="variants")s.pick=null;render();window.scrollTo({top:0,behavior:"smooth"});return true;
      case "vs-product":s.product=value;host.render();return true;
      case "vs-select":s.frame=value;render();return true;
      case "vs-pick":s.pick=value;s.after=null;render();return true;
      case "vs-bg-off":s.bgOff=!s.bgOff;render();return true;
      case "vs-role":s.role=value;render();return true;
      case "vs-open-cm":ui().mode="cm";s.role=value||"cm";s.screen="series";s.view="frames";s.sub=vs().submissions.at(-1)?.id||null;host.render();window.scrollTo({top:0,behavior:"smooth"});return true;
      case "vs-open-lab":{const [frame,step]=value.split(":");ui().mode="lab";if(frame)s.frame=frame;s.step=step||"editor";host.render();window.scrollTo({top:0,behavior:"smooth"});return true;}
      case "vs-submit":{
        const checks=await allChecks(),reasons=handoverReasons(checks);
        if(reasons.length){host.toast(`Передача недоступна: ${reasons[0].text}`);render();return true;}
        const sub=V.submit(vs(),{locale:locale()});
        ui().mode="cm";s.sub=sub.id;s.role=needsText()?"marketer":"cm";s.screen="series";s.view="frames";
        host.mark();host.render();window.scrollTo({top:0,behavior:"smooth"});
        host.toast(`Версия №${sub.n} передана в Content Manager и открыта для проверки в роли «${D.roles[s.role]} (демо)».`);return true;}
      case "vs-tab":s.tab=value;render();return true;
      case "vs-compare":s.compare=value;render();return true;
      case "vs-overlays":s.overlays=!s.overlays;render();return true;
      case "vs-move":{const [id,by]=value.split(":"),o=order(),i=o.indexOf(id),j=i+Number(by);if(j<0||j>=o.length)return true;[o[i],o[j]]=[o[j],o[i]];V.log(vs(),`Порядок серии: «${V.frameDef(id).title}» → позиция ${j+1}`);mutate();return true;}
      case "vs-variant":{const from=D.factVariants.find(v=>v.id===vs().frames["fr-facts"].variant).label,to=D.factVariants.find(v=>v.id===value).label;
        vs().frames["fr-facts"].variant=value;s.pick=null;s.after={from,to};V.log(vs(),`Кадр «Факты»: фон «${from}» → «${to}»`);mutate();host.toast(`Фон «${to}» применён к кадру «Факты».`);return true;}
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
        const role=V.ROLE_FOR[kind]||s.role;
        const frameChecks=object.startsWith("frame:")?R.checks(src(),object.slice(6),loc||locale(),await metrics(object.slice(6),loc||locale())):null;
        V.decide(vs(),{object,kind,hash:hashValue,locale:loc,status:action==="vs-approve"?"approved":"changes",role,comment,snapshot,submission:lab()?undefined:openSub()?.id,
          checks:frameChecks?{profile:D.placements["pdp-gallery"].version,errors:frameChecks.filter(c=>c.level==="error").map(c=>c.text)}:undefined});
        if(kind==="text")delete s.unlock[object.slice(6)+":"+loc];
        host.mark();render();host.toast(action==="vs-approve"?"Решение зафиксировано для версии "+hashValue+".":"Кадр возвращён на доработку с комментарием.");return true;}
      case "vs-apply-version":applyVersion("catalog","2200","",vs().packshot.source.asset);mutate();return true;
      case "vs-apply-usage":{const [kind,id,layer,asset]=value.split("|");await applyVersion(kind,id,layer,asset);metricsCache.clear();host.mark();host.render();library();host.toast("Новая версия применена только к выбранному материалу.");return true;}
      case "vs-apply-all":{const all=V.usages(vs(),host.data).filter(u=>u.asset===value&&u.where.kind!=="reference"&&u.version!==V.latest(vs(),value).id);
        const seen=new Set();for(const u of all){const k=[u.where.kind,u.where.id,u.layer].join("|");if(seen.has(k))continue;seen.add(k);await applyVersion(u.where.kind,u.where.id,u.layer||"",value);}
        metricsCache.clear();host.mark();host.render();library();host.toast(`Применено к ${seen.size} черновикам. Утверждённые решения ждут повторной проверки.`);return true;}
      case "vs-demo-v2":{V.addVersion(vs(),"a-pack",{...D.packV2,created:new Date().toISOString().slice(0,10)});host.mark();library();host.render();
        const n=V.usages(vs(),host.data).filter(u=>u.asset==="a-pack").length;host.toast(`Загружена v2. Зависимых материалов: ${n}. Принятые версии не изменены.`);return true;}
      case "vs-to-banner":{host.ui.object="banners";host.ui.mode="cm";host.ui.tab="layout";host.render();scenePicker(value);return true;}
      case "vs-scene-try":picker.frame=value;drawPicker();return true;
      case "vs-scene-back":picker.frame=null;drawPicker();return true;
      case "vs-scene-newslide":{const rec=newProductSlide();picker.target=rec.id;picker.joint=false;host.mark();host.render();drawPicker();host.toast(`Создан слайд «${rec.name}» с артикулом ${rec.sku}.`);return true;}
      case "vs-scene-pick":scenePicker();return true;
      case "vs-use-scene":{const p=picker,record=host.data.records.find(x=>x.id===p?.target);if(!p?.frame||!record)return true;
        if(record.sku!==D.product.sku&&!p.joint){host.toast("Подтвердите совместное промо или выберите слайд этого товара.");return true;}
        host.toast("Готовлю сцену для Desktop, Tablet и Mobile…");
        try{await applyScene(p.frame,record,{presets:p.presets,joint:record.sku!==D.product.sku});host.ui.id=record.id;host.closeDialog();host.mark();host.render();
          host.toast(`Сцена «${V.frameDef(p.frame).title}» назначена слайду «${record.name}». Оффер и CTA без изменений. ${p.presets==="recommended"?"Композиции: B на Desktop, A на Mobile.":"Композиции не менялись."} Проверьте Tablet и промежуточную ширину.`);}
        catch(e){host.toast(e.message||"Не удалось подготовить сцену.");}return true;}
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
      case "sub":s.sub=value;render();return;
      case "pickTarget":picker.target=value;picker.joint=false;drawPicker();return;
      case "pickJoint":picker.joint=!!value;drawPicker();return;
      case "pickPresets":picker.presets=value;drawPicker();return;
      case "cover":{const id=curCtx().order()[0],c=cropStore()[id];if(!c||c.mode!=="manual")return;
        if(path[1]==="zoom")c.zoom=clamp(n,100,160)/100;if(path[1]==="pos")c.pos=clamp(n,0,100);if(out)out.textContent=value+"%";
        host.mark();if(live)schedulePreview();else render();return;}
      case "q":{s.q=value;const q=value.trim().toLowerCase();let shown=0;
        for(const b of document.querySelectorAll(".vs-prod")){const ok=!q||b.dataset.search.includes(q);b.hidden=!ok;if(ok)shown++;}
        const empty=document.querySelector(".vs-prods-empty");if(empty)empty.hidden=shown>0;return;}
      case "imp":{const imp=vs().compImport;
        if(path[1]==="enabled"){set(()=>imp.enabled=!!value);return;}
        const row=imp.rows[Number(path[2])];if(!row)return;
        set(()=>row[path[1]]=value);if(live)refreshCompDiff();return;}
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
      refreshView();
      if(lab()&&ui().object==="gallery"&&st().step!=="editor"){render();return;}
      const root=$("#vs-root"),token=++renderToken;
      const fresh=document.createElement("div");
      if(ui().object==="catalog"){
        const view=st().catalogView;
        fresh.innerHTML=view==="diff"?`<div class="vs-diff"><div><h3>Было · принятая версия</h3>${catalogGrid("accepted")}</div><div><h3>Стало · черновик</h3>${catalogGrid("draft")}</div></div>`:catalogGrid(view);
        const list=jobs;jobs=[];const stage=root.querySelector("#vs-stage");if(!stage)return;
        stage.querySelector(".vs-shelf,.vs-diff")?.replaceWith(fresh.firstElementChild);runJobs(stage,list);return;
      }
      const checks=await allChecks();if(token!==renderToken)return;
      if(lab()||st().screen==="frame"){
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

  /* For acceptance checks: how the product of the first frame sits in the site cover windows. */
  function coverFit(){
    const ctx=curCtx(),id=ctx.order()[0],m=ctx.metricsNow(id),p=m?.product;if(!p)return null;
    const crop=P.cropOf(ctx,id),fit=(w,h,c)=>P.productFit(p,P.windowOf(w,h,"cover",c));
    return {frame:id,mode:ctx.siteCrop(id)?.mode||"center",crop,
      before:{desktop:fit(708,472,null),tablet:fit(500,333,null)},after:{desktop:fit(708,472,crop),tablet:fit(500,333,crop),mobile:fit(390,260,crop)}};
  }
  /* For acceptance checks: the last line of the composition frame of the open series in each window. */
  function lastLine(){
    const ctx=curCtx(),ids=ctx.order(),i=ids.findIndex(id=>ctx.def(id).role==="composition");if(i<0)return null;
    const id=ids[i],m=ctx.metricsNow(id),l=m?.lines;if(!l)return null;
    const at=(p)=>P.windowsFor(p,i,P.cropOf(ctx,id)).map(w=>({key:w.key,w:w.w,h:w.h,inside:l.top>=w.y0-.002&&l.bottom<=w.y1+.002,below:Math.round((w.y1-l.bottom)*w.side),size:Math.round(l.lastSize*w.side/(l.h||1200)*10)/10}));
    return {frame:id,index:i,mobile:at({channel:"site",device:"mobile"}),desktop:at({channel:"site",device:"desktop"}),app:at({channel:"app"})};
  }
  window.VS={state:()=>({data:host.data,ui:host.ui}),coverFit,lastLine,attach,ensureUI,migrate:data=>V.migrate(data),hydrate:data=>V.hydrate(data),render,handle,bind,upload,headingHTML,scenePicker,applyScene,bannerNotes,regionsFor};
})();
