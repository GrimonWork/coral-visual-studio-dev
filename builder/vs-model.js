/* Coral Visual Studio · project model.
   Lives inside the Builder project as data.vs. The banner schema (data.schema === 1) is unchanged,
   so the published Builder can still open a project saved here. Image files go to a separate
   IndexedDB database, which keeps the Builder database at version 1. */
(function(){
  "use strict";
  const D=window.VSData;
  const SCHEMA=1;
  const STATUS={pending:"Ждёт решения",approved:"Утверждено",changes:"На доработке",recheck:"Повторная проверка",none:"Не требуется",missing:"Нужен источник",untranslated:"Нет перевода"};

  function initialState(){
    return {
      schema:SCHEMA,
      sku:"2200",
      productState:{composition:"connected"},
      assetVersions:{},
      packshot:{source:{asset:"a-pack",version:"v1"},...D.placements["catalog-card"].defaults,box:null},
      catalog:{neighbors:{}},
      /* Site-only framing of a frame in the 3:2 windows (cover and carousel). The square frame, its
         approvals and the export kit do not depend on it. "auto" fits the product with a small margin below. */
      siteCrops:{"fr-pack":{mode:"auto"}},
      /* The same site framing for the cover of a ready-made series from Figma (VSData.readySeries),
         by frame id. Kept apart so the 2200 series and its drafts stay as they are. */
      readyCrops:{},
      series:{id:"s-2200-pdp",sku:"2200",template:"pdp-5",guideVersion:"гайд PDP 2026-11-26",order:D.frames.map(f=>f.id)},
      frames:{
        "fr-pack":{},
        "fr-inside":{source:{asset:"a-interior",version:"v1"},crop:{x:.5,y:.5,zoom:1}},
        "fr-facts":{variant:"var-marble",bgShift:.5,pack:{asset:"a-pack",version:"v1",x:.74,y:.80,height:.25},substrate:false,
          textBox:{x:.10,y:.10,width:.44},titleSize:72,bodySize:40,
          text:structuredClone(D.product.claims)},
        "fr-howto":{source:{asset:"a-howto",version:"v1"}},
        "fr-comp":{}
      },
      alt:{
        ru:{"fr-pack":"Корал-Майн Сильвер: три пакета по 10 саше на светлом фоне","fr-inside":"Пакет Корал-Майн Сильвер и саше на столе рядом со стаканом воды","fr-facts":"Саше Корал-Майн Сильвер и стакан воды. Три факта о продукте","fr-howto":"Как применять Корал-Майн Сильвер: саше в воду, через 5 минут вода готова","fr-comp":"Состав Корал-Майн Сильвер на 1 саше"},
        de:{"fr-pack":"Coral-Mine Silver: drei Beutel mit je 10 Sachets","fr-inside":"","fr-facts":"","fr-howto":"","fr-comp":""}
      },
      rules:{pdpTest:true},
      compImport:{enabled:false,source:"Тестовый импорт таблицы (демо)",rows:D.product.composition.rows.map(r=>({...splitUnit(r.ru),value:r.value}))},
      submissions:[],
      decisions:[],
      releases:[],
      log:[]
    };
  }

  /* «Измельчённый коралл, мг» → name and unit, so an import can be compared by value and unit. */
  function splitUnit(label){const m=String(label).match(/^(.*?),\s*([^,]+)$/);return m?{name:m[1],unit:m[2]}:{name:String(label),unit:""};}
  /* Who decides what in the pilot. Demo roles; final rights are set by the team. */
  const ROLE_FOR={visual:"designer",text:"marketer",data:"marketer",set:"cm"};

  /* Repeatable migration: running it again on a migrated project changes nothing. */
  function migrate(data){
    const fresh=initialState();
    if(!data.vs||typeof data.vs!=="object"){data.vs=fresh;return {created:true};}
    const vs=data.vs;
    for(const [key,value] of Object.entries(fresh)){if(vs[key]===undefined)vs[key]=structuredClone(value);}
    for(const [id,frame] of Object.entries(fresh.frames)){vs.frames[id]={...structuredClone(frame),...vs.frames[id]};}
    const known=new Set(fresh.series.order);
    vs.series.order=vs.series.order.filter(id=>known.has(id));
    for(const id of fresh.series.order)if(!vs.series.order.includes(id))vs.series.order.push(id);
    for(const locale of Object.keys(fresh.alt))vs.alt[locale]={...fresh.alt[locale],...vs.alt[locale]};
    vs.schema=SCHEMA;
    return {created:false};
  }

  /* ---------- media ---------- */
  function assetDef(id){return D.assets.find(a=>a.id===id);}
  function versions(vs,id){
    const def=assetDef(id);if(!def)return [];
    return [...def.versions,...(vs.assetVersions[id]||[])];
  }
  function version(vs,ref){return versions(vs,ref?.asset).find(v=>v.id===ref.version)||null;}
  function latest(vs,id){return versions(vs,id).at(-1)||null;}
  function addVersion(vs,id,entry){
    (vs.assetVersions[id]??=[]).push(entry);
    log(vs,`Новая версия ${entry.id} · ${assetDef(id)?.label||id}`);
    return entry;
  }

  /* ---------- hashing and versions of frames ---------- */
  function stable(value){
    if(Array.isArray(value))return "["+value.map(stable).join(",")+"]";
    if(value&&typeof value==="object")return "{"+Object.keys(value).sort().map(k=>JSON.stringify(k)+":"+stable(value[k])).join(",")+"}";
    return JSON.stringify(value??null);
  }
  function hash(value){
    let h=0x811c9dc5;const s=stable(value);
    for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193);}
    return (h>>>0).toString(16).padStart(8,"0");
  }
  function frameDef(id){return D.frames.find(f=>f.id===id);}
  function packshotParams(vs){const p=vs.packshot;return {source:p.source,background:p.background,height:p.height,baseline:p.baseline,side:p.side,shadow:p.shadow,box:p.box};}
  function visualParts(vs,id){
    const f=vs.frames[id];
    switch(frameDef(id).method){
      case "template":return {packshot:packshotParams(vs)};
      case "import":return {source:f.source,crop:f.crop||null};
      case "layers":{
        const variant=D.factVariants.find(v=>v.id===f.variant);
        const parts={background:{variant:f.variant,asset:variant?.asset,shift:f.bgShift},substrate:f.substrate};
        if(variant?.kind==="layers")parts.pack=f.pack;
        return parts;
      }
      case "table":return {data:D.product.dataVersion,state:vs.productState.composition,style:"table-v1"};
    }
    return {};
  }
  function visualHash(vs,id){return hash(visualParts(vs,id));}
  function textPolicy(vs,id){return frameDef(id).text;}
  function textHash(vs,id,locale){
    const f=vs.frames[id],kind=frameDef(id).text;
    if(kind==="layer")return hash({text:f.text[locale]||null,box:f.textBox,title:f.titleSize,body:f.bodySize});
    if(kind==="embedded")return hash({file:f.source,locale});
    if(kind==="data")return hash({data:D.product.dataVersion,state:vs.productState.composition,locale,import:vs.compImport?.enabled?vs.compImport.rows:null});
    return "";
  }
  function layerHashes(vs,id){return Object.fromEntries(Object.entries(visualParts(vs,id)).map(([k,v])=>[k,hash(v)]));}

  /* ---------- decisions ---------- */
  function decisionState(vs,object,kind,currentHash,locale=""){
    const list=vs.decisions.filter(d=>d.object===object&&d.kind===kind&&(d.locale||"")===locale);
    const last=list.at(-1);
    if(!last)return {status:"pending"};
    if(last.hash===currentHash)return {status:last.status,decision:last};
    return {status:"recheck",decision:last,previous:list.filter(d=>d.status==="approved").at(-1)};
  }
  function frameState(vs,id,locale){
    const def=frameDef(id),object="frame:"+id;
    const visual=decisionState(vs,object,"visual",visualHash(vs,id));
    let text={status:"none"};
    if(def.text==="layer"){
      text=vs.frames[id].text[locale]?.title?decisionState(vs,object,"text",textHash(vs,id,locale),locale):{status:"untranslated"};
    }else if(def.text==="embedded"){
      text=decisionState(vs,object,"text",textHash(vs,id,locale),locale);
    }else if(def.text==="data"){
      text=vs.productState.composition==="connected"?decisionState(vs,object,"data",textHash(vs,id,locale),locale):{status:"missing"};
    }
    return {visual,text};
  }
  function decide(vs,{object,kind,hash:h,locale="",status,role,comment="",snapshot,submission,checks}){
    const entry={id:"d-"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),object,kind,locale,hash:h,status,role,
      author:(D.roles[role]||role)+" (демо)",date:new Date().toISOString(),comment,rules:D.placements["pdp-gallery"].version};
    if(snapshot)entry.snapshot=snapshot;
    if(submission)entry.submission=submission;
    if(checks)entry.checks=checks;
    vs.decisions.push(entry);
    log(vs,`${entry.author}: ${STATUS[status]||status} · ${object} · ${kind}${locale?" · "+locale.toUpperCase():""}${comment?" — "+comment:""}`);
    return entry;
  }
  /* Composition: the article data is the source; a test import is compared row by row. */
  function compRows(){return D.product.composition.rows.map(r=>({...splitUnit(r.ru),value:r.value}));}
  function compDiff(vs){
    const imp=vs.compImport;if(!imp?.enabled)return [];
    const src=compRows(),out=[];
    src.forEach((row,i)=>{
      const got=imp.rows[i];
      if(!got){out.push({row:row.name,text:`Строка «${row.name}» отсутствует в импорте`});return;}
      const value=String(got.value??"").trim(),unit=String(got.unit??"").trim();
      if(!value)out.push({row:row.name,text:`Строка «${row.name}»: пустое значение в импорте`});
      else if(value.replace(",",".")!==String(row.value).replace(",","."))out.push({row:row.name,text:`Строка «${row.name}»: импорт ${value} ${unit}, данные артикула ${row.value} ${row.unit}`});
      else if(unit!==row.unit)out.push({row:row.name,text:`Строка «${row.name}»: единица «${unit||"—"}», в данных артикула «${row.unit}»`});
    });
    if(imp.rows.length>src.length)out.push({row:null,text:`В импорте лишних строк: ${imp.rows.length-src.length}`});
    return out;
  }
  /* A hand-over from Design Lab: the exact version of the series that Content Manager reviews. */
  function draftSnapshot(vs){return structuredClone({frames:vs.frames,order:vs.series.order,packshot:vs.packshot,assetVersions:vs.assetVersions});}
  function snapshotView(vs,snap){return {...vs,frames:snap.frames,series:{...vs.series,order:snap.order},packshot:snap.packshot,assetVersions:snap.assetVersions||vs.assetVersions};}
  function versionMap(vs,locale){return Object.fromEntries(vs.series.order.map(id=>[id,{visual:visualHash(vs,id),text:textHash(vs,id,locale)||null}]));}
  function submit(vs,{locale,note=""}){
    const prev=vs.submissions.at(-1),versions=versionMap(vs,locale);
    const changed=prev?Object.keys(versions).filter(id=>JSON.stringify(prev.versions[id])!==JSON.stringify(versions[id])):Object.keys(versions);
    const entry={id:"sub-"+Date.now().toString(36),n:vs.submissions.length+1,date:new Date().toISOString(),author:D.roles.designer+" (демо)",locale,note,
      versions,changed,seriesHash:seriesHash(vs),snapshot:draftSnapshot(vs)};
    vs.submissions.push(entry);
    log(vs,`Дизайнер (демо) передал серию в Content Manager · версия №${entry.n} · ${locale.toUpperCase()}${changed.length?" · изменено: "+changed.map(id=>frameDef(id).title).join(", "):""}`);
    return entry;
  }
  /* Frames whose current draft differs from a submission. */
  function driftFrom(vs,sub,locale){const now=versionMap(vs,locale);return Object.keys(now).filter(id=>JSON.stringify(now[id])!==JSON.stringify(sub.versions[id]));}

  function seriesHash(vs){return hash({order:vs.series.order,frames:D.frames.filter(f=>f.required).map(f=>f.id)});}
  function catalogHash(vs){return hash(packshotParams(vs));}
  function acceptedPackshot(vs){
    const approved=vs.decisions.filter(d=>d.object==="catalog:2200"&&d.kind==="visual"&&d.status==="approved").at(-1);
    return approved?.snapshot||null;
  }

  /* ---------- usages: which materials depend on which file version ---------- */
  function usages(vs,data){
    const list=[];
    const add=(asset,ver,where,extra={})=>list.push({asset,version:ver,where,...extra});
    const pack=vs.packshot.source;
    add(pack.asset,pack.version,{kind:"catalog",id:"2200",label:"Превью каталога · 2200"});
    add(pack.asset,pack.version,{kind:"frame",id:"fr-pack",label:"Галерея · кадр «Упаковка»"});
    const facts=vs.frames["fr-facts"],variant=D.factVariants.find(v=>v.id===facts.variant);
    if(variant)add(variant.asset,"v1",{kind:"frame",id:"fr-facts",label:"Галерея · кадр «Факты» · "+variant.label});
    if(variant?.kind==="layers")add(facts.pack.asset,facts.pack.version,{kind:"frame",id:"fr-facts",label:"Галерея · кадр «Факты» · слой упаковки"},{layer:"pack"});
    add("a-ref-claims","v1",{kind:"reference",id:"fr-facts",label:"Эталон кадра «Факты»"});
    add("a-ref-composition","v1",{kind:"reference",id:"fr-comp",label:"Эталон кадра «Состав»"});
    for(const id of ["fr-inside","fr-howto"]){const s=vs.frames[id].source;add(s.asset,s.version,{kind:"frame",id,label:"Галерея · кадр «"+frameDef(id).title+"»"});}
    for(const record of data.records){
      const keys=new Set([record.common.photo,...Object.values(record.overrides).map(o=>o.photo)].filter(Boolean));
      for(const key of keys){
        const upload=data.uploads[key];
        if(upload?.vs){
          const frame=upload.vs.frame;
          const deps=frame==="fr-pack"?[pack]:frame==="fr-facts"&&variant?.kind==="layers"?[facts.pack]:[];
          const sourceRef=frame==="fr-inside"?vs.frames[frame].source:null;
          for(const dep of [...deps,sourceRef].filter(Boolean))add(dep.asset,dep.version,{kind:"banner",id:record.id,label:"Баннер · "+record.name+" (сцена кадра «"+frameDef(frame).title+"»)"},{scene:upload.vs});
        }
        const builder=D.assets.find(a=>a.builderKey===key);
        if(builder)add(builder.id,"v1",{kind:"banner",id:record.id,label:"Баннер · "+record.name});
      }
    }
    return list;
  }

  function log(vs,text){vs.log.push({date:new Date().toISOString(),text});if(vs.log.length>200)vs.log.splice(0,vs.log.length-200);}

  /* ---------- Blob storage: a separate database, so the Builder DB stays at version 1 ---------- */
  let mediaDb;
  function media(){
    if(!mediaDb)mediaDb=new Promise((resolve,reject)=>{
      const req=indexedDB.open("coral-visual-studio-media",1);
      req.onupgradeneeded=()=>req.result.createObjectStore("blobs");
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
    return mediaDb;
  }
  async function putBlob(id,blob){
    const db=await media();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction("blobs","readwrite");tx.objectStore("blobs").put(blob,id);
      tx.oncomplete=()=>resolve(id);
      tx.onabort=tx.onerror=()=>reject(new Error(tx.error?.name==="QuotaExceededError"?"Не хватает места в браузере для файла. Освободите место и повторите.":"Браузер не смог сохранить файл. Повторите попытку."));
    });
  }
  async function getBlob(id){
    const db=await media();
    return new Promise((resolve,reject)=>{const req=db.transaction("blobs").objectStore("blobs").get(id);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});
  }
  const urls=new Map();
  async function urlFor(blobId){
    if(urls.has(blobId))return urls.get(blobId);
    const blob=await getBlob(blobId);if(!blob)return null;
    const url=URL.createObjectURL(blob);urls.set(blobId,url);return url;
  }
  /* Resolve blob references to object URLs. Missing files are reported, the project still opens. */
  async function hydrate(data){
    const missing=[];
    const fix=async(entry,label)=>{
      if(!entry?.blobId)return;
      try{const url=await urlFor(entry.blobId);if(url)entry.src=url;else{entry.src="";missing.push(label);}}
      catch{entry.src="";missing.push(label);}
    };
    for(const list of Object.values(data.vs?.assetVersions||{}))for(const v of list){await fix(v,v.name||v.id);await fix(v.cutout,(v.name||v.id)+" · вырезка");}
    for(const [key,upload] of Object.entries(data.uploads||{})){
      await fix(upload,upload.label||key);
      for(const variant of Object.values(upload.variants||{}))await fix(variant,(upload.label||key)+" · вариант");
    }
    return missing;
  }

  window.VSModel={SCHEMA,STATUS,initialState,migrate,assetDef,versions,version,latest,addVersion,hash,frameDef,visualParts,visualHash,textHash,textPolicy,layerHashes,
    decisionState,frameState,decide,seriesHash,catalogHash,acceptedPackshot,usages,log,putBlob,getBlob,urlFor,hydrate,
    ROLE_FOR,splitUnit,compRows,compDiff,submit,driftFrom,snapshotView,versionMap};
})();
