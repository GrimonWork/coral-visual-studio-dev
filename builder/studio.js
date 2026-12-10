(function(){
  "use strict";
  const M=window.PromoModel,{creative,escape:h}=window.PromoView;
  const {icon,btn,select,field,block,layoutPanel,copyPanel,showPanel,labPanel,countries,audiences}=window.StudioControls;
  const $=s=>document.querySelector(s), put=(sel,html)=>{$(sel).innerHTML=html;};
  let data=M.initialData(),ui=M.initialUI(),revision=0,dirty=false,saving=false,changed=0,storageError="";
  let metrics=null,frame=0,toastTimer,modalState=null,returnFocus=null;
  let exporting=false;
  // Banner cropping draft: lives only until «Применить», «Обновить общий кадр» or Esc.
  let crop=null,cropHint="",cropEntry=null;
  const VS=window.VS;
  const selected=()=>data.records.find(r=>r.id===ui.id);
  const selectedLayout=()=>ui.scope==="device"?M.layout(selected(),ui.device):selected().common;
  const lab=()=>ui.mode==="lab";
  const number=n=>String(n).padStart(2,"0");
  const escSel=key=>CSS.escape(String(key));
  function toast(message){
    $("#status").textContent=message;$("#status").classList.add("on");clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>$("#status").classList.remove("on"),3600);
  }
  function mark(){dirty=true;changed++;renderHeader();}
  function sourceLink(id,label){
    return `<a href="${M.figma(id)}" target="_blank" rel="noreferrer">${h(label)}${icon("external",13)}</a>`;
  }
  function renderHeader(){
    const label=saving?"Сохранение…":dirty?"Есть изменения":revision?"Сохранено локально":"Локальный черновик";
    put("#appbar",`<div class="topbar"><div class="brand"><span class="app-mark">${icon("layers",24)}</span><strong>Coral Club</strong><i></i><span>Промоблок</span></div>
      <nav class="mode-switch" aria-label="Режим редактора">${btn("mode","Content Manager",{symbol:"layers",value:"cm",pressed:!lab()})}${btn("mode","Design Lab",{symbol:"lab",value:"lab",pressed:lab()})}</nav>
      <div class="save-area"><span class="save-status ${dirty?"dirty":""}">${label}</span>${btn("save","Сохранить",{cls:"primary",symbol:"save",disabled:saving})}</div></div>`);
  }
  function comparisons(){
    const options={ref:ui.device==="tablet"?"База Tablet":"Эталон E5",draft:"Черновик",both:"Рядом"};
    if(ui.device==="mobile"&&ui.labPreset==="A")options.positions="Верх / низ";
    const r=selected();if(r?.type==="promo"&&r.copy[ui.locale].discount)options.hierarchy="Два порядка";
    return options;
  }
  function renderPreviewTools(){
    if(!Object.hasOwn(comparisons(),ui.compare))ui.compare="draft";
    const count=Number(ui.country!=="RU")+Number(ui.audience!=="guest")+Number(ui.date!=="2026-11-25");
    put("#preview-head",`<div class="panel-head"><div class="head-label"><span class="live-dot"></span><h2>Предпросмотр</h2></div><div class="head-actions">${lab()?"":btn("export-png","Скачать PNG",{cls:"outline",disabled:exporting})}<label class="locale-pick">${icon("globe",15)}${select("ui.locale",Object.fromEntries(Object.keys(M.LANGUAGES).map(k=>[k,k.toUpperCase()])),ui.locale,"Язык предпросмотра")}</label>
      ${btn("filter",count?String(count):"",{cls:"icon-button",symbol:"tune",title:"Страна, аудитория и дата просмотра"})}
      ${btn("expand","",{cls:"icon-button",symbol:ui.expanded?"collapse":"expand",title:ui.expanded?"Закрыть большой просмотр":"Развернуть предпросмотр"})}</div></div>`);
    put("#stage-tools",`<div class="stage-tools"><div class="devices" aria-label="Адаптив">${Object.entries(M.DEVICES).map(([k,d])=>btn("device",`<span>${d.name}</span>`,{symbol:k,value:k,pressed:ui.device===k,title:d.name})).join("")}</div>
      <label class="width-input">${icon("ruler",15)}<input aria-label="Ширина макета" data-bind="ui.width" type="number" min="320" max="1920" step="1" value="${ui.width}"><span>px</span></label>
      ${ui.expanded?btn("zoom",ui.actualSize?"Вписать":"1:1",{cls:"outline zoom-btn"}):""}</div>`+
      (crop?cropBar():"")+(lab()?`<div class="comparison segment">${Object.entries(comparisons()).map(([k,l])=>btn("compare",l,{value:k,pressed:k===ui.compare})).join("")}${btn("safe","Safe zones",{pressed:!!ui.safe})}</div>`:frameStrip()));
  }
  function navigateControls(shown,r){
    const index=shown.findIndex(item=>item.id===r.id);
    return `<div class="stepper">${btn("prev","",{cls:"icon-button",symbol:"prev",disabled:shown.length<2,title:"Предыдущий слайд"})}<span class="mono">${number(index+1)} <em>/</em> ${number(shown.length)}</span>${btn("next","",{cls:"icon-button",symbol:"next",disabled:shown.length<2,title:"Следующий слайд"})}</div>`;
  }
  function renderDeck(){
    const list=M.deckRecords(data,ui.subset);
    const archive=ui.subset==="all" && data.records.some(r=>r.sample==="healthy");
    const collectionAction=ui.subset!=="all"?btn("all-slides","Рабочие слайды",{cls:"small-link"}):archive?btn("archive-slides","Архив примеров",{cls:"small-link"}):"";
    put("#playlist",`<div class="panel-head"><div class="head-label"><h2>Слайды карусели</h2><span class="count">${list.length}</span></div><div class="head-actions">${collectionAction}${btn("add","Добавить",{symbol:"plus",cls:"outline",disabled:lab()})}</div></div>
      <div class="slide-list">${list.map((r,i)=>{
        const l=M.layout(r,ui.device),key=l.format==="ready"?l["ready_"+ui.locale]:l.photo,a=M.assetFor(data,key,ui.device,l.preset,l.format);
        const reason=M.reasons(r,ui).length;
        return `<button data-action="slide" data-value="${h(r.id)}" aria-pressed="${r.id===ui.id}" class="slide-card"><span class="slide-index">${number(i+1)}</span>${a?`<img src="${h(a.src)}" alt="">`:""}<span class="card-info"><b>${h(r.name||"Без названия")}</b><small>${reason?"Вне выборки":h((window.PROMO_ASSETS?.[l.photo]?.label||M.TYPES[r.type]))}</small></span></button>`;
      }).join("")||`<p class="micro">В наборе пока нет слайдов.</p>`}</div>`);
  }
  function renderInspector(){
    const r=selected(),id=data.records.indexOf(r);
    const tabs={layout:"Макет",copy:"Контент",show:"Показ"};
    const header=`<div class="panel-head inspector-head"><div class="head-label">${icon(lab()?"lab":"tune",19)}<h2>${lab()?"Design Lab":"Параметры слайда"}</h2></div><span class="index-tag">${number(id+1)}</span></div>`;
    if(!r){put("#inspector",header+`<p class="empty-note">Добавьте слайд, чтобы открыть параметры.</p>`);return;}
    const content=lab()?frameLabBlock(r)+labPanel(data,r,ui):ui.tab==="layout"?layoutPanel(data,r,ui):ui.tab==="copy"?copyPanel(r,ui):showPanel(r,ui);
    put("#inspector",header+(lab()?"":`<div class="inspector-tabs" role="group" aria-label="Раздел настроек">${Object.entries(tabs).map(([k,v])=>btn("tab",v,{value:k,pressed:k===ui.tab})).join("")}</div>`)+
      `<div class="inspector-body">${content}</div>`+(!lab()&&ui.tab==="show"?`<div class="remove-row">${btn("remove","Удалить слайд",{symbol:"trash",cls:"danger-link"})}</div>`:""));
  }
  function updateFocusControl(article){
    const control=$('[data-bind="layout.focus"]');
    if(!control)return;
    const img=article?.querySelector(".creative-img");
    // Source panoramas have their own art direction. Manual cover fills the entire media layer.
    const slot=article?.querySelector(".split-photo, .media-layers");
    const note=$("#crop-note");
    const focus=selectedLayout().focus;
    let axis="",message="";
    if(img && slot && img.naturalWidth && img.naturalHeight){
      const width=slot.clientWidth,height=slot.clientHeight;
      const scale=Math.max(width/img.naturalWidth,height/img.naturalHeight);
      if(getComputedStyle(img).objectFit==="cover"){
        if(img.naturalWidth*scale-width>0.5)axis="x";
        else if(img.naturalHeight*scale-height>0.5)axis="y";
      }
      if(!axis)message="В этом окне фото помещается целиком.";
    }
    const labels=axis==="x"?["Фокус слева","Фокус справа"]:["Фокус сверху","Фокус снизу"];
    for(const [index,key] of ["start","end"].entries()){
      const option=control.querySelector('option[value="'+key+'"]');
      option.textContent=labels[index];
      option.disabled=option.hidden=!axis;
    }
    // Older drafts stored a horizontal-only focus. Keep their rendered position until edited.
    let value=focus;
    if(focus==="left" || focus==="right")value=axis==="x"?(focus==="left"?"start":"end"):"center";
    control.value=(!axis && value!=="source")?"center":value;
    control.disabled=!img || !slot;
    const manual=cropState(selected(),ui.device);
    if(manual.active)message="Действует ручной кадр"+(manual.own?" для "+M.DEVICES[ui.device].name:" (общий)")+". Фокус не применяется.";
    else if(manual.stale)message="Ручной кадр сохранён для другого файла и не применяется.";
    else if(ui.scope==="common" && Object.hasOwn(selected().overrides[ui.device],"focus")){
      message="В предпросмотре действует отдельная настройка фокуса для "+M.DEVICES[ui.device].name+".";
    }
    note.textContent=message;
    note.hidden=!message;
  }
  function renderHeights(){
    const s=data.strategy, m=metrics;
    put("#heights",`<div class="panel-head"><div class="head-label">${icon("stack",18)}<h2>Высота карусели</h2></div>${btn("pure-test","Тест Pure-C",{symbol:"ruler",cls:"small-link"})}</div>
      <div class="height-settings"><label class="strategy">${select("data.strategy",{active:"По активному слайду",max:"По максимуму выборки",fixed:"Фиксированная"},s,"Стратегия высоты")}</label>${s==="fixed"?`<label class="fixed-input"><input type="number" aria-label="Фиксированная высота" data-bind="data.fixed" min="220" max="1600" value="${data.fixed[ui.device]}"> px</label>`:""}
      <div class="metrics">${m?`<span>Слайд <b>${m.natural} px</b></span><span>${m.space<0?"Дефицит":"Резерв"} <b class="${m.space<0?"warn":""}">${Math.abs(m.space)} px</b></span><span>Следующий блок <b>y ${m.next}</b></span>`:`<span>Выборка пуста</span>`}</div></div>`);
  }
  function pagination(shown,active){
    if(shown.length<2)return "";
    return `<nav class="carousel-pagination" aria-label="Пагинация карусели">${shown.map((r,i)=>`<button type="button" data-action="slide" data-value="${h(r.id)}" ${active===r.id?'aria-current="true"':""} aria-label="Слайд ${i+1} — ${h(r.name)}"><i></i></button>`).join("")}</nav>`;
  }
  function variation(view){
    if(view==="top"||view==="bottom")return {position:view==="top"?"start":"end"};
    if(view==="title"||view==="benefit")return {order:view};
    return {};
  }
  function visibleCreative(r,active,view){
    const options=lab()&&active?{preset:ui.labPreset,format:"dynamic",draft:view!=="ref",reference:view==="ref",effect:variation(view)}:{};
    if(crop&&active&&view===editView())options.crop=crop;
    return creative(data,active?viewRecord(r,view):r,ui,options);
  }
  function fitCreative(article,record,view){
    if(view==="ref")return;
    const warning=article.querySelector(".banner-warning");
    const checkArea=warning && record.supplementAd && ui.country==="RU";
    const flexible=data.strategy==="fixed" && article.matches(".mobile.pure.layout-B");
    if(flexible){
      const photo=article.querySelector(".split-photo"),img=photo.querySelector("img");
      const budget=data.fixed.mobile;
      const textAndMargins=article.offsetHeight-photo.offsetHeight-(warning?.offsetHeight||0);
      const warningHeight=Math.max(warning?.offsetHeight||0,checkArea?Math.ceil(budget/10):0);
      photo.style.height=Math.max(120,budget-textAndMargins-warningHeight)+"px";
      photo.style.aspectRatio="auto";
      if(img){
        img.style.objectFit="contain";
        if(["start","end"].includes(M.layout(record,ui.device).focus))img.style.objectPosition="center";
      }
      photo.style.background="#eef2e9";
    }
    if(checkArea){
      const body=article.offsetHeight-warning.offsetHeight;
      warning.style.minHeight=Math.max(warning.offsetHeight,Math.ceil(body/9))+"px";
    }
  }
  function refreshStage(){
    if(ui.object!=="banners")return;
    cancelAnimationFrame(frame);frame=requestAnimationFrame(drawStage);
  }
  function drawStage(){
    const previouslyFocused=document.activeElement;
    const navContainer=previouslyFocused?.closest(".carousel-pagination")?"#stage .carousel-pagination":"#stage-meta";
    const restoreNavigationFocus=previouslyFocused?.matches("#stage button,#stage-meta button");
    const r=selected(),shown=M.eligible(data,ui),index=shown.findIndex(x=>x.id===r?.id);
    metrics=null;
    if(!r||index<0){
      updateFocusControl(null);
      const detail=r?M.reasons(r,ui).join(" · "):"Добавьте первую запись в карусель.";
      put("#stage",`<div class="empty-preview">${icon("view",32)}<h3>${shown.length?"Слайд вне выборки":"Нет слайдов для показа"}</h3><p>${h(detail||"Выберите другой набор слайдов.")}</p>${shown.length?btn("slide","К первому доступному",{value:shown[0].id,cls:"outline"}):btn(r?"filter":"add",r?"Условия просмотра":"Добавить слайд",{cls:"outline"})}</div>`);
      put("#stage-meta",`<span class="micro">Доступно слайдов: ${shown.length}</span>`);put("#measure","");renderHeights();return;
    }
    const pending=lab()?null:pendingFrame(r.id);
    const views=lab()?({both:["ref","draft"],positions:["top","bottom"],hierarchy:["title","benefit"]}[ui.compare]||[ui.compare]):pending?({both:["cm","sent"],sent:["sent"],cm:["cm"]}[ui.frameView]||["cm","sent"]):["cm"];
    const gap=shown.length<2||shown.every(c=>c.sample.startsWith("pure"))?0:8;
    const pageHeight=shown.length>1?44:0;
    const measure=$("#measure");measure.style.width=ui.width+"px";
    let firstScale=1;
    const slidesMarkup=[];
    for(const view of views){
      const rows=data.strategy==="max"?shown:[r];
      measure.innerHTML=rows.map(item=>visibleCreative(item,item.id===r.id,view)).join("");
      Array.from(measure.children).forEach((article,i)=>fitCreative(article,rows[i].id===r.id?viewRecord(r,view):rows[i],view));
      const heights=Array.from(measure.children,n=>Math.ceil(n.offsetHeight));
      const natural=heights[rows.indexOf(r)];
      const target=data.strategy==="fixed"?data.fixed[ui.device]:data.strategy==="max"?Math.max(...heights):natural;
      const info={natural,target,space:target-natural,next:target+gap+pageHeight};
      if(view!=="ref"||!metrics)metrics=info;
      const label=lab()?`<div class="view-caption"><i class="${view}"></i>${({draft:frameDraft(r.id)?"Черновик кадра":"Лабораторный черновик",ref:ui.device==="tablet"?"Базовая гипотеза Tablet":"Эталон E5",top:"Верхний блюр",bottom:"Нижний блюр",title:"Сначала заголовок",benefit:"Сначала скидка"})[view]} <span>${h(ui.labPreset)} · ${M.VERSION}</span></div>`
        :pending?`<div class="view-caption"><i class="${view==="sent"?"draft":"ref"}"></i>${view==="sent"?`Вариант №${pending.n} из Design Lab`:"Сейчас на слайде"} <span>${h(M.DEVICES[ui.device].name)} · ${h(frameLabel(frameOf(viewRecord(r,view),ui.device)))}</span></div>`:"";
      const marker=ui.subset==="pure"?`<div class="next-block">Следующий блок страницы <span>y ${info.next}</span></div>`:"";
      const boxHeight=info.next+(marker?42:0);
      const body=visibleCreative(r,true,view);
      const canvas=`<div data-view="${view}" class="preview-scale ${gap===0&&pageHeight?"pure-set":""}" data-height="${boxHeight}" style="width:${ui.width}px"><div class="slide-space" ${info.space<0?'inert data-overflow="true"':""} style="height:${target}px">${body}</div><div style="height:${gap}px"></div>${pagination(shown,r.id)}${marker}</div>`;
      slidesMarkup.push(`<div class="view-cell">${label}<div class="paper-wrap"><div class="paper">${canvas}</div></div>${info.space<0?`<span class="deficit">${icon("alert",14)} Ошибка переполнения · не хватает ${-info.space} px. Для полного оффера измените высоту или стратегию.</span>`:""}</div>`);
    }
    measure.replaceChildren();
    put("#stage",`<div class="canvas-views ${views.length>1?"paired":""}">${slidesMarkup.join("")}</div>`);
    for(const scale of document.querySelectorAll(".preview-scale")){
      const wrapper=scale.closest(".paper-wrap"),paper=scale.parentElement;
      const factor=ui.expanded&&ui.actualSize?1:Math.min(1,wrapper.clientWidth/ui.width);
      firstScale=factor;
      scale.style.transform=`scale(${factor})`;paper.style.width=ui.width*factor+"px";paper.style.height=Number(scale.dataset.height)*factor+"px";
      const article=scale.querySelector(".banner"),view=scale.dataset.view,preset=lab()?ui.labPreset:M.layout(r,ui.device).preset,vr=viewRecord(r,view);
      fitCreative(article,vr,view);
      const effect={...M.effectFor(data,vr,ui.device,preset,lab()&&view!=="ref",view==="ref"),...variation(view)};
      const report=document.createElement("div");report.className="review-metrics";wrapper.after(report);
      const inspect=()=>{
        if(!scale.isConnected)return;
        if(view==="cm")updateFocusControl(article);
        article.querySelectorAll(".safe-box").forEach(el=>el.remove());
        const asset=M.assetFor(data,M.layout(r,ui.device).photo,ui.device,preset,"dynamic");
        const notes=PromoReview.diagnose(article,{effect,record:r,ui,safe:lab()&&ui.safe,lab:lab(),reference:view==="ref",framing:asset?.framing,viewportHeight:scale.querySelector(".slide-space").offsetHeight});
        const displayed=article.getBoundingClientRect();
        notes.unshift(`CSS ${article.offsetWidth} × ${article.offsetHeight} px · на экране ${Math.round(displayed.width)} × ${Math.round(displayed.height)} px · ${+(factor*100).toFixed(1)}%`);
        const manual=cropState(vr,ui.device);
        if(["cm","sent","draft"].includes(view)&&manual.active)notes.push(`Ручной кадр · ${manual.own?"свой для "+M.DEVICES[ui.device].name:"общий"} · X ${Math.round(manual.crop.x*100)}% · Y ${Math.round(manual.crop.y*100)}% · ×${manual.crop.zoom.toFixed(2)}`);
        if(VS&&(view==="cm"||view==="draft"))notes.push(...VS.bannerNotes(article,r,ui));
        report.replaceChildren(...notes.map(s=>{const p=document.createElement("p");p.textContent=s;return p;}));
      };
      inspect();
      const img=article.querySelector(".creative-img");if(img&&!img.complete)img.addEventListener("load",inspect,{once:true});
      if(crop&&view===editView())wireCrop(article,factor);
      const zone=scale.querySelector(".mobile .guard.blur,.mobile .guard.gradient");
      if(zone){
        const bounds=zone.getBoundingClientRect(),offer=scale.querySelector(".offer").getBoundingClientRect();
        const excess=Math.ceil(Math.max(bounds.top-offer.top,offer.bottom-bounds.bottom)/factor);
        if(excess>1){
          const note=document.createElement("p");note.className="coverage-note";
          note.textContent=`Текст выходит за зону эффекта на ${excess} px. Проверьте читаемость на фото.`;
          wrapper.after(note);
        }
      }
    }
    const l=M.layout(r,ui.device),preset=lab()?ui.labPreset:l.preset;
    const selectedAsset=M.assetFor(data,l["ready_"+ui.locale],ui.device,preset,"ready");
    const caption=!lab()&&l.format==="ready"?h(selectedAsset?.label||"Готовый креатив"):`${preset} · ${M.PRESETS[preset].name}${ui.device==="tablet"?" · гипотеза":""}`;
    put("#stage-meta",`<div class="canvas-meta" title="${h(caption)}">${icon("layers",15)}<b>${caption}</b><i></i><span class="mono">${ui.width} × ${metrics.target}</span><span class="zoom-meta">${Math.round(firstScale*100)}%</span></div>${navigateControls(shown,r)}`);
    if(restoreNavigationFocus&&!previouslyFocused.isConnected){
      const scope=previouslyFocused.closest(".paper")?"#stage":navContainer;
      const selector=`[data-action="${escSel(previouslyFocused.dataset.action)}"]`+(previouslyFocused.dataset.value?`[data-value="${escSel(previouslyFocused.dataset.value)}"]`:"");
      $(scope+" "+selector)?.focus({preventScroll:true});
    }
    renderHeights();
    if(cropEntry){
      /* «Исправить кадр» without a manual crop yet: take the photo exactly as the draft view shows it. */
      const entry=cropEntry,img=$('#stage [data-view="draft"] .creative-img');cropEntry=null;
      crop=img?cropFromView(img,entry.src):{x:.5,y:.5,zoom:1,src:entry.src};
      renderPreviewTools();refreshStage();$('[data-crop-zoom]')?.focus({preventScroll:true});
    }
  }
  function render(){
    const studio=ui.object!=="banners";
    if(studio){ui.expanded=false;crop=null;}
    document.body.classList.toggle("expanded",ui.expanded);
    for(const selector of ["#appbar",".page-heading","#playlist","#heights","#inspector"]){
      $(selector).inert=ui.expanded;
    }
    renderHeader();
    if(VS)put("#page-heading",VS.headingHTML());
    $("#banner-grid").hidden=studio;$("#vs-root").hidden=!studio;
    if(studio){VS.render();return;}
    renderPreviewTools();renderDeck();renderInspector();refreshStage();
  }
  function changeSlide(id){
    if(!data.records.some(r=>r.id===id))return;
    crop=null;
    ui.id=id;ui.labPreset=M.layout(selected(),ui.device).preset;
    render();
  }
  function selectInDeck(){
    const list=M.deckRecords(data,ui.subset);
    if(list.some(r=>r.id===ui.id))return;
    const r=list.find(item=>!M.reasons(item,ui).length)||list[0];
    ui.id=r?.id||"";
    if(r)ui.labPreset=M.layout(r,ui.device).preset;
  }
  function move(by){
    const list=M.eligible(data,ui);if(!list.length)return;
    const i=list.findIndex(r=>r.id===ui.id);changeSlide(list[(i+by+list.length)%list.length].id);
  }
  function reselect(){
    const shown=M.eligible(data,ui);
    if(shown.length&&!shown.some(r=>r.id===ui.id)){ui.id=shown[0].id;ui.labPreset=M.layout(shown[0],ui.device).preset;}
  }
  function setWidth(w){
    ui.width=Math.max(320,Math.min(1920,Math.round(w||375)));
    const newDevice=ui.width<768?"mobile":ui.width<1280?"tablet":"desktop";
    if(ui.device!==newDevice){ui.device=newDevice;if(selected())ui.labPreset=M.layout(selected(),newDevice).preset;}
    render();
  }
  function changeLayout(key,value){
    const r=selected();
    (ui.scope==="device"?r.overrides[ui.device]:r.common)[key]=value;
    mark();render();
  }
  function mutation(){mark();render();}
  function validateRecord(r){
    const t=r.copy[ui.locale];
    if(r.from&&r.to&&r.from>r.to)return "Проверьте порядок дат публикации.";
    if(t.url&&!M.validTarget(t.url))return "Укажите относительный путь или веб-адрес http(s).";
    return "";
  }
  function checkTargetUI(){
    const input=$('[data-bind="copy.url"]');
    if(input){
      const invalid=!!input.value&&!M.validTarget(input.value);
      input.setAttribute("aria-invalid",String(invalid));
      input.setCustomValidity(invalid?"Укажите путь от / или веб-адрес http(s).":"");
    }
  }
  async function persist(note=""){
    if(saving)return;
    const invalid=data.records.find(r=>Object.values(r.copy).some(t=>t.url&&!M.validTarget(t.url))||(r.from&&r.to&&r.to<r.from));
    if(invalid){ui.id=invalid.id;ui.mode="cm";ui.tab=invalid.from&&invalid.to&&invalid.to<invalid.from?"show":"copy";if(ui.tab==="copy")ui.locale=Object.keys(invalid.copy).find(k=>invalid.copy[k].url&&!M.validTarget(invalid.copy[k].url));render();checkTargetUI();toast(validateRecord(invalid));return;}
    const sequence=changed;saving=true;renderHeader();
    try{revision=await M.save(structuredClone(data),{...ui},revision);if(sequence===changed)dirty=false;toast(note||"Кампания и лабораторные черновики сохранены в этом браузере.");}
    catch(error){toast(error.message||"Не удалось сохранить локальный черновик.");}
    finally{saving=false;renderHeader();const st=$("[data-draft-state]");if(st&&!dirty)st.textContent="сохранён";}
  }
  function dialogContent(title,content,wide=false){
    const dialog=$("#dialog");
    if(!dialog.open)returnFocus=document.activeElement;
    dialog.classList.toggle("wide",wide);
    if(modalState!=="ad"){dialog.classList.remove("ad-popover","ad-sheet");dialog.style.removeProperty("left");dialog.style.removeProperty("top");}
    put("#dialog-inner",`<div class="dialog-head"><h2 id="dialog-title">${h(title)}</h2>${btn("close","",{symbol:"close",cls:"icon-button",title:"Закрыть окно"})}</div><div class="dialog-body">${content}</div>`);
    dialog.setAttribute("aria-labelledby","dialog-title");
    if(!dialog.open)dialog.showModal();
  }
  function closeDialog(){if($("#dialog").open)$("#dialog").close();modalState=null;}
  function adRows(record){
    return [["Рекламодатель",record.advertiser],["ИНН",record.inn],["Идентификатор рекламы (erid)",record.erid],["Сайт",record.adSite]].filter(([label,value])=>label!=="Сайт"||value);
  }
  function adDetails(record){
    const rows=adRows(record).map(([label,value])=>`<div class="definition"><small>${label}</small><strong>${h(value||"Не указан")}</strong></div>`).join("");
    return rows+'<div class="dialog-buttons">'+btn("copy-ad","Скопировать erid",{value:"erid",disabled:!record.erid})+btn("copy-ad","Скопировать всё",{value:"all"})+'</div><p role="status" id="ad-feedback"></p>';
  }
  function showModal(kind,id){
    modalState=kind;
    const r=data.records.find(item=>item.id===id)||selected();
    if(kind==="sources"){
      const keys=[["audit","Системный аудит и архитектура"],["concepts","Лист согласования A/B/C"],["media","Декабрьские оригиналы маркетинга"],["formats","Компонент с двумя подачами"],["heights","Измерения карусели Pure-C"]];
      dialogContent("Источники прототипа",`<p class="dialog-intro">Файл Rich components · Coral Club</p><div class="source-list">${keys.map(([k,l])=>sourceLink(M.sources[k],l)).join("")}</div><p class="form-note">Фотографии стартовых примеров взяты из декабрьской коллекции. Геометрия A/B/C основана на ${M.VERSION}. Планшетные композиции и параметры Design Lab проверяются как гипотезы. Немецкие тексты и адреса /test/ служат для проверки сценариев.</p>`);
    }else if(kind==="filter"){
      dialogContent("Условия предпросмотра",`<p class="dialog-intro">Выборка карусели для указанной страны, аудитории и даты.</p>`+
        field("Язык","ui.locale",ui.locale,{options:M.LANGUAGES})+field("Страна","ui.country",ui.country,{options:Object.fromEntries(Object.entries(countries).filter(([k])=>k!=="all"))})+
        field("Аудитория","ui.audience",ui.audience,{options:{guest:audiences.guest,member:audiences.member}})+field("Дата просмотра","ui.date",ui.date,{type:"date"})+`<p class="form-note" id="filter-result">В выборке: ${M.eligible(data,ui).length}</p>`+btn("close","Готово",{cls:"primary"}));
    }else if(kind==="add"){
      dialogContent("Добавить слайд",`<p class="dialog-intro">Выберите тип для новой тестовой записи. Композицию и содержимое можно изменить.</p><div class="type-list">${Object.entries(M.TYPES).map(([k,v],i)=>btn("create",`<span><b>${v}</b><small>${["Товар или подборка","Карточка нового продукта","Условия и переход к услуге","Дата, место и регистрация","Аннотация и ссылка на статью"][i]}</small></span>${icon("plus",16)}`,{value:k,cls:"type-btn",symbol:["layers","image","grid","clock","book"][i]})).join("")}</div>`);
    }else if(kind==="gallery"){
      const l=selectedLayout(),ready=l.format==="ready",key=ready?"ready_"+ui.locale:"photo",chosen=l[key];
      const collection=ui.photoCollection||"december";
      const library=!ready && collection==="december"
        ? Object.fromEntries(Object.keys(PROMO_DECEMBER).map(key=>[key,PROMO_ASSETS[key]]))
        : {...window.PROMO_ASSETS,...data.uploads};
      const entries=Object.entries(library).filter(([,a])=>!!a.ready===ready&&(!ready||a.locale===ui.locale));
      dialogContent(ready?"Готовые креативы":"Библиотека изображений",`<div class="gallery-tools"><span>${ready?select("ui.locale",M.LANGUAGES,ui.locale,"Язык готового файла"):select("ui.photoCollection",{december:"Декабрь · маркетинг",archive:"Вся библиотека и загрузки"},collection,"Коллекция изображений")}</span><label class="outline file-pick">${icon("upload",15)} Загрузить файл<input type="file" id="upload" accept="image/png,image/jpeg,image/webp,image/avif"></label></div>${ready?`<p class="gallery-note">${entries.length?"Выберите образец для теста подачи или загрузите файл именно этой кампании.":"Для этого языка пока нет готового креатива. Загрузите локализованный файл."}</p>`:""}<div class="gallery">${entries.map(([k,a])=>`<button class="asset-card" aria-pressed="${k===chosen}" data-action="choose-asset" data-value="${h(k)}"><img src="${h(a.src)}" alt=""><span><b>${h(a.label)}</b><small>${a.width} × ${a.height}${a.locale?" · "+h(a.locale.toUpperCase()):""}</small></span>${k===chosen?icon("check",16):""}</button>`).join("")}</div>`,true);
    }else if(kind==="ad"&&r){
      const anchor=document.activeElement.closest(".ad-tag")||document.querySelector("#stage .ad-tag");
      const dialog=$("#dialog"),mobile=ui.width<768;
      dialog.classList.toggle("ad-sheet",mobile);dialog.classList.toggle("ad-popover",!mobile);
      dialogContent("Рекламная информация",adDetails(r));
      if(!mobile&&anchor){
        const box=anchor.getBoundingClientRect(),gap=8;
        dialog.style.left=Math.max(gap,Math.min(box.right-dialog.offsetWidth,innerWidth-dialog.offsetWidth-gap))+"px";
        dialog.style.top=Math.max(gap,box.bottom+gap+dialog.offsetHeight<=innerHeight?box.bottom+gap:box.top-gap-dialog.offsetHeight)+"px";
      }else{dialog.style.removeProperty("left");dialog.style.removeProperty("top");}
    }else if(kind==="target"&&r){
      const t=r.copy[ui.locale];
      dialogContent("Проверка перехода",`<p class="dialog-intro">${h(M.TYPES[r.type])} · ${h(r.name)} · ${ui.locale.toUpperCase()}</p><div class="definition"><small>Веб-адрес</small><strong>${h(t.url||"Не задан")}</strong><small>Назначение</small><span>${h({promo:"Товар или подборка",new:"Карточка продукта",service:"Страница сервиса",event:"Регистрация",article:"Локализованная статья"}[r.type])}</span><small>Открытие</small><span>${r.newWindow?"Новое окно":"Текущее окно"}</span>${r.sku?`<small>Связанные товары</small><span>${h(r.sku)}</span>`:""}${r.appUrl?`<small>Ссылка приложения</small><span>${h(r.appUrl)}</span>`:""}</div><p class="form-note">${M.validTarget(t.url)?"Предпросмотр назначения. Вы остаётесь в редакторе.":"Для проверки укажите веб-адрес в разделе «Контент»."}</p>`);
    }else if(kind==="remove"&&r){
      dialogContent("Удалить слайд?",`<p class="dialog-intro">«${h(r.name)}» и его адаптивные замены будут удалены из локального проекта.</p><div class="dialog-buttons">${btn("close","Оставить",{cls:"outline"})}${btn("confirm-remove","Удалить слайд",{cls:"danger"})}</div>`);
    }
  }
  async function upload(file){
    if(!file)return;
    if(!["image/jpeg","image/png","image/webp","image/avif"].includes(file.type)||file.size>16*1024*1024){toast("Поддерживаются JPG, PNG, WebP и AVIF до 16 МБ.");return;}
    try{
      const src=await new Promise((ok,fail)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=fail;reader.readAsDataURL(file);});
      const image=new Image();image.src=src;await image.decode();
      const l=selectedLayout(),ready=l.format==="ready",key="local-"+crypto.randomUUID();
      data.uploads[key]={label:file.name,src,width:image.naturalWidth,height:image.naturalHeight,ready,locale:ready?ui.locale:"",node:null};
      closeDialog();changeLayout(ready?"ready_"+ui.locale:"photo",key);toast("Локальный файл добавлен в библиотеку.");
    }catch{toast("Браузер не смог прочитать изображение.");}
  }
  async function downloadSlide(){
    if(exporting || lab())return;
    const record=selected();
    if(!record){toast("Выберите слайд для экспорта.");return;}
    const {device,locale}=ui;
    const name=record.name.trim().replace(/[^\p{L}\p{N}_+-]+/gu,"-").replace(/^-+|-+$/g,"") || "banner";
    exporting=true;
    renderPreviewTools();
    try{
      await document.fonts.ready;
      await new Promise(requestAnimationFrame);
      const banner=$('#stage [data-view="cm"] .banner');
      if(!banner || banner.dataset.record!==record.id){
        throw new Error("Выберите видимый слайд для экспорта.");
      }
      const photo=banner.querySelector("img.creative-img");
      if(!photo)throw new Error("Добавьте изображение перед скачиванием PNG.");
      try{await photo.decode();}catch{throw new Error("Не удалось загрузить изображение баннера.");}
      const space=banner.closest(".slide-space");
      if(space.dataset.overflow || banner.offsetHeight>space.clientHeight){
        throw new Error("Слайд переполнен. Увеличьте высоту карусели или сократите оффер.");
      }
      // Preserve the rendered discount row when the SVG renderer rounds fractional text widths.
      const benefit=banner.querySelector(".benefit");
      const amount=benefit?.querySelector(".amount");
      const term=benefit?.querySelector(".term");
      const sameRow=amount && term && term.getBoundingClientRect().top<amount.getBoundingClientRect().bottom;
      const wrap=benefit?.style.flexWrap;
      let blob;
      try{
        if(sameRow)benefit.style.flexWrap="nowrap";
        blob=await htmlToImage.toBlob(banner,{
          width:banner.offsetWidth,height:banner.offsetHeight,pixelRatio:1
        });
      }finally{
        if(sameRow)benefit.style.flexWrap=wrap;
      }
      if(!blob)throw new Error("Браузер не смог создать PNG.");
      if(!banner.isConnected || ui.device!==device || ui.locale!==locale){
        throw new Error("Предпросмотр изменился. Скачайте текущий слайд ещё раз.");
      }
      const link=document.createElement("a");
      link.href=URL.createObjectURL(blob);
      link.download=name+"-"+device+"-"+locale+".png";
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),60000);
    }catch(error){toast(error.message || "Не удалось скачать PNG.");}
    finally{exporting=false;renderPreviewTools();}
  }
  /* ---------- manual crop: shared by A/C (background window) and B (photo block) ---------- */
  function cropState(record,device){
    const l=M.layout(record,device),c=l.crop;
    const active=l.format==="dynamic"&&!!c&&c.src===l.photo;
    return {active,crop:c,own:Object.hasOwn(record.overrides[device],"crop"),stale:!!c&&c.src!==l.photo};
  }
  function cropSource(key){return data.uploads[key]?.vs?.hash||(data.uploads[key]?"upload":"library");}
  /* The crop editor lives in Design Lab: the draft view shows the package, the offer and the CTA together. */
  function cropBar(){
    const d=M.DEVICES[ui.device].name,others=Object.entries(M.DEVICES).filter(([k])=>k!==ui.device).map(([,v])=>v.name).join(" и ");
    const own=Object.hasOwn(viewRecord(selected(),"draft").overrides[ui.device],"crop");
    return `<div class="crop-bar" role="group" aria-label="Кадрирование"><b>${icon("expand",15)} Кадр · ${d}</b>
      <label class="crop-zoom">Масштаб <input type="range" min="100" max="300" step="5" value="${Math.round(crop.zoom*100)}" data-crop-zoom aria-label="Масштаб фото"><output>${Math.round(crop.zoom*100)}%</output></label>
      ${btn("crop-save-device","Сохранить черновик · только "+d,{cls:"primary",symbol:"save"})}${btn("crop-save-common","Сохранить черновик · общий кадр",{cls:"outline"})}${btn("crop-cancel","Отмена · Esc",{cls:"plain"})}
      <span class="crop-scope">${icon("info",14)} «Только ${d}» — ${h(others)} не меняются. «Общий кадр» — для всех адаптивов без своего кадра${own?`; у ${d} свой кадр, он останется`:""}. Слайд в Content Manager изменится только после «Применить к слайду».</span>
      <span class="crop-hint" id="crop-hint" role="status">${h(cropHint||CROP_HINT)}</span></div>`;
  }
  /* ---------- frame drafts: Design Lab saves and hands over a version, Content Manager applies it to the slide ---------- */
  const FRAME_KEYS=["crop","focus"];
  /* Composition parameters of Design Lab travel with the frame: what the designer changed for the preset the slide uses
     on each device (discount hierarchy, offer position, effect). Bookkeeping keys of the lab stay behind. */
  const EFFECT_META=["referenceVersion","testedWidth","testedLocale","sourceNode"];
  const EFFECT_LABEL={order:{benefit:"скидка выше заголовка",title:"заголовок выше скидки"}};
  const mergeEffects=(base,patch)=>{const out=structuredClone(base||{});for(const [k,v] of Object.entries(patch||{}))out[k]={...out[k],...structuredClone(v)};return out;};
  /* Only the composition parameters edited while this variant was open travel with it:
     earlier lab experiments stay in Design Lab until they are edited again. */
  function labEffects(r){
    const out={},draft=frameDraft(r.id),v=framed(r,draft?.targets),keys=draft?.effectKeys||[];
    for(const d of Object.keys(M.DEVICES)){
      const p=M.layout(v,d).preset,patch=data.drafts[M.draftKey(r.id,d,p)];if(!patch||!keys.includes(d+"/"+p))continue;
      const clean=Object.fromEntries(Object.entries(patch).filter(([k])=>!EFFECT_META.includes(k)));
      if(Object.keys(clean).length)out[d+"/"+p]=structuredClone(clean);
    }
    return out;
  }
  /* A change of composition parameters in Design Lab makes the variant a new draft (after a hand-over too). */
  function touchVariant(r){
    const draft=fl().drafts[r.id]??={targets:{},saved:null,sent:null,edited:false},key=ui.device+"/"+ui.labPreset;
    draft.effectKeys??=[];if(!draft.effectKeys.includes(key))draft.effectKeys.push(key);
    draft.edited=true;draft.saved=new Date().toISOString();
  }
  const FOCUS_LABEL={source:"кадр из источника",start:"фокус к началу кадра",center:"фокус по центру",end:"фокус к концу кадра",left:"фокус слева",right:"фокус справа"};
  const fl=()=>data.frameLab??={drafts:{},sent:[]};
  const frameDraft=(id=ui.id)=>data.frameLab?.drafts[id];
  const pendingFrame=(id=ui.id)=>data.frameLab?.sent.filter(s=>s.record===id&&s.status==="sent").at(-1);
  const editView=()=>lab()?"draft":"cm";
  const stamp=iso=>iso?new Date(iso).toLocaleString("ru-RU",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}):"";
  function patchFrame(record,targets){
    for(const [target,patch] of Object.entries(targets||{})){
      const dst=target==="common"?record.common:record.overrides[target];if(!dst)continue;
      for(const k of FRAME_KEYS)if(Object.hasOwn(patch,k)){if(patch[k]===null)delete dst[k];else dst[k]=structuredClone(patch[k]);}
    }
  }
  function framed(record,targets,effects){
    if(!record||(!targets&&!effects))return record;
    const copy={...record,common:{...record.common},overrides:Object.fromEntries(Object.entries(record.overrides).map(([k,v])=>[k,{...v}]))};
    patchFrame(copy,targets);if(effects)copy.effects=mergeEffects(record.effects,effects);return copy;
  }
  function viewRecord(record,view){
    if(view==="sent"){const s=pendingFrame(record.id);return framed(record,s?.targets,s?.effects);}
    if(lab()&&view!=="ref")return framed(record,frameDraft(record.id)?.targets);
    return record;
  }
  /* A manual crop overrides the focus, so the focus only counts where no crop applies. */
  function frameOf(record,device){
    const l=M.layout(record,device),crop=l.crop?.src===l.photo?l.crop:null,base=M.baseEffect(l.preset,device),e=record.effects?.[device+"/"+l.preset]||{};
    const effect=Object.fromEntries(Object.entries(e).filter(([k,v])=>JSON.stringify(v)!==JSON.stringify(base[k])));
    return {crop:crop&&{x:crop.x,y:crop.y,zoom:crop.zoom,src:crop.src,frame:crop.frame},focus:crop?null:l.focus,effect,device};
  }
  function frameLabel(f){
    const parts=[f.crop?`ручной кадр ×${f.crop.zoom.toFixed(2)} · X ${Math.round(f.crop.x*100)}% · Y ${Math.round(f.crop.y*100)}%`:FOCUS_LABEL[f.focus]||"по фокусу"];
    const e=f.effect||{},rest=Object.keys(e).filter(k=>!["order","position"].includes(k));
    if(e.order)parts.push(EFFECT_LABEL.order[e.order]||e.order);
    if(e.position)parts.push(f.device==="mobile"?{start:"оффер сверху",end:"оффер снизу"}[e.position]||e.position:{start:"текст слева",end:"текст справа",stack:"фото над текстом"}[e.position]||e.position);
    if(rest.length)parts.push(`параметры эффекта: ${rest.length}`);
    return parts.join(" · ");
  }
  function frameChanges(record,targets,effects){
    const next=framed(record,targets,effects);
    return Object.entries(M.DEVICES).map(([d,def])=>{const a=frameOf(record,d),b=frameOf(next,d);return {device:d,name:def.name,same:JSON.stringify(a)===JSON.stringify(b),before:a,after:b};});
  }
  function changesHTML(list){
    return `<ul class="frame-changes">${list.map(c=>`<li class="${c.same?"":"changed"}">${icon(c.device,14)}<b>${h(c.name)}</b><span>${c.same?"без изменений":`${h(frameLabel(c.before))} → <strong>${h(frameLabel(c.after))}</strong>`}</span></li>`).join("")}</ul>`;
  }
  function frameLabBlock(r){
    if(!r||M.layout(r,ui.device).format==="ready")return "";
    const draft=frameDraft(r.id),effects=labEffects(r),view=framed(r,draft?.targets),d=ui.device,name=M.DEVICES[d].name;
    const scope=ui.frameScope==="common"?"common":"device",lv=scope==="common"?view.common:M.layout(view,d);
    const sent=draft?.sent?fl().sent.find(s=>s.id===draft.sent):null;
    const changes=draft||Object.keys(effects).length?frameChanges(r,draft?.targets,effects):[],any=changes.some(c=>!c.same),handed=sent&&!draft?.edited;
    const status=!draft||!any?`<p class="micro">Черновика нет: Content Manager показывает текущий кадр слайда.</p>`
      :handed?`<p class="frame-status sent">${icon("check",15)} Вариант №${sent.n} передан в Content Manager ${stamp(sent.date)} · ${sent.status==="applied"?"применён к слайду":"ждёт «Применить к слайду»"}</p>`
      :`<p class="frame-status draft">${icon("save",15)} <span>Черновик <span data-draft-state>${dirty?"изменён, не сохранён":"сохранён"}</span> ${stamp(draft?.saved)}${sent?` · изменён после передачи №${sent.n}`:""}. Слайд в Content Manager пока не изменился.</span></p>`;
    return block("Кадр · черновик",
      `<div class="segment fill" role="group" aria-label="Что меняет черновик">${btn("frame-scope","Только "+name,{value:"device",pressed:scope==="device"})}${btn("frame-scope","Общий кадр",{value:"common",pressed:scope==="common"})}</div>
      <p class="micro">${scope==="device"?`Правка касается только ${name}. Остальные адаптивы не меняются.`:"Общий кадр видят все адаптивы, у которых нет своего кадра."}</p>`
      +`<label class="field"><span>Фокус</span>${select("frame.focus",{source:"Кадр из источника",start:"К началу кадра · слева или сверху",center:"По центру",end:"К концу кадра · справа или снизу"},lv.focus,"Фокус кадра")}</label>`
      +`<div class="crop-controls">${btn("crop-start","Кадрировать · "+name,{cls:"outline",symbol:"expand",title:"Масштаб, перетаскивание мышью и стрелки · также двойной клик по фото"})}${Object.hasOwn(view.overrides[d],"crop")?btn("frame-revert","Вернуть общий кадр для "+name,{cls:"small-link",symbol:"reset"}):""}</div>`
      +(any?changesHTML(changes):"")+status
      +`<div class="frame-actions">${btn("frame-send",handed?"Передано в Content Manager":"Передать в Content Manager",{cls:"primary",symbol:"arrow",disabled:!any||handed})}${draft?btn("frame-discard","Сбросить черновик",{cls:"small-link",symbol:"reset"}):""}</div>`,
      `<span class="mono micro">${h(name)}</span>`);
  }
  /* Content Manager: the handed-over version is shown next to the current slide until it is applied. */
  function frameStrip(){
    const r=selected(),s=r&&pendingFrame(r.id);if(!s)return "";
    const changes=frameChanges(r,s.targets,s.effects),changed=changes.filter(c=>!c.same),here=changed.some(c=>c.device===ui.device);
    const views={both:"Рядом",sent:"Вариант",cm:"Сейчас"},current=views[ui.frameView]?ui.frameView:"both";
    return `<div class="frame-strip" role="region" aria-label="Кадр из Design Lab"><div class="frame-strip-head"><b>${icon("lab",16)} Кадр из Design Lab · вариант №${s.n}</b><small>${h(s.author)} · ${stamp(s.date)} · меняет: ${h(changed.map(c=>c.name).join(", ")||"ничего")}</small></div>
      ${changesHTML(changes)}
      <div class="frame-strip-actions"><div class="segment">${Object.entries(views).map(([k,l])=>btn("frame-view",l,{value:k,pressed:k===current})).join("")}</div>
      ${here?"":btn("device",`Показать на ${h(changed[0]?.name||"")}`,{value:changed[0]?.device,cls:"outline"})}
      ${btn("frame-return","Открыть в Design Lab",{cls:"outline",symbol:"lab"})}${btn("frame-apply","Применить к слайду",{cls:"primary",symbol:"check"})}</div></div>`;
  }
  function saveFrameDraft(target,patch,note){
    const r=selected(),draft=fl().drafts[r.id]??={targets:{},saved:null,sent:null,edited:false};
    draft.targets[target]={...draft.targets[target],...patch};
    draft.saved=new Date().toISOString();draft.edited=true;
    mark();render();void persist(note);
  }
  function frameAction(action,value){
    const r=selected();if(!r)return;
    const d=ui.device,name=M.DEVICES[d].name;
    if(action==="frame-scope"){ui.frameScope=value;renderInspector();return;}
    if(action==="frame-view"){ui.frameView=value;render();return;}
    if(action==="frame-revert"){saveFrameDraft(d,{crop:null},`Черновик: ${name} вернётся к общему кадру. Сохранено в этом браузере.`);return;}
    if(action==="frame-discard"){
      for(const k of Object.keys(labEffects(r)))delete data.drafts[r.id+"/"+k];
      delete fl().drafts[r.id];crop=null;mark();render();void persist("Черновик кадра и параметров композиции сброшен. Слайд не изменился.");return;}
    if(action==="frame-send"){
      const draft=fl().drafts[r.id]??={targets:{},saved:new Date().toISOString(),sent:null,edited:true},effects=labEffects(r);
      const changed=frameChanges(r,draft.targets,effects).filter(c=>!c.same);if(!changed.length){toast("В черновике нет отличий от слайда.");return;}
      for(const s of fl().sent)if(s.record===r.id&&s.status==="sent")s.status="replaced";
      const sub={id:"frame-"+Date.now(),n:fl().sent.filter(s=>s.record===r.id).length+1,record:r.id,targets:structuredClone(draft.targets),effects,changed:changed.map(c=>c.device),date:new Date().toISOString(),author:"Дизайнер (демо)",status:"sent"};
      fl().sent.push(sub);draft.sent=sub.id;draft.edited=false;crop=null;
      ui.mode="cm";ui.tab="layout";ui.frameView="both";
      if(!sub.changed.includes(d)){ui.device=sub.changed[0];ui.width=M.DEVICES[ui.device].width;}
      mark();render();void persist(`Вариант кадра №${sub.n} передан в Content Manager. Слайд изменится после «Применить к слайду».`);return;
    }
    if(action==="frame-return"){ui.mode="lab";ui.labPreset=M.layout(r,d).preset;render();return;}
    if(action==="frame-apply"){
      const s=pendingFrame(r.id);if(!s)return;
      const changes=frameChanges(r,s.targets,s.effects);
      patchFrame(r,s.targets);if(s.effects&&Object.keys(s.effects).length)r.effects=mergeEffects(r.effects,s.effects);s.status="applied";s.applied=new Date().toISOString();s.appliedBy="Контент-менеджер (демо)";
      const draft=frameDraft(r.id);if(draft?.sent===s.id&&!draft.edited)delete fl().drafts[r.id];
      const changed=changes.filter(c=>!c.same).map(c=>c.name),kept=changes.filter(c=>c.same).map(c=>c.name);
      mark();render();void persist(`Вариант №${s.n} применён к слайду «${r.name}»: ${changed.join(", ")}.${kept.length?" Без изменений: "+kept.join(", ")+".":""} Сохранено в этом браузере.`);
    }
  }
  /* Size of the file: the width/height attributes of the picture, so the geometry is known before it loads. */
  const natural=img=>[Number(img.getAttribute("width"))||img.naturalWidth,Number(img.getAttribute("height"))||img.naturalHeight];
  /* Spare of the photo over its frame, per axis, in CSS px of the banner. The frame is the box of the picture
     (cover); the zoom scales it about the chosen point, so the spare grows with the zoom on both axes. */
  function cropRange(img){
    const [W,H]=natural(img),ew=img.offsetWidth,eh=img.offsetHeight;
    if(!W||!H)return {rx:0,ry:0};
    const s=Math.max(ew/W,eh/H);
    return {rx:W*s*crop.zoom-ew,ry:H*s*crop.zoom-eh};
  }
  /* The crop that shows the photo as it is on screen now: same frame, scale and position. */
  function cropFromView(img,src){
    const [W,H]=natural(img),holder=img.closest(".source-panorama>div"),panorama=!!holder&&!holder.classList.contains("pano-crop");
    let fw,fh,left,top,cw;
    if(panorama){const box=holder.parentElement;fw=holder.offsetWidth;fh=box.clientHeight;left=0;top=holder.offsetTop;cw=img.offsetWidth;}
    else{
      fw=img.offsetWidth;fh=img.offsetHeight;const cs=getComputedStyle(img),s=cs.objectFit==="contain"?Math.min(fw/W,fh/H):Math.max(fw/W,fh/H),ch=H*s;cw=W*s;
      const [px,py]=cs.objectPosition.split(" "),off=(v,spare)=>v.endsWith("%")?parseFloat(v)/100*spare:parseFloat(v);
      left=off(px,fw-cw);top=off(py,fh-ch);
    }
    const sc=Math.max(fw/W,fh/H),raw=Math.min(3,Math.max(1,cw/(W*sc))),zoom=Math.abs(raw-1)<.01?1:+raw.toFixed(3);
    const rx=W*sc*zoom-fw,ry=H*sc*zoom-fh,share=(o,spare)=>spare>.5?Math.min(1,Math.max(0,-o/spare)):.5;
    return {x:+share(left,rx).toFixed(4),y:+share(top,ry).toFixed(4),zoom,src,...(panorama?{frame:"panorama"}:{})};
  }
  const CROP_HINT="Перетащите фото мышью или пальцем. Стрелки — точный сдвиг, Shift — крупный.";
  function axisHint(img){
    const {rx,ry}=cropRange(img);
    if(rx<=.5&&ry<=.5)return "Фото точно заполняет рамку. Чтобы сдвинуть его, увеличьте масштаб.";
    if(rx<=.5)return "Фото точно заполняет рамку по ширине: для сдвига по горизонтали увеличьте масштаб. По вертикали фото двигается.";
    if(ry<=.5)return "Фото точно заполняет рамку по высоте: для сдвига по вертикали увеличьте масштаб. По горизонтали фото двигается.";
    return "";
  }
  function setHint(text){cropHint=text;const el=$("#crop-hint");if(el)el.textContent=text||CROP_HINT;}
  function styleCrop(img){
    const pos=`${(crop.x*100).toFixed(2)}% ${(crop.y*100).toFixed(2)}%`;
    img.style.objectPosition=pos;img.style.transformOrigin=pos;img.style.transform=crop.zoom>1?`scale(${crop.zoom})`:"";
  }
  function cropImage(){return $(`#stage [data-view="${editView()}"] .creative-img`);}
  function wireCrop(article,factor){
    const slot=article.querySelector(".split-photo,.media-window"),img=article.querySelector(".creative-img");
    if(!slot||!img)return;
    const frameEl=document.createElement("div");frameEl.className="crop-frame";frameEl.setAttribute("aria-hidden","true");slot.append(frameEl);
    /* In A and C the offer lies over the photo: while cropping, the text lets the pointer through to the photo. */
    article.classList.add("cropping");
    setHint(axisHint(img));
    frameEl.addEventListener("pointerdown",event=>{
      event.preventDefault();frameEl.setPointerCapture(event.pointerId);frameEl.classList.add("dragging");
      /* Pointer px → banner px: the real scale of the preview («По ширине», «1:1», large view). */
      const k=article.getBoundingClientRect().width/article.offsetWidth||factor;
      const start={x:event.clientX,y:event.clientY,cx:crop.x,cy:crop.y};
      const move=ev=>{
        const {rx,ry}=cropRange(img),dx=(ev.clientX-start.x)/k,dy=(ev.clientY-start.y)/k;
        if(rx>.5)crop.x=Math.max(0,Math.min(1,start.cx-dx/rx));
        if(ry>.5)crop.y=Math.max(0,Math.min(1,start.cy-dy/ry));
        setHint(axisHint(img));
        styleCrop(img);
      };
      const up=()=>{frameEl.removeEventListener("pointermove",move);frameEl.classList.remove("dragging");refreshStage();};
      frameEl.addEventListener("pointermove",move);frameEl.addEventListener("pointerup",up,{once:true});frameEl.addEventListener("pointercancel",up,{once:true});
    });
  }
  function nudgeCrop(dx,dy){
    const img=cropImage();if(!img)return;
    const {rx,ry}=cropRange(img);
    if((dx&&rx<=.5)||(dy&&ry<=.5)){setHint(axisHint(img));return;}
    crop.x=Math.max(0,Math.min(1,crop.x+dx));crop.y=Math.max(0,Math.min(1,crop.y+dy));setHint(axisHint(img));styleCrop(img);refreshStage();
  }
  function setCropZoom(zoom){
    if(!crop)return;crop.zoom=Math.max(1,Math.min(3,zoom));
    const out=$(".crop-zoom output");if(out)out.textContent=Math.round(crop.zoom*100)+"%";
    const img=cropImage();if(img){styleCrop(img);setHint(axisHint(img));}
    clearTimeout(cropZoomTimer);cropZoomTimer=setTimeout(refreshStage,200);
  }
  let cropZoomTimer=0;
  function cropAction(action){
    const r=selected(),d=ui.device,name=M.DEVICES[d].name;
    if(action==="crop-fix"){
      /* Content Manager hands the same slide and device to the Design Lab editor. */
      if(!r)return;
      ui.mode="lab";ui.labPreset=M.layout(r,d).preset;ui.frameScope="device";
      if(!["draft","both"].includes(ui.compare))ui.compare="draft";
      cropAction("crop-start");return;
    }
    if(action==="crop-start"){
      const v=r&&viewRecord(r,"draft"),l=v&&M.layout(v,d);
      if(!l||l.format!=="dynamic"||!l.photo){toast("Кадрирование доступно для подачи «Фото + оффер» с выбранным фото.");return;}
      if(!lab()){ui.mode="lab";ui.labPreset=M.layout(r,d).preset;}
      if(!["draft","both"].includes(ui.compare))ui.compare="draft";
      /* The editor opens on the frame as it is now: a saved crop as saved; otherwise the photo is measured
         in the draft view after this render (focus, source framing or panorama) and turned into a crop. */
      const state=cropState(v,d);cropHint="";
      if(state.active){crop={...state.crop};render();$('[data-crop-zoom]')?.focus({preventScroll:true});return;}
      crop=null;cropEntry={src:l.photo};render();return;
    }
    if(action==="crop-reset-all"){
      const devices=Object.keys(M.DEVICES).filter(k=>Object.hasOwn(r.overrides[k],"crop"));
      dialogContent("Сбросить индивидуальные кадры?",`<p class="dialog-intro">Свои кадры будут удалены для: <b>${devices.map(k=>M.DEVICES[k].name).join(", ")}</b>. Эти адаптивы покажут общий кадр.</p><div class="dialog-buttons">${btn("close","Оставить",{cls:"outline"})}${btn("crop-reset-confirm","Сбросить ("+devices.length+")",{cls:"danger"})}</div>`);return;
    }
    if(action==="crop-reset-confirm"){for(const k of Object.keys(M.DEVICES))delete r.overrides[k].crop;closeDialog();mutation();toast("Индивидуальные кадры сброшены. Показывается общий кадр.");return;}
    if(action==="crop-revert-device"){delete r.overrides[d].crop;mutation();toast(name+" снова показывает общий кадр.");return;}
    if(!crop)return;
    const value={x:+crop.x.toFixed(4),y:+crop.y.toFixed(4),zoom:+crop.zoom.toFixed(3),src:crop.src,version:cropSource(crop.src),...(crop.frame?{frame:crop.frame}:{})};
    if(action==="crop-cancel"){crop=null;cropHint="";render();toast("Кадрирование отменено.");return;}
    if(action==="crop-save-device"){crop=null;saveFrameDraft(d,{crop:value},`Черновик сохранён: свой кадр только для ${name}. Остальные адаптивы не изменились. Слайд в Content Manager пока прежний.`);return;}
    if(action==="crop-save-common"){
      crop=null;
      const own=Object.keys(M.DEVICES).filter(k=>Object.hasOwn(viewRecord(r,"draft").overrides[k],"crop")).map(k=>M.DEVICES[k].name);
      saveFrameDraft("common",{crop:value},"Черновик сохранён: общий кадр."+(own.length?" Свои кадры остаются у: "+own.join(", ")+".":"")+" Слайд в Content Manager пока прежний.");return;
    }
  }
  function handleAction(action,value,id){
    const r=selected();
    if(VS&&action.startsWith("vs-")){void VS.handle(action,value);return;}
    if(action.startsWith("crop-")){cropAction(action);return;}
    if(action.startsWith("frame-")){frameAction(action,value);return;}
    switch(action){
      case "object": if(ui.object!==value){ui.object=value;crop=null;}closeDialog();render();break;
      case "mode": if(ui.mode!==value){ui.mode=value;ui.compare="draft";crop=null;if(r)ui.labPreset=M.layout(r,ui.device).preset;}render();break;
      case "device": crop=null;ui.device=value;ui.width=M.DEVICES[value].width;if(r)ui.labPreset=M.layout(r,value).preset;render();break;
      case "expand": ui.expanded=!ui.expanded;ui.actualSize=false;render();$('[data-action="expand"]').focus({preventScroll:true});break;
      case "zoom": ui.actualSize=!ui.actualSize;refreshStage();break;
      case "tab": ui.tab=value;renderInspector();updateFocusControl($('#stage [data-view="cm"] .banner'));checkTargetUI();break;
      case "slide": changeSlide(value);break;
      case "prev": move(-1);break;
      case "next": move(1);break;
      case "preset": changeLayout("preset",value);break;
      case "format": changeLayout("format",value);if(value==="ready"&&!selectedLayout()["ready_"+ui.locale])showModal("gallery");break;
      case "copy-ad": {
        const content=value==="erid"?r.erid:adRows(r).filter(([,v])=>v).map(([k,v])=>k+": "+v).join("\n");
        navigator.clipboard.writeText(content).then(()=>$("#ad-feedback").textContent="Скопировано",()=>$("#ad-feedback").textContent="Выделите и скопируйте данные вручную.");
        break;
      }
      case "compare": ui.compare=value;render();break;
      case "lab-preset": ui.labPreset=value;render();break;
      case "export-png": void downloadSlide();break;
      case "save": void persist();break;
      case "reset-key": delete r.overrides[ui.device][value];mutation();break;
      case "reset-device": r.overrides[ui.device]={};mutation();toast("Адаптив снова наследует общие настройки.");break;
      case "safe": ui.safe=!ui.safe;render();break;
      case "angle": changeEffect(["effect","direction"],Number(value),false);break;
      case "reset-stop": {
        const [stop,channel]=value.split(".").map(Number);
        const reference=M.baseEffect(ui.labPreset,ui.device).stops[stop][channel];
        changeEffect(["stop",stop,channel],reference,false);
        break;
      }
      case "reset-effect": {const key=M.draftKey(r.id,ui.device,ui.labPreset);touchVariant(r);if(data.drafts[key]){delete data.drafts[key][value];if(!Object.keys(M.baseEffect(ui.labPreset,ui.device)).some(k=>Object.hasOwn(data.drafts[key],k)))delete data.drafts[key];}mutation();break;}
      case "reset-draft": delete data.drafts[M.draftKey(r.id,ui.device,ui.labPreset)];touchVariant(r);mutation();break;
      case "choose-asset": {const key=selectedLayout().format==="ready"?"ready_"+ui.locale:"photo";closeDialog();changeLayout(key,value);break;}
      case "create": {const record=M.makeRecord(value);record.order=Math.max(0,...data.records.map(x=>x.order))+100;data.records.push(record);ui.subset="all";ui.id=record.id;ui.scope="common";ui.tab="copy";ui.labPreset=record.common.preset;closeDialog();mutation();break;}
      case "confirm-remove": data.records=data.records.filter(x=>x.id!==r.id);for(const key of Object.keys(data.drafts))if(key.startsWith(r.id+"/"))delete data.drafts[key];if(data.frameLab)delete data.frameLab.drafts[r.id];if(!M.deckRecords(data,ui.subset).length)ui.subset="all";selectInDeck();closeDialog();mutation();break;
      case "archive-slides": ui.subset="archive";selectInDeck();render();break;
      case "all-slides": ui.subset="all";selectInDeck();render();break;
      case "pure-test": {
        const pure=data.records.filter(item=>item.sample.startsWith("pure"));
        if(!pure.length){toast("Обе тестовые записи Pure-C удалены из этой кампании.");break;}
        Object.assign(ui,{subset:"pure",locale:"ru",device:"mobile",width:375,id:pure[0].id,mode:"cm",tab:"layout",scope:"common"});render();break;
      }
      case "close": closeDialog();break;
      default: showModal(action,id);
    }
  }
  function changeEffect(path,value,live){
    const r=selected(),key=M.draftKey(r.id,ui.device,ui.labPreset);
    const patch=data.drafts[key]||{};
    if(path[0]==="stop"){
      const stops=M.effectFor(data,r,ui.device,ui.labPreset,true).stops.map(s=>s.slice());
      const i=Number(path[1]),j=Number(path[2]);stops[i][j]=Number(value);patch.stops=stops;
    }else patch[path[1]]=value;
    Object.assign(patch,{referenceVersion:r.layoutVersion,testedWidth:ui.width,testedLocale:ui.locale,sourceNode:ui.device==="tablet"?M.sources.tablet:M.sources[ui.labPreset][ui.device]});
    data.drafts[key]=patch;touchVariant(r);mark();refreshStage();if(!live)renderInspector();
    else {const reset=$('[data-action="reset-draft"]');if(reset)reset.disabled=false;}
  }
  function bind(input,live){
    const name=input.dataset.bind;if(!name)return;
    const [area,key]=name.split(".");
    let value=input.type==="checkbox"?input.checked:input.value;
    if(input.type==="number"||input.type==="range"){
      if(value===""||!input.validity.valid){if(!live)input.reportValidity();return;}
      value=Number(value);
    }
    const r=selected();
    if(area==="vs"){VS.bind(input,live);return;}
    if(name==="ui.width"){if(!live)setWidth(value);return;}
    if(area==="ui"){
      if(key==="date"&&!value)return;
      ui[key]=value;if(modalState==="gallery"){render();showModal("gallery");return;}
      if(["locale","country","audience","date"].includes(key))reselect();render();
      if(modalState==="filter"&&$("#filter-result"))$("#filter-result").textContent="В выборке: "+M.eligible(data,ui).length;return;
    }
    if(area==="data"){
      if(key==="fixed")data.fixed[ui.device]=value;else data[key]=value;
      mark();refreshStage();return;
    }
    if(!r)return;
    if(area==="market"){
      r.warningMarkets??={};
      if(value==="inherit")delete r.warningMarkets[ui.country];else r.warningMarkets[ui.country]=value==="true";
      mutation();return;
    }
    if(area==="hex"){
      if(live)return;
      if(!/^#[a-f0-9]{6}$/i.test(value)){input.setCustomValidity("Введите шесть HEX-цифр после #");input.reportValidity();return;}
      input.setCustomValidity("");changeEffect(["effect","color"],value,false);return;
    }
    if(area==="layout"){changeLayout(key,value);return;}
    if(area==="frame"){const target=ui.frameScope==="common"?"common":ui.device;saveFrameDraft(target,{[key]:value},`Черновик сохранён: ${FOCUS_LABEL[value]||value} · ${target==="common"?"общий кадр":"только "+M.DEVICES[target].name}.`);return;}
    if(area==="embedded"){changeLayout(key+"_"+ui.locale,value?selectedLayout()["ready_"+ui.locale]:"");return;}
    if(area==="effect"||area==="stop"){changeEffect(name.split("."),value,live);if(live){
      for(const peer of document.querySelectorAll('[data-bind="effect.'+CSS.escape(key)+'"]'))if(peer!==input)peer.value=value;
      if(key==="color"){const hex=$('[data-bind="hex.color"]');if(hex)hex.value=value;}
    }return;}
    if(area==="record"){r[key]=value;}else if(area==="copy"){r.copy[ui.locale][key]=value;}
    mark();renderDeck();refreshStage();checkTargetUI();
    if(!live&&(input.type==="checkbox"||input.tagName==="SELECT"||ui.tab==="show"))renderInspector();
  }
  function keepFocus(button){
    if(button.isConnected||$("#dialog").open)return;
    const match=`[data-action="${escSel(button.dataset.action)}"]${button.dataset.value!==undefined?`[data-value="${escSel(button.dataset.value)}"]`:""}`;
    $(match)?.focus({preventScroll:true});
  }
  document.addEventListener("click",event=>{
    const b=event.target.closest("[data-action]");if(!b||b.disabled)return;
    handleAction(b.dataset.action,b.dataset.value,b.dataset.id);
    if(event.detail===0)keepFocus(b);
  });
  document.addEventListener("input",event=>{
    const el=event.target;
    if(el.matches('textarea,input[type="text"],input[type="search"],input[type="url"],input[type="range"],input[type="color"]')&&el.dataset.bind)bind(el,true);
    if(el.dataset.cropZoom!==undefined)setCropZoom(Number(el.value)/100);
  });
  document.addEventListener("change",event=>{
    const el=event.target;
    if(el.dataset.bind==="hex.color"||el.type==="color"){bind(el,false);return;}
    if(el.id==="upload"){void upload(el.files[0]);return;}
    if(el.dataset.vsUpload!==undefined){void VS.upload(el);return;}
    if(el.matches('textarea,input[type="text"],input[type="search"],input[type="url"],input[type="color"]'))return;
    if(el.dataset.bind)bind(el,false);
  });
  document.addEventListener("keydown",event=>{
    if(crop&&!$("#dialog").open){
      if(event.key==="Escape"){event.preventDefault();cropAction("crop-cancel");return;}
      const step=event.shiftKey?.1:.02,moves={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]};
      if(moves[event.key]&&!event.target.matches("input,select,textarea")){event.preventDefault();nudgeCrop(...moves[event.key]);return;}
    }
    if(event.key==="Escape"&&ui.expanded&&!$("#dialog").open){ui.expanded=false;ui.actualSize=false;render();$('[data-action="expand"]')?.focus();}
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="s"){event.preventDefault();void persist();}
  });
  $("#dialog").addEventListener("close",()=>{modalState=null;if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});});
  $("#dialog").addEventListener("click",event=>{if(event.target===$("#dialog")){const rect=event.target.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)closeDialog();}});
  let lastWidth=0;
  new ResizeObserver(entries=>{const width=entries[0].contentRect.width;if(width!==lastWidth){lastWidth=width;refreshStage();}}).observe($("#stage"));
  document.fonts.addEventListener("loadingdone",refreshStage);
  document.addEventListener("dblclick",event=>{
    const img=event.target.closest('#stage [data-view="cm"] .creative-img, #stage [data-view="draft"] .creative-img');
    if(img&&!crop)cropAction(lab()?"crop-start":"crop-fix");
  });
  document.querySelectorAll("[data-icon]").forEach(el=>el.innerHTML=icon(el.dataset.icon));
  async function boot(){
    try{const saved=await M.restore();if(saved?.data?.schema===1){data=M.readSavedProject(saved);ui={...ui,...saved.ui,expanded:false,actualSize:false};revision=saved.revision;}}
    catch{storageError="Локальное хранилище недоступно. Сохранение потребует разрешения браузера.";}
    if(VS){
      // Visual Studio state is added to the project by a repeatable migration; the banner data is untouched.
      VS.migrate(data);VS.ensureUI(ui);
      try{const missing=await VS.hydrate(data);if(missing.length)storageError=`Не найдены файлы в хранилище браузера: ${missing.join(", ")}. Проект открыт без них.`;}
      catch{storageError="Хранилище файлов недоступно. Проект открыт без загруженных изображений.";}
    }
    selectInDeck();
    render();if(storageError)toast(storageError);
  }
  if(VS)VS.attach({get data(){return data;},get ui(){return ui;},mark,render,toast,selected,closeDialog,
    dialog:(title,content,wide)=>{dialogContent(title,content,wide);modalState="vs";}});
  void boot();
})();
