(function(){
  "use strict";
  const {escape:h}=window.PromoView, M=window.PromoModel;
  const paths={
    layers:"M12 3 2.5 8.3 12 13.6l9.5-5.3L12 3Zm-9.5 9.1 9.5 5.3 9.5-5.3M2.5 16l9.5 5.3 9.5-5.3",
    edit:"M4 20h4l12-12-4-4L4 16v4Zm10-14 4 4",lab:"M9 3h6m-5 0v7L4 19a1.4 1.4 0 0 0 1.2 2h13.6a1.4 1.4 0 0 0 1.2-2l-6-9V3M7.5 15h9",
    desktop:"M3 4.5h18v13H3zm9 13V21m-5 0h10",tablet:"M5 3h14v18H5zm6 15h2",mobile:"M7 2.5h10v19H7zm4 16h2",
    book:"M3 4.5c3-1.5 6-1.3 9 .9 3-2.2 6-2.4 9-.9v14c-3-1.2-6-.9-9 1.2-3-2.1-6-2.4-9-1.2zM12 5v14",
    save:"M4 4h13l3 3v13H4zM8 4v6h8V4M8 20v-6h8v6",check:"m4 12 5 5L20 6",chevron:"m9 5 7 7-7 7",
    down:"m6 9 6 6 6-6",prev:"m14 6-6 6 6 6",next:"m10 6 6 6-6 6",plus:"M12 5v14M5 12h14",
    grid:"M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z",
    image:"M3 4h18v16H3zm0 13 6-6 4 4 3-3 5 5M15 8h.01",
    expand:"M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",collapse:"M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5",
    globe:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-18 0h18m-9-9c-5 5-5 13 0 18 5-5 5-13 0-18Z",
    tune:"M4 6h8m4 0h4M4 12h2m4 0h10M4 18h10m4 0h2m-8-15v6M7 9v6m8 0v6",
    stack:"M4 5h16v5H4zm0 9h16v5H4z",link:"M10 7l2-2a4.2 4.2 0 1 1 6 6l-3 3M14 17l-2 2a4.2 4.2 0 1 1-6-6l3-3m0 5 6-6",
    reset:"M4 10a8 8 0 1 1 1.5 7M4 4v6h6",close:"m6 6 12 12M18 6 6 18",info:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 11v6m0-10h.01",
    arrow:"M5 12h14m-6-6 6 6-6 6",external:"M13 4h7v7m0-7L10 14m0-9H4v15h15v-6",upload:"M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5",
    clock:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 6v6l4 2",trash:"M4 6h16m-13 0 1 15h8l1-15M9 6V3h6v3",
    view:"M2 12c6-9 14-9 20 0-6 9-14 9-20 0Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
    ruler:"m3 17 14-14 4 4L7 21zM9 11l2 2m2-6 2 2m-10 6 2 2",list:"M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5",
    file:"M5 3h9l5 5v13H5zm8 0v6h6",alert:"m12 3 10 18H2zM12 9v5m0 3h.01",folder:"M3 6h7l2 2h9v12H3z"
  };
  function icon(name,size=18){return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.grid}"/></svg>`;}
  function btn(action,label,options={}){
    const {value,cls="plain",symbol,pressed,title,disabled,id}=options;
    return `<button type="button" class="${cls}" data-action="${action}" ${id?`id="${id}"`:""} ${value!==undefined?`data-value="${h(value)}"`:""} ${pressed!==undefined?`aria-pressed="${pressed}"`:""} ${title?`title="${h(title)}" aria-label="${h(title)}"`:""} ${disabled?"disabled":""}>${symbol?icon(symbol):""}${label}</button>`;
  }
  function select(bind,items,value,label,cls=""){
    return `<select data-bind="${bind}" aria-label="${h(label)}" class="${cls}">${Object.entries(items).map(([k,v])=>`<option value="${h(k)}" ${k===String(value)?"selected":""}>${h(v)}</option>`).join("")}</select>`;
  }
  function field(label,bind,value,options={}){
    const {type="text",multi=false,placeholder="",min,max,step,help="",options:items}=options;
    const attrs=`data-bind="${bind}" aria-label="${h(label)}" placeholder="${h(placeholder)}"${min!=null?` min="${min}"`:""}${max!=null?` max="${max}"`:""}${step?` step="${step}"`:""}`;
    const input=items?select(bind,items,value,label):multi?`<textarea ${attrs} rows="2">${h(value)}</textarea>`:`<input type="${type}" ${attrs} value="${h(value)}">`;
    return `<label class="field"><span>${h(label)}</span>${input}${help?`<small>${h(help)}</small>`:""}</label>`;
  }
  function toggle(label,bind,value){return `<label class="switch-row"><span>${h(label)}</span><input type="checkbox" role="switch" data-bind="${bind}" ${value?"checked":""}><i aria-hidden="true"></i></label>`;}
  function block(title,body,aside=""){return `<section class="form-block"><div class="form-title"><h3>${title}</h3>${aside}</div>${body}</section>`;}
  function resetLink(key,record,ui){
    if(ui.scope!=="device")return "";
    return Object.hasOwn(record.overrides[ui.device],key)?btn("reset-key","Сбросить",{value:key,cls:"small-link",symbol:"reset",title:"Сбросить замену и наследовать общее значение"}):'<span class="micro">Наследуется</span>';
  }
  function cards(photo,preset,lab=false){
    return `<div class="presets">${Object.entries(M.PRESETS).map(([k,p])=>`<button class="preset ${k===preset?"sel":""}" data-action="${lab?"lab-preset":"preset"}" data-value="${k}" aria-pressed="${k===preset}" title="${p.name}"><span class="mini mini-${k}"><img src="${h(photo||"")}" alt=""><i></i><b></b></span><span><strong>${k}</strong> ${p.short}</span></button>`).join("")}</div>`;
  }
  function scopeBlock(r,ui){
    const d=M.DEVICES[ui.device].name,over=r.overrides[ui.device],count=Object.keys(over).length;
    return `<div class="scope"><div class="scope-line">${icon("link",16)}${select("ui.scope",{common:"Общие настройки",device:"Только "+d},ui.scope,"Область изменений")}</div><p>${ui.scope==="common"?"Для Desktop, Tablet и Mobile":count?`${d} · своих значений: ${count}`:"Все значения наследуются"}${ui.scope==="device"&&count?btn("reset-device","Сбросить все",{cls:"small-link"}):""}</p></div>`;
  }
  function cropControls(r,ui){
    const photo=M.layout(r,ui.device).photo,own=Object.keys(M.DEVICES).filter(k=>Object.hasOwn(r.overrides[k],"crop"));
    const common=r.common.crop?.src===photo?"задан вручную":r.common.crop?"сохранён для другого файла":"по фокусу";
    const list=Object.entries(M.DEVICES).map(([k,d])=>`<span>${icon(k,14)} ${d.name}<b>${Object.hasOwn(r.overrides[k],"crop")?"свой":"общий"}</b></span>`).join("");
    return `<div class="crop-controls">${btn("crop-fix","Исправить кадр",{cls:"outline",symbol:"expand",title:"Открыть редактор кадра в Design Lab на этом слайде и адаптиве"})}
      ${Object.hasOwn(r.overrides[ui.device],"crop")?btn("crop-revert-device","Вернуть общий кадр",{cls:"small-link",symbol:"reset"}):""}</div>
      <p class="micro">Общий кадр: ${common}. Кадр правится в Design Lab, где видны упаковка, текст и кнопка: «Исправить кадр» или двойной клик по фото откроет редактор на ${h(M.DEVICES[ui.device].name)}.</p><div class="inherit-summary">${list}</div>
      ${own.length?btn("crop-reset-all","Сбросить индивидуальные кадры ("+own.length+")",{cls:"small-link",symbol:"trash"}):""}`;
  }
  function layoutPanel(data,r,ui){
    const l=ui.scope==="common"?r.common:M.layout(r,ui.device),d=ui.device;
    const ready=l.format==="ready",key=ready?"ready_"+ui.locale:"photo",a=M.assetFor(data,l[key],d,l.preset,l.format);
    const thumb=M.assetFor(data,l.photo,"desktop","B","dynamic");
    const photoBtn=`<button type="button" class="asset-btn" data-action="gallery">${a?`<img src="${h(a.src)}" alt="">`:icon("image",36)}<span><b>${h(a?.label||"Выбрать файл")}</b><small>${a?`${a.width} × ${a.height} px`:"Библиотека и загрузка"}</small></span>${icon("chevron",15)}</button>`+
      (!ready&&window.VS?`<div class="vs-from-gallery">${btn("vs-scene-pick","Из галереи товара",{cls:"outline",symbol:"stack"})}${data.uploads[l.photo]?.vs?`<span class="micro">Сцена кадра · версия ${h(data.uploads[l.photo].vs.hash)}</span>`:""}</div>`:"");
    const reset=k=>resetLink(k,r,ui);
    const format=block("Подача",`<div class="segment fill">${btn("format","Фото + оффер",{value:"dynamic",pressed:!ready})}${btn("format","Готовый креатив",{value:"ready",pressed:ready})}</div>`,reset("format"));
    const composition=ready?"":block("Композиция",cards(thumb?.src,l.preset)+`<p class="micro">Концепции на согласовании · ${M.VERSION}</p>`,reset("preset"));
    const decemberNode=!ready&&PROMO_DECEMBER[l.photo];
    const credit=a?.node?`<p class="micro asset-credit"><span>${ready?"Образец витрины "+h(a.market)+" · "+h(a.locale.toUpperCase()):decemberNode?"Декабрь · оригинал маркетинга":"Кадр из макета"}</span><a href="${M.figma(decemberNode||a.node)}" target="_blank" rel="noreferrer">Figma ↗</a></p>`:"";
    const media=block(ready?`Файл креатива · ${ui.locale.toUpperCase()}`:"Изображение",photoBtn+credit,reset(key));
    const action=a?.embeddedCTA?`<p class="form-note">CTA входит в изображение. По всему креативу доступен один переход.</p>`:toggle("Отдельная кнопка CTA","layout.readyCta",l.readyCta)+`<p class="micro">При скрытой кнопке переход доступен по всему изображению.</p>`;
    const baked=(label,key)=>toggle(label,"embedded."+key,Boolean(a)&&l[key+"_"+ui.locale]===l["ready_"+ui.locale])+(ui.scope==="device"&&Object.hasOwn(r.overrides[d],key+"_"+ui.locale)?reset(key+"_"+ui.locale):"");
    const checks=ready&&a?block("Текст внутри файла",(r.copy[ui.locale].restrictions?baked("Ограничения уже в файле","termsIn"):"")+(r.showWarning&&r.copy[ui.locale].warning?baked("Дисклеймер уже в файле","warningIn"):"")):"";
    const focus=ready?block("Действие на креативе",action,reset("readyCta")):
      block("Кадрирование",select("layout.focus",{source:"Кадр из источника",start:"К началу кадра",center:"Фокус по центру",end:"К концу кадра"},l.focus,"Фокус кадра")+'<p class="micro" id="crop-note" hidden></p>'+cropControls(r,ui),reset("focus"));
    return scopeBlock(r,ui)+format+composition+media+focus+(ready&&(r.copy[ui.locale].restrictions||r.showWarning&&r.copy[ui.locale].warning)?checks:"")+`<div class="inherit-summary">${Object.entries(M.DEVICES).map(([k,d])=>`<span>${icon(k,14)} ${d.name}<b>${Object.keys(r.overrides[k]).length||"↳"}</b></span>`).join("")}</div>`;
  }
  function copyPanel(r,ui){
    const t=r.copy[ui.locale],ready=M.layout(r,ui.device).format==="ready";
    const f=(label,key,options)=>field(label,"copy."+key,t[key],options);
    const main=field("Название в списке","record.name",r.name)+field("Тип баннера","record.type",r.type,{options:M.TYPES});
    const offerFields=f("Заголовок","title",{multi:true})+f("Описание","description",{multi:true})+f("Промофраза","phrase",{multi:true});
    let specific="";
    if(r.type==="promo")specific=f("Выгода","discount")+`<div class="two-fields">${f("Подпись выгоды","discountLabel")}${f("Видимый срок","deadline")}</div>`;
    if(r.type==="event")specific=f("Дата события","eventDate")+f("Город или формат","location");
    if(r.type==="new")specific=toggle("Показывать бейдж","record.showBadge",r.showBadge)+f("Текст бейджа","badge");
    const ad=toggle("Маркировка рекламы","record.ad",r.ad)+(r.ad?field("Рекламодатель","record.advertiser",r.advertiser)+field("ИНН","record.inn",r.inn||"")+field("Идентификатор рекламы (erid)","record.erid",r.erid||"")+field("Сайт рекламодателя","record.adSite",r.adSite||""):"")+toggle("Общий показ дисклеймера","record.showWarning",r.showWarning)+field("Предупреждение для рынка "+ui.country,"market.warning",r.warningMarkets?.[ui.country]===undefined?"inherit":String(r.warningMarkets[ui.country]),{options:{inherit:"Наследовать общий показ",true:"Показывать",false:"Скрыть"}})+toggle("Реклама БАД · контроль площади в РФ","record.supplementAd",!!r.supplementAd)+f("Текст дисклеймера","warning",{multi:true});
    return block("Запись",main)+block(`Оффер · ${ui.locale.toUpperCase()}`,ready?`<p class="form-note">В готовом креативе оффер входит в изображение. Тексты динамической подачи сохранены.</p>`+f("Ограничения","restrictions",{multi:true}):offerFields+specific+f("Ограничения","restrictions",{multi:true}))+block("Переход",f("Веб-адрес","url",{placeholder:"/ru/… или https://…"})+toggle("Открыть в новом окне","record.newWindow",r.newWindow)+toggle("Кнопка слайда","record.showCta",r.showCta)+(r.showCta?f("Подпись CTA","cta"):"")+f(ready?"Доступное имя креатива":"Альтернативный текст фото",ready?"creativeAlt":"alt",{multi:true})+field("Коды товаров","record.sku",r.sku,{placeholder:"Через запятую"})+field("Ссылка приложения","record.appUrl",r.appUrl))+block("Рекламная запись",ad);
  }
  const countries={all:"Все страны",RU:"Россия",DE:"Германия",KZ:"Казахстан",LV:"Латвия",SK:"Словакия"};
  const audiences={all:"Все",guest:"Гости",member:"Участники"};
  function showPanel(r,ui){
    const why=M.reasons(r,ui);
    return block("Условия показа",toggle("Активный слайд","record.active",r.active)+field("Страна","record.country",r.country,{options:countries})+field("Аудитория","record.audience",r.audience,{options:audiences})+field("Общая сортировка","record.order",r.order,{type:"number",min:0,max:99999})+field("Региональная сортировка","record.regionOrder",r.regionOrder,{type:"number",min:0,max:99999})+`<p class="micro">В тестовой выборке меньшие значения идут первыми. При равенстве общей сортировки используется региональная.</p>`)+block("Период публикации",field("Начало","record.from",r.from,{type:"date"})+field("Окончание","record.to",r.to,{type:"date"})+(r.from&&r.to&&r.to<r.from?`<p class="validation">Окончание раньше начала.</p>`:""))+block("Предпросмотр",`<p class="form-note">${why.length?"Вне выборки — "+h(why.join(", ")):"Слайд входит в текущую выборку."}</p>`+btn("filter","Параметры выборки",{symbol:"tune",cls:"outline"}));
  }
  function range(title,key,value,min,max,unit,step=1){
    const limits=`min="${min}" max="${max}" step="${step}" value="${value}"`;
    return `<div class="range-control"><span>${h(title)}<label><input type="number" data-bind="effect.${key}" aria-label="${h(title)} числом" ${limits}> ${unit}</label></span><input type="range" data-bind="effect.${key}" aria-label="${h(title)}" ${limits}></div>`;
  }
  function labPanel(data,r,ui){
    const p=ui.labPreset,d=ui.device,ef=M.effectFor(data,r,d,p,true),mobile=d==="mobile";
    const a=M.assetFor(data,M.layout(r,d).photo,d,p,"dynamic"),dirty=!!data.drafts[M.draftKey(r.id,d,p)];
    const positions=mobile?(p==="B"?{start:"Фото над оффером"}:{start:"Оффер сверху",end:"Оффер снизу"}):p==="B"&&d==="tablet"?{start:"Текст слева",end:"Текст справа",stack:"Фото над текстом"}:{start:"Текст слева",end:"Текст справа"};
    const efField=(label,key,opts)=>field(label,"effect."+key,ef[key],opts);
    const position=efField("Положение контента","position",{options:positions});
    const color=efField(p==="B"?"Цвет подложки":"Цвет защитного слоя","color",{type:"color"})+field("HEX · #RRGGBB","hex.color",ef.color);
    let controls="";
    if(p==="A")controls=range("Начальный радиус","startBlur",ef.startBlur,0,48," px")+range("Конечный радиус","endBlur",ef.endBlur,0,48," px");
    if(p==="C")controls=efField("Область затемнения","gradientSize",{options:{fixed:"Фиксированная · E5",content:"По границам текста"}})+(ef.gradientSize==="content"?range("Мягкий край","feather",ef.feather,8,160," px"):"")+ (ef.gradientSize==="content"?"":efField("Тип градиента","gradient",{options:{linear:"Линейный",radial:"Радиальный"}}))+`<div class="stop-scale" style="background:linear-gradient(90deg,${ef.stops.map(([p,a])=>ef.color+Math.round(a*2.55).toString(16).padStart(2,"0")+" "+p+"%").join(",")})">${ef.stops.map(([p],i)=>`<i style="left:${p}%">${i+1}</i>`).join("")}</div><div class="stops"><div class="stop-row head"><span>Стоп</span><span>Позиция, %</span><span>Альфа, %</span></div>${ef.stops.map(([pos,alpha],i)=>`<div class="stop-row"><span>${i+1}</span><input aria-label="Позиция стопа ${i+1}" type="number" min="${i?ef.stops[i-1][0]:0}" max="${i<3?ef.stops[i+1][0]:100}" data-bind="stop.${i}.0" value="${pos}"><input aria-label="Альфа стопа ${i+1}" type="number" min="0" max="100" data-bind="stop.${i}.1" value="${alpha}"></div>`).join("")}</div>`;
    if(p!=="B"&&ef.gradientSize!=="content")controls+=range("Размер зоны","area",ef.area,40,mobile?700:1500," px")+(ef.gradient!=="radial"||p==="A"?range("Направление","direction",ef.direction,0,360,"°"):"");
    if(p==="B")controls=(!mobile?range("Ширина колонки текста","split",Math.round(ef.split),25,62,"%"):"")+range("Радиус фото","radius",ef.radius,0,48," px");
    if(p!=="B"&&ef.gradientSize!=="content")controls+=range(mobile?"Ширина зоны":"Высота зоны","crossSize",ef.crossSize,20,100,"%");
    controls+=range("Ширина текстового блока","copyWidth",ef.copyWidth,45,100,"%")+color+range("Непрозрачность подложки","opacity",ef.opacity,0,100,"%");
    if(p!=="B"&&ef.gradientSize!=="content"&&(p==="A"||ef.gradient==="linear"))controls+=`<div class="directions" aria-label="Направление">${[[0,"↑"],[90,"→"],[180,"↓"],[270,"←"]].map(([deg,arrow])=>btn("angle",arrow,{value:deg,title:"Направление "+deg+"°",pressed:ef.direction===deg})).join("")}</div>`;
    if(r.type==="promo"&&r.copy[ui.locale].discount)controls+=efField("Иерархия акции","order",{options:{title:"Заголовок выше скидки",benefit:"Скидка выше заголовка"}});
    const base=M.baseEffect(p,d),patch=data.drafts[M.draftKey(r.id,d,p)]||{};
    const resetFields=Object.keys(base).filter(k=>Object.hasOwn(patch,k)).map(k=>{const label={position:"Положение",direction:"Направление",startBlur:"Начальный радиус",endBlur:"Конечный радиус",area:"Размер зоны",color:"Цвет",opacity:"Непрозрачность",gradient:"Тип градиента",stops:"Стопы градиента",split:"Ширина колонки",radius:"Радиус фото",crossSize:"Поперечная зона",copyWidth:"Ширина текста",gradientSize:"Область затемнения",feather:"Мягкий край",order:"Иерархия"}[k];return btn("reset-effect",label,{value:k,cls:"outline",symbol:"reset"});}).join("");
    let stopResets="";
    if(p==="C" && patch.stops){
      ef.stops.forEach(([position,alpha],i)=>{
        const values=[position,alpha];
        for(const [channel,reference] of base.stops[i].entries()){
          if(values[channel]===reference)continue;
          const crossed=channel===0 && (reference<(ef.stops[i-1]?.[0]??0) || reference>(ef.stops[i+1]?.[0]??100));
          const label=(channel===0?"Позиция":"Альфа")+" · стоп "+(i+1);
          const title=crossed?"Сначала верните соседнюю позицию или сбросьте все стопы":label+" · вернуть "+reference+"%";
          stopResets+=btn("reset-stop",label,{value:i+"."+channel,cls:"outline",symbol:"reset",disabled:crossed,title});
        }
      });
    }
    controls+=`<details class="param-help"><summary>Как работают параметры</summary><p>Радиусы задают размытие на начале и конце зоны в пикселях макета. Стрелка задаёт направление для исходной позиции. При переносе оффера на противоположную сторону направление зеркалится. Альфа задаёт плотность цвета каждого стопа. Общая непрозрачность умножает эти значения. В режиме по тексту мягкий край отсчитывается от области набора наружу и заканчивается прозрачностью. Бирюзовый контур отмечает интерфейс, оранжевый — защиту текста, малиновый — вручную отмеченный объект на исходном фото.</p></details>`+(resetFields?block("Сбросить к эталону",`<div class="resets">${resetFields}${stopResets}</div>`):"");
    return `<div class="lab-note">${icon("lab")}<div><b>Лабораторный черновик</b><p>${M.DEVICES[d].name} · отдельная копия пресета</p></div></div>`+block("Базовая композиция",cards(a?.src,p,true),`<span class="mono micro">${M.VERSION}</span>`)+block("Параметры эксперимента",position+controls)+block("Версия",`<p class="form-note">${dirty?`Параметры записаны для ${ef.testedWidth} px · ${h(ef.testedLocale?.toUpperCase())}. `:""}Рабочий слайд получит эти параметры для своей композиции после «Передать в Content Manager» и «Применить к слайду».</p>`+btn("reset-draft","Вернуть параметры эталона",{symbol:"reset",cls:"outline",disabled:!dirty}));
  }
  window.StudioControls={icon,btn,select,field,toggle,block,layoutPanel,copyPanel,showPanel,labPanel,countries,audiences};
})();
