(function(){
  "use strict";
  const VERSION = "E5 · v1.0";
  const DEVICES = {desktop:{name:"Desktop",width:1344},tablet:{name:"Tablet",width:919},mobile:{name:"Mobile",width:375}};
  const PRESETS = {A:{name:"Progressive Blur",short:"Блюр"},B:{name:"Split Layout",short:"Сплит"},C:{name:"Gradient Overlay",short:"Тень"}};
  const TYPES = {promo:"Акция",new:"Новинка",service:"Сервис",event:"Событие",article:"Лонгрид"};
  const figma = id => "https://www.figma.com/design/V3SQr95zVacd3GSCGmwfFG/Rich-components?node-id=" + id.replace(":","-");
  const sources = {
    audit:"10955:25430", concepts:"10907:22783", media:"10850:14262", lab:"10981:8386", heights:"10981:8431",
    types:"10980:8445", tablet:"10967:8386", formats:"10836:22194", pureShort:"10907:23007",pureFull:"10907:23037",
    B:{desktop:"10907:22802",mobile:"10907:22831"},A:{desktop:"10907:22866",mobile:"10907:22898"},C:{desktop:"10907:22939",mobile:"10907:22970"}
  };
  const textFields = {title:"",description:"",phrase:"",discount:"",discountLabel:"",deadline:"",restrictions:"",cta:"",alt:"",creativeAlt:"",warning:"",url:"",badge:"",eventDate:"",location:""};
  const LANGUAGES={ru:"Русский",de:"Deutsch · длинный перевод",lv:"Latviešu · сервис",sk:"Slovenčina · событие"};
  const locales = {
    ru:{discountLabel:"Скидка",cta:"Выбрать продукты",warning:"БАД не является лекарственным средством",badge:"Новинка"},
    de:{discountLabel:"Rabatt",cta:"Produkte auswählen",warning:"Nahrungsergänzungsmittel sind keine Arzneimittel.",badge:"Neu"}
  };
  function offer(loc,values) {return {...textFields,...locales[loc],...values};}
  const examples = {
    promo:{
      name:"Parashield K+",photo:"para",preset:"A",
      ru:{title:"Parashield K+",phrase:"Ваш плюс на сегодня",discount:"−10%",deadline:"До 15.12",alt:"Набор Parashield K+",url:"/ru/test/collections/parashield"},
      de:{title:"Parashield K+ im Aktionsangebot",phrase:"Ihr Vorteil bei ausgewählten Produkten",discount:"−10%",deadline:"Bis 15.12",alt:"Parashield K+ Set",url:"/de/test/collections/parashield"}
    },
    new:{
      name:"Корал Артишок",photo:"artichoke",preset:"B",
      ru:{title:"Корал Артишок",description:"Экстракт артишока в капсулах",cta:"Открыть карточку",alt:"Упаковка Корал Артишок",url:"/ru/test/products/artichoke"},
      de:{title:"Coral Artichoke",description:"Artischockenextrakt in Kapselform",cta:"Produkt ansehen",alt:"Coral Artichoke Packung",url:"/de/test/products/artichoke"}
    },
    service:{
      name:"Доставка заказов",photo:"omega",preset:"B",
      ru:{title:"Доставка заказов",description:"Выберите удобный способ получения заказа в вашем регионе.",restrictions:"Условия зависят от адреса доставки",cta:"Узнать условия",warning:"",alt:"Креатив для проверки сервисного баннера",url:"/ru/test/services/delivery"},
      de:{title:"Lieferung Ihrer Bestellung",description:"Wählen Sie die für Ihre Region verfügbare Lieferoption.",restrictions:"Die Bedingungen richten sich nach der Lieferadresse.",cta:"Lieferbedingungen",warning:"",alt:"Motiv für die Servicevorschau",url:"/de/test/services/delivery"}
    },
    event:{
      name:"Встреча Coral Club",photo:"skin",preset:"C",
      ru:{title:"Встреча Coral Club",eventDate:"12 декабря",location:"Онлайн",description:"Открытая встреча с экспертами клуба",cta:"Регистрация",warning:"",alt:"Креатив демонстрационного события",url:"/ru/test/events/club"},
      de:{title:"Coral Club Veranstaltung",eventDate:"12. Dezember",location:"Online",description:"Offener Austausch mit unseren Expertinnen und Experten",cta:"Zur Anmeldung",warning:"",alt:"Motiv für das Testevent",url:"/de/test/events/club"}
    },
    article:{
      name:"Гид по составу",photo:"peptides",preset:"A",
      ru:{title:"Как читать состав продукта",description:"Разбираем этикетку и объясняем, на что обратить внимание при выборе продукта.",cta:"Читать статью",warning:"",alt:"Тестовая обложка со снимком Promarine",url:"/ru/test/journal/ingredients"},
      de:{title:"Wie Sie die Zusammensetzung eines Produktes richtig lesen",description:"Ein ausführlicher Leitfaden zu den Informationen auf der Verpackung und zur Auswahl eines passenden Produkts.",cta:"Artikel lesen",warning:"",alt:"Testmotiv Promarine",url:"/de/test/journal/ingredients"}
    }
  };
  function makeRecord(type="promo",id=crypto.randomUUID()) {
    const e=examples[type];
    return {id,type,name:e.name,layoutVersion:VERSION,sample:"",common:{format:"dynamic",preset:e.preset,photo:e.photo,ready_ru:"",ready_de:"",ready_lv:type==="service"?"ready-service":"",ready_sk:type==="event"?"ready-event":"",focus:"source",readyCta:false},
      overrides:{desktop:{},tablet:{},mobile:{}},copy:{ru:offer("ru",e.ru),de:offer("de",e.de),lv:{...textFields,url:type==="service"?"/lv/test/services/delivery":""},sk:{...textFields,url:type==="event"?"/sk/test/events/coral-vibe":""}},
      supplementAd:false,ad:true,advertiser:"Coral Club · демонстрационная запись",showWarning:!!(e.ru.warning??locales.ru.warning),showCta:true,showBadge:true,
      active:true,country:"all",audience:"all",from:"",to:"",order:100,regionOrder:100,appUrl:"",newWindow:false,sku:""};
  }
  function decemberExamples(){
    const promo=makeRecord("promo","december-para");
    promo.supplementAd=true;
    const product=makeRecord("new","december-artichoke");
    const guide=makeRecord("article","december-peptides");
    guide.name=window.PROMO_ASSETS.peptides.label;
    guide.common.preset="C";
    product.order=200;
    guide.order=300;
    return [promo,product,guide];
  }
  function initialData(){
    const short=makeRecord("promo","pure-short");short.sample="pureShort";short.supplementAd=true;short.name="Pure-C · короткий";short.common.photo="pure";short.common.preset="B";short.order=200;
    short.copy.ru=offer("ru",{title:"Pure-C 500 мг",discount:"−10%",deadline:"13.11–30.11",alt:"Pure-C 500 мг на зелёном фоне",warning:"БАД не является лекарственным средством.",url:"/ru/test/products/pure-c"});
    short.copy.de=offer("de",{title:"Pure-C 500 mg",discount:"−10%",deadline:"13.11–30.11",alt:"Pure-C 500 mg auf grünem Grund",url:"/de/test/products/pure-c"});
    const full=structuredClone(short);full.id="pure-full";full.sample="pureFull";full.name="Pure-C · полный";full.order=300;
    Object.assign(full.copy.ru,{title:"Ноябрьское предложение\nна Pure-C 500 мг\nдля участников акции",phrase:"Скидка на выбранные товары\nпо условиям акции.",restrictions:"Скидка действует на товар акции.\nПодробности — на странице акции."});
    Object.assign(full.copy.de,{title:"Das Novemberangebot für Pure-C 500 mg für alle Teilnehmenden der Aktion",phrase:"Preisvorteil auf ausgewählte Produkte im Aktionszeitraum.",restrictions:"Die Teilnahmebedingungen und alle Einzelheiten finden Sie auf der Aktionsseite."});
    return {schema:1,decemberExamplesAdded:true,records:[...decemberExamples(),short,full],drafts:{},uploads:{},strategy:"active",fixed:{desktop:480,tablet:420,mobile:520}};
  }
  function initialUI(){
    const device=window.innerWidth<690?"mobile":"desktop";
    return {id:"december-para",mode:"cm",device,width:DEVICES[device].width,scope:"common",tab:"layout",locale:"ru",country:"RU",audience:"guest",date:"2026-11-25",subset:"all",compare:"draft",labPreset:"A",expanded:false,actualSize:false};
  }
  function readSavedProject(project){
    const data=project.data;
    for(const record of data.records){
      const defaults=makeRecord(record.type,record.id);
      record.common={...defaults.common,...record.common};
      record.regionOrder??=100;
      record.newWindow??=false;
      record.sample??=defaults.sample;
      record.supplementAd??=(record.sample==="healthy"||record.sample.startsWith("pure"));
      for(const key of Object.keys(LANGUAGES)){
        record.copy[key]={...defaults.copy[key],...record.copy[key]};
      }
    }
    // Preserve the saved campaign, including edits to the former starter slide.
    if(!data.decemberExamplesAdded && data.records.some(r=>r.sample==="healthy")){
      const existing=new Set(data.records.map(r=>r.id));
      data.records.unshift(...decemberExamples().filter(r=>!existing.has(r.id)));
    }
    data.decemberExamplesAdded=true;
    return data;
  }
  function layout(record,device){return {...record.common,...record.overrides[device]};}
  function reasons(record,context){
    const reasons=[];
    if(!record.active) reasons.push("показ выключен");
    if(record.from && context.date<record.from)reasons.push("показ ещё не начался");
    if(record.to && context.date>record.to)reasons.push("показ завершён");
    if(record.country!=="all"&&record.country!==context.country)reasons.push("другая страна");
    if(record.audience!=="all"&&record.audience!==context.audience)reasons.push("другая аудитория");
    const t=record.copy[context.locale], l=layout(record,context.device);
    const format=context.mode==="lab"&&record.id===context.id?"dynamic":l.format;
    if(format==="dynamic"&&!t.title.trim())reasons.push("нет заголовка для этой локали");
    if(format==="ready"&&!l["ready_"+context.locale])reasons.push("нет креатива для этой локали");
    return reasons;
  }
  function deckRecords(data,subset="all"){
    return data.records.filter(record=>{
      if(record.sample.startsWith("pure"))return subset==="pure";
      if(record.sample==="healthy")return subset==="archive";
      return subset==="all";
    }).sort(byOrder);
  }
  function eligible(data,context){
    return deckRecords(data,context.subset).filter(record=>!reasons(record,context).length);
  }
  function byOrder(a,b){return a.order-b.order||a.regionOrder-b.regionOrder;}
  function baseEffect(preset,device){
    const mobile=device==="mobile",tablet=device==="tablet";
    return {position:"start",direction:mobile?180:90,startBlur:20,endBlur:0,area:preset==="C"?(mobile?190:tablet?590:800):(mobile?200:tablet?530:760),
      color:preset==="C"?"#331f0f":preset==="A"?"#fcf7f0":"#ffffff",opacity:preset==="A"?(mobile?60:62):100,
      gradient:mobile?"linear":"radial",stops:mobile?[[0,74],[60,66],[88,40],[100,0]]:[[0,78],[45,60],[75,25],[100,0]],
      split:36.01,radius:mobile?16:20,crossSize:100,copyWidth:100,gradientSize:"fixed",feather:36,order:"title"};
  }
  function draftKey(id,device,preset){return [id,device,preset].join("/");}
  /* Base preset → what Content Manager applied to the slide (record.effects["device/preset"]) → the Design Lab
     draft on top. The E5 reference stays the base preset. */
  function effectFor(data,record,device,preset,withDraft,reference=false){
    return {...baseEffect(preset,device),...(reference?{}:record.effects?.[device+"/"+preset]||{}),...(withDraft?data.drafts[draftKey(record.id,device,preset)]:{})};
  }
  function assetFor(data,key,device,preset,format){
    const asset=data.uploads[key]||window.PROMO_ASSETS?.[key];
    if(!asset)return null;
    const specific=device==="mobile"?(preset==="B"?"mobileSplit":"mobileCover"):(preset==="B"?"desktopSplit":"desktopCover");
    const variant=format==="ready"?asset.variants?.[device]:(asset.variants?.[device]||asset.variants?.[specific]);
    return variant?{...asset,...variant}:asset;
  }
  function validTarget(url){
    if(!url.trim()||/[\u0000-\u001f\\]/.test(url)||url.startsWith("//"))return false;
    if(url.startsWith("/"))return true;
    try{return ["https:","http:"].includes(new URL(url).protocol);}catch{return false;}
  }
  let dbPromise;
  function db(){
    if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
      const req=indexedDB.open("coral-promo-banner-studio",1);
      req.onupgradeneeded=()=>req.result.createObjectStore("workspace");
      req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error);
    });
    return dbPromise;
  }
  async function restore(){
    const store=(await db()).transaction("workspace").objectStore("workspace");
    return new Promise((resolve,reject)=>{
      const req=store.get("project");req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
  }
  async function save(data,ui,revision){
    const tx=(await db()).transaction("workspace","readwrite");const store=tx.objectStore("workspace");
    return new Promise((resolve,reject)=>{
      let conflict=false;
      const request=store.get("project");
      request.onsuccess=()=>{
        if((request.result?.revision||0)!==revision){conflict=true;tx.abort();return;}
        store.put({data,ui:{...ui,expanded:false,actualSize:false},revision:revision+1},"project");
      };
      tx.oncomplete=()=>resolve(revision+1);
      tx.onabort=tx.onerror=()=>reject(new Error(conflict?"В другой вкладке сохранена более новая версия. Откройте её перед дальнейшим сохранением.":"Браузер не смог сохранить данные. Проверьте доступное место."));
    });
  }
  window.PromoModel={VERSION,DEVICES,PRESETS,TYPES,LANGUAGES,figma,sources,makeRecord,initialData,initialUI,readSavedProject,layout,reasons,deckRecords,eligible,byOrder,baseEffect,draftKey,effectFor,assetFor,validTarget,restore,save};
})();
