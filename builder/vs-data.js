/* Coral Visual Studio · demo data for the local pilot (SKU 2200).
   Everything here is demonstration content. Product facts come from the PDP guide
   (spec dated 2026-11-26) and must be confirmed by the product data owner. */
(function(){
  "use strict";
  const DEMO_ORIGIN="Демо · эскиз Design-Lab-Gallery.html (подготовлено вне системы)";
  const file=(name,width,height)=>({src:"assets/"+name,width,height});

  const product={
    sku:"2200",
    dataVersion:"pd-2200-demo-1",
    dataSource:"Гайд PDP · spec.json от 2026-11-26 (демо, без подтверждения владельца)",
    name:{ru:"Корал-Майн Сильвер",de:"Coral-Mine Silver"},
    pack:{ru:"3 пакета × 10 саше",de:"3 Beutel × 10 Sachets"},
    /* Category path for the buyer preview. Not confirmed by the catalogue: check before release. */
    catalogPath:{ru:["Все продукты","Активные компоненты","Минералы"],de:["Alle Produkte","Aktive Komponenten","Mineralien"],confirmed:false},
    form:"sachet",
    size:"Zip-пакет ≈ 8 × 11 см · саше ≈ 2,5 × 9 см",
    usage:["1 саше, не вскрывая, в 1,5 л воды","Через 5 минут вода готова","Приготовленную воду выпить в течение дня","1 саше в день: упаковки хватит на 30 дней"],
    frameRule:"Саше — закрытый пакетик. В кадре из него ничего не высыпается: нет порошка, гранул, надрывов и открытых краёв.",
    country:"Япония",shelfLife:"5 лет",
    claims:{
      ru:{title:"Корал-Майн",bullets:["Природный коралл из Японии","Кальций, магний, натрий и калий для водно-солевого баланса","Серебро и витамин C в составе"]},
      de:{title:"Coral-Mine",bullets:["Natürliche Koralle aus Japan","Calcium, Magnesium, Natrium und Kalium für einen ausgeglichenen Wasser- und Elektrolythaushalt","Silber und Vitamin C in der Zusammensetzung"]}
    },
    composition:{
      unit:{ru:"Количество на 1 саше",de:"Menge pro Sachet"},
      head:{ru:"Название ингредиента",de:"Zutat"},
      rows:[{ru:"Измельчённый коралл, мг",de:"Gemahlene Koralle, mg",value:"994"},{ru:"L-аскорбиновая кислота, мг",de:"L-Ascorbinsäure, mg",value:"5"},{ru:"Серебро, мг",de:"Silber, mg",value:"1"}],
      notes:{ru:["Страна производства: Япония. Срок годности: 5 лет.","БАД. Не является лекарственным средством."],de:["Herstellungsland: Japan. Haltbarkeit: 5 Jahre.","Nahrungsergänzungsmittel. Kein Arzneimittel."]}
    }
  };

  /* Media library seed. Product areas are normalized x, y, width, height of the source file. */
  const assets=[
    {id:"a-pack",type:"source",kind:"Исходник упаковки",label:"Корал-Майн Сильвер · 3 пакета, фронт",sku:["2200"],origin:DEMO_ORIGIN,rights:"Демо, только локальная проверка",
      note:"Подлинный исходник не загружен. Загрузите фото с владельцем данных перед выпуском.",
      versions:[{id:"v1",...file("vs-pack-source.jpg",640,640),cutout:file("vs-pack-cut.png",521,212),productBox:{x:.0984,y:.3406,width:.8016,height:.3188},created:"2026-12-09",author:"Демо",note:"Фронтальное фото из эскиза. Вырезка по фону #F7F7F7"}]},
    {id:"a-interior",type:"scene",kind:"Сцена",label:"Интерьер · пакет и саше на дубовом столе",sku:["2200"],origin:DEMO_ORIGIN,rights:"Демо, только локальная проверка",
      versions:[{id:"v1",...file("vs-interior.jpg",850,824),productBox:{x:.31,y:.18,width:.36,height:.52},created:"2026-12-09",author:"Демо",note:"Импорт подготовленного кадра"}]},
    {id:"a-hand",type:"scene",kind:"Снимок действия",label:"Рука опускает саше в стакан · мрамор",sku:["2200"],origin:DEMO_ORIGIN,rights:"Демо, только локальная проверка",
      versions:[{id:"v1",...file("vs-hand.jpg",602,594),productBox:{x:.61,y:.34,width:.15,height:.27},created:"2026-12-09",author:"Демо",note:"Цельный снимок. Границы саше отмечены вручную"}]},
    {id:"a-bg-marble",type:"background",kind:"Фон",label:"Фон · мраморная столешница у окна",sku:[],origin:DEMO_ORIGIN,rights:"Демо, только локальная проверка",
      versions:[{id:"v1",...file("vs-bg-marble.jpg",850,478),created:"2026-12-09",author:"Демо",note:"Фон подготовлен заранее"}]},
    {id:"a-bg-oak",type:"background",kind:"Фон",label:"Фон · дубовый стол, солнечный свет",sku:[],origin:DEMO_ORIGIN,rights:"Демо, только локальная проверка",
      versions:[{id:"v1",...file("vs-bg-oak.jpg",850,478),created:"2026-12-09",author:"Демо",note:"Фон подготовлен заранее"}]},
    {id:"a-bg-stone",type:"background",kind:"Фон",label:"Фон · травертин и лён",sku:[],origin:DEMO_ORIGIN,rights:"Демо, только локальная проверка",
      versions:[{id:"v1",...file("vs-bg-stone.jpg",850,478),created:"2026-12-09",author:"Демо",note:"Фон подготовлен заранее"}]},
    {id:"a-howto",type:"scene",kind:"Сцена с текстом",label:"Как применять · коллаж с текстом в файле",sku:["2200"],origin:DEMO_ORIGIN,rights:"Демо, только локальная проверка",
      versions:[{id:"v1",...file("vs-howto.jpg",850,824),created:"2026-12-09",author:"Демо",note:"Импорт. Текст встроен в изображение"}]},
    {id:"a-ref-claims",type:"reference",kind:"Эталон",label:"Эталон кадра «Факты» из гайда",sku:["2200"],origin:"Гайд PDP · пример карточки 03-claims (демо-копия)",rights:"Только сравнение",
      versions:[{id:"v1",...file("vs-ref-claims.jpg",850,824),created:"2026-11-26",author:"Гайд PDP",note:"Эталон композиции, не данные"}]},
    {id:"a-ref-composition",type:"reference",kind:"Эталон",label:"Эталон оформления состава",sku:["2200"],origin:"Гайд PDP · пример карточки 05-composition (демо-копия)",rights:"Только сравнение",
      versions:[{id:"v1",...file("vs-ref-composition.jpg",850,824),created:"2026-11-26",author:"Гайд PDP",note:"Стиль таблицы, не данные"}]},
    {id:"a-banner-mine",type:"scene",kind:"Фото баннера",label:"Coral-Mine Silver · фото из библиотеки баннеров",sku:["2200"],origin:"Promo Banner Builder · assets/manifest.js (ключ mine)",rights:"Как в библиотеке баннеров",builderKey:"mine",
      versions:[{id:"v1",...file("mine.jpg",960,960),productBox:{x:.21,y:.39,width:.25,height:.36},created:"2026-11-25",author:"Библиотека Builder",note:"Встроенный образец"}]}
  ];
  /* A prepared second packaging version, to rehearse a packaging change without a real file. */
  const packV2={id:"v2",...file("vs-pack-source-v2.jpg",640,640),cutout:file("vs-pack-cut-v2.png",521,212),productBox:{x:.0984,y:.3406,width:.8016,height:.3188},author:"Демо",note:"Демо-версия новой упаковки: изменён цвет нижней полосы"};

  /* Neighbours for the catalog grid. Images reuse banner photos and are clearly marked as demo. */
  const neighbors=[
    {id:"demo-assimilator",name:"Ассимилятор",src:"assets/assimilator.png",w:1920,h:1080,box:{x:.60,y:.15,width:.23,height:.65}},
    {id:"demo-chlorella",name:"Хлорелла",src:"assets/chlorella.png",w:1920,h:1080,box:{x:.60,y:.19,width:.20,height:.66}},
    {id:"demo-omega",name:"Омега-3 · апельсин",src:"assets/omega.png",w:1920,h:1080,box:{x:.57,y:.18,width:.29,height:.65}},
    {id:"demo-para",name:"Parashield K+",src:"assets/para.png",w:1770,h:1080,box:{x:.44,y:.18,width:.28,height:.51}},
    {id:"demo-pure",name:"Pure-C 500 мг",src:"assets/pure.png",w:351,h:218,box:{x:.39,y:.18,width:.22,height:.68}},
    {id:"demo-skin",name:"Скин-комплекс",src:"assets/skin.png",w:1920,h:1080,box:{x:.56,y:.24,width:.29,height:.62}},
    {id:"demo-advanced",name:"Адвансед",src:"assets/advanced.png",w:1920,h:1080,box:{x:.49,y:.26,width:.27,height:.61}}
  ];

  /* Versioned placement rules. The numbers are the trial profile from the brief, not production rules. */
  const placements={
    "catalog-card":{id:"catalog-card",version:"0.1-демо",owner:"Каталог (уточнить)",fit:"Квадрат 1:1, товар по опорной линии",
      export:{size:1200,format:"WebP"},defaults:{background:"#EFEFEF",height:.70,baseline:.10,side:.10,shadow:.35},
      surfaces:{grid:{label:"Сетка каталога · Desktop",size:264,columns:4},mobile:{label:"Каталог · Mobile",size:164,columns:2},search:{label:"Поиск · миниатюры",size:72,columns:1},reco:{label:"Рекомендации",size:176,columns:5}},
      checked:"Требует сверки с действующими макетами"},
    "pdp-gallery":{id:"pdp-gallery",version:"0.1-демо",owner:"Галерея PDP (уточнить)",canvas:1200,
      text:{margin:.10,bullets:4,words:30,title:[64,80],body:[36,44]},
      export:{master:{size:2000,format:"PNG"},web:{size:1200,format:"WebP",quality:.85,limit:400*1024}},mobileCard:360,
      checked:"Пороги профиля PDP из разбора. Сверить с версией гайда"},
    "banner":{id:"banner",version:"E5 · v1.0",owner:"Промобаннеры",note:"Геометрия A/B/C из Promo Banner Builder"}
  };

  /* Series template «PDP · 5 кадров». Frame ids are permanent; order is stored separately. */
  const frames=[
    {id:"fr-pack",role:"pack",title:"Упаковка",goal:"Показать покупателю, что приедет",method:"template",text:"none",required:true,
      check:"Исходное фронтальное фото, нейтральный фон и тень. Сверить количество и этикетку."},
    {id:"fr-inside",role:"inside",title:"Что внутри",goal:"Передать объём и масштаб",method:"import",text:"none",required:true,
      check:"Проверить комплектацию и пропорции по референсу: 3 пакета × 10 саше."},
    {id:"fr-facts",role:"facts",title:"Факты",goal:"Дать несколько легко читаемых фактов",method:"layers",text:"layer",required:true,
      check:"Сцена с местом под утверждённый текст. Сравнить эталон и варианты, проверить на телефоне."},
    {id:"fr-howto",role:"howto",title:"Как применять",goal:"Показать правильное действие",method:"import",text:"embedded",required:true,
      check:"Сверить изображение с инструкцией артикула. Саше остаётся целым."},
    {id:"fr-comp",role:"composition",title:"Состав",goal:"Сохранить точные данные и единицы",method:"table",text:"data",required:true,
      check:"Таблица из структурированных данных продукта. Без источника — «Нужен источник»."}
  ];

  /* Scene variants of frame 3. Backgrounds keep product, text and substrate unchanged. */
  const factVariants=[
    {id:"var-action",label:"Цельный снимок действия",kind:"whole",asset:"a-hand",origin:"Цельный снимок · саше внутри референса руки"},
    {id:"var-marble",label:"Мрамор у окна",kind:"layers",asset:"a-bg-marble",origin:"Фон подготовлен заранее · слой упаковки из исходника"},
    {id:"var-oak",label:"Дубовый стол",kind:"layers",asset:"a-bg-oak",origin:"Фон подготовлен заранее · слой упаковки из исходника"},
    {id:"var-stone",label:"Травертин и лён",kind:"layers",asset:"a-bg-stone",origin:"Фон подготовлен заранее · слой упаковки из исходника"}
  ];

  const roles={designer:"Дизайнер",marketer:"Маркетолог",art:"Арт-директор",owner:"Владелец данных",cm:"Контент-менеджер"};
  const guides=[
    {id:"pdp-profile",title:"Профиль PDP · тестовый",version:"0.1-демо",rule:"Поля 10% · до 4 пунктов и 30 слов · заголовок 64–80 px · текст 36–44 px на холсте 1200 px",source:"Разбор галереи PDP. Применимость сверить по версии гайда"},
    {id:"catalog-template",title:"Шаблон предметной фотографии",version:"0.1-демо",rule:"1:1 · фон #EFEFEF · высота товара ≈70% · опорная линия · контактная тень · поля 10% · без надписей",source:"Пробные настройки. Сверить с макетами каталога"},
    {id:"export-profile",title:"Профиль выгрузки пилота",version:"0.1-демо",rule:"Мастер PNG 2000 × 2000 · веб WebP 1200 × 1200, качество 85, до 400 КБ",source:"Согласовать с командой каталога"},
    {id:"sachet-rule",title:"Правило кадра саше",version:"гайд 2026-11-26",rule:product.frameRule,source:"Гайд PDP"}
  ];

  window.VSData={product,assets,packV2,neighbors,placements,frames,factVariants,roles,guides,DEMO_ORIGIN};
})();
