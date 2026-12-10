/* Acceptance checks for the Coral Visual Studio pilot (section 11 of the brief).
   Usage: node tests/visual-studio.cjs [output-dir] [port]
   Runs two local servers on the same port one after another: first the published Builder
   (git archive of BASE_SHA) to save an "old" project, then this branch to open it.
   Each run uses a fresh isolated browser context, never the data of the live site. */
"use strict";
const {chromium}=require("playwright");
const {spawn,execFileSync}=require("node:child_process");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os");

const ROOT=path.resolve(__dirname,".."),OUT=path.resolve(process.argv[2]||path.join(ROOT,"test-results/visual-studio"));
const PORT=Number(process.argv[3]||4191),URL_=`http://127.0.0.1:${PORT}/`,BASE_SHA=process.env.BASE_SHA||"077f2b9";
fs.mkdirSync(OUT,{recursive:true});
const results=[];let page,ctx,browser,server;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function ok(cond,message){if(!cond)throw new Error(message);}
async function step(name,fn){
  const t=Date.now();
  try{const detail=await fn();results.push({name,ok:true,ms:Date.now()-t,detail:detail||""});console.log("✓",name,detail?"· "+detail:"");}
  catch(e){results.push({name,ok:false,ms:Date.now()-t,error:e.message});console.log("✗",name,"·",e.message);await shot("fail-"+results.length);}
  /* A failed step must not leave a dialog open over the next one. */
  try{await page.evaluate(()=>{const d=document.getElementById("dialog");if(d?.open)d.close();});}catch{}
}
async function shot(name,target=page){try{await target.screenshot({path:path.join(OUT,name+".png"),fullPage:false});}catch{}}
function serve(dir){
  return new Promise((resolve,reject)=>{
    const fonts=path.join(ROOT,"builder","fonts");
    const proc=spawn(process.execPath,[path.join(dir,"serve.cjs"),String(PORT)],{env:{...process.env,PROMO_FONT_DIR:fonts},stdio:["ignore","pipe","pipe"]});
    proc.stdout.on("data",d=>{if(String(d).includes("http://"))resolve(proc);});
    proc.stderr.on("data",d=>reject(new Error(String(d))));
  });
}
async function stop(){if(server){server.kill();await wait(300);server=null;}}
const state=()=>page.evaluate(()=>{const s=VS.state();return JSON.parse(JSON.stringify({data:s.data,ui:s.ui}));});
const click=async(sel,delay=500)=>{await page.locator(sel).first().click();await wait(delay);};
const toastText=()=>page.locator("#status").textContent();
async function open(studio=true){
  page=await ctx.newPage();
  page.on("pageerror",e=>results.push({name:"page error",ok:false,error:e.message}));
  await page.goto(URL_);await page.waitForFunction(studio=>(!studio||window.VS)&&document.querySelector("#appbar .topbar"),studio);await wait(900);
  return page;
}
async function save(){await click('[data-action="save"]',900);}
async function object(o){await click(`[data-action="object"][data-value="${o}"]`,1200);}
async function mode(m){await click(`#appbar [data-action="mode"][data-value="${m}"]`,700);}
async function frame(id,tab){await click(`[data-action="vs-frame"][data-value="${id}"]`,900);if(tab)await click(`[data-action="vs-tab"][data-value="${tab}"]`,900);}
async function role(r){const sel=page.locator('#vs-root [data-bind="vs.role"]');if(await sel.count()&&await sel.inputValue()!==r){await sel.selectOption(r);await wait(600);}}
async function labStep(stp,delay=1500){await click(`.vs-steps [data-action="vs-step"][data-value="${stp}"]`,delay);}
async function acceptAll(){for(let i=0;i<8;i++){const b=page.locator('#vs-inspector [data-action="vs-approve"]:not([disabled])');if(!await b.count())break;await b.first().click();await wait(900);}}
async function applyVariant(id){await labStep("variants",2000);await click(`[data-action="vs-pick"][data-value="${id}"]`,1500);await click('.vs-controls [data-action="vs-variant"]',1500);}
async function pv(key,value,delay=900){await click(`[data-pv="${key}"][data-v="${value}"]`,delay);}
const pvState=()=>page.evaluate(()=>VS.state().ui.vs.pv);
async function approve(kind,comment=""){
  const sel=`[data-action="vs-approve"][data-value*="|${kind}|"]`;
  if(await page.locator(sel).isDisabled())return;
  if(comment)await page.locator(`#vs-comment-${kind}`).fill(comment);
  await click(sel,800);
}

(async()=>{
  browser=await chromium.launch();
  ctx=await browser.newContext({viewport:{width:1500,height:1000},acceptDownloads:true});

  /* 0. The published version saves an old project in this isolated profile. */
  const base=fs.mkdtempSync(path.join(os.tmpdir(),"vs-base-"));
  let baseOk=true;
  try{execFileSync("bash",["-c",`git -C "${ROOT}" archive ${BASE_SHA} builder | tar -x -C "${base}"`]);}catch(e){baseOk=false;console.log("! base archive failed:",e.message);}
  const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAGQAAABkCAIAAAD/gAIDAAAAXklEQVR4nO3QMQEAAAjDMMC/ZxDBjYQ7tJ0F2pnn9QIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPwGTbQBg4mKDB0AAAAASUVORK5CYII=","base64");
  const uploadFile=path.join(OUT,"old-upload.png");fs.writeFileSync(uploadFile,png);
  if(baseOk)await step("Опубликованная версия сохраняет тестовый проект",async()=>{
    server=await serve(path.join(base,"builder"));await open(false);
    await click('[data-action="slide"][data-value="december-artichoke"]');
    await click('[data-action="tab"][data-value="copy"]');
    await page.locator('[data-bind="copy.title"]').fill("Корал Артишок · старый проект");await wait(200);
    await click('[data-action="tab"][data-value="layout"]');
    await click('[data-action="device"][data-value="mobile"]');
    await page.locator('[data-bind="ui.scope"]').selectOption("device");await wait(300);
    await click('[data-action="preset"][data-value="C"]');
    await click('[data-action="gallery"]');await page.locator("#upload").setInputFiles(uploadFile);await wait(800);
    await click('#appbar [data-action="mode"][data-value="lab"]');
    await page.locator('input[type="range"][data-bind="effect.opacity"]').first().fill("40");await wait(300);
    await click('#appbar [data-action="mode"][data-value="cm"]');
    await save();
    const t=await toastText();ok(/сохранены/.test(t),"нет подтверждения сохранения: "+t);
    await page.close();await stop();
    return "заголовок, замена Mobile (C), загруженное фото и черновик Design Lab";
  });

  /* 1. This branch opens the old project and saves it again. */
  server=await serve(path.join(ROOT,"builder"));
  await step("Старый проект открывается и сохраняется повторно",async()=>{
    await open();
    let s=await state();
    const r=s.data.records.find(x=>x.id==="december-artichoke");
    if(baseOk){
      ok(r.copy.ru.title==="Корал Артишок · старый проект","заголовок потерян");
      ok(r.overrides.mobile.preset==="C","замена Mobile потеряна");
      ok(Object.keys(s.data.uploads).some(k=>k.startsWith("local-")),"загруженное фото потеряно");
      ok(Object.keys(s.data.drafts).length>0,"черновик Design Lab потерян");
    }
    ok(s.data.vs&&s.data.vs.schema===1,"нет data.vs после миграции");
    const again=await page.evaluate(()=>{const d=structuredClone(VS.state().data),before=JSON.stringify(d.vs);VSModel.migrate(d);VSModel.migrate(d);return before===JSON.stringify(d.vs);});
    ok(again,"повторная миграция меняет данные");
    await save();await page.reload();await wait(1200);
    s=await state();
    const r2=s.data.records.find(x=>x.id==="december-artichoke");
    ok(r2.copy.ru.title===r.copy.ru.title&&r2.overrides.mobile.preset===r.overrides.mobile.preset,"после повторного сохранения данные изменились");
    ok(s.data.schema===1,"схема баннеров изменилась");
    await shot("01-old-project");
    return baseOk?"кампания, фото, тексты, черновики, адаптивы и замены на месте; миграция повторяема":"(база недоступна) миграция повторяема";
  });

  await step("Переход баннеры ↔ галерея сохраняет контекст",async()=>{
    await click('[data-action="slide"][data-value="december-peptides"]');
    await page.locator('#preview-head [data-bind="ui.locale"]').selectOption("de");await wait(400);
    await click('[data-action="device"][data-value="tablet"]');
    await object("gallery");await frame("fr-facts");
    await object("banners");
    let s=await state();
    ok(s.ui.id==="december-peptides"&&s.ui.locale==="de"&&s.ui.device==="tablet"&&s.ui.mode==="cm","контекст баннеров потерян");
    await object("gallery");s=await state();
    ok(s.ui.vs.frame==="fr-facts"&&s.ui.vs.screen==="frame","выбранный кадр серии потерян");
    await page.locator('#vs-root [data-bind="ui.locale"]').selectOption("ru");await wait(600);
    await object("banners");await click('[data-action="device"][data-value="desktop"]');
    return "слайд, режим, локаль DE, Tablet и кадр 3 сохранены";
  });

  await step("Превью каталога: масштаб, опорная линия, соседи не меняются",async()=>{
    await object("catalog");
    const before=await page.locator(".vs-pcard img").evaluateAll(list=>list.map(i=>i.src));
    await page.locator('[data-bind="vs.pack.height"]').fill("80");await page.locator('[data-bind="vs.pack.height"]').dispatchEvent("change");await wait(1200);
    await page.locator('[data-bind="vs.pack.baseline"]').fill("14");await page.locator('[data-bind="vs.pack.baseline"]').dispatchEvent("change");await wait(1200);
    const after=await page.locator(".vs-pcard img").evaluateAll(list=>list.map(i=>i.src));
    const changed=after.map((src,i)=>src!==before[i]);
    const cards=await page.locator(".vs-pcard").evaluateAll(list=>list.map(c=>c.dataset.value));
    const idx=cards.indexOf("2200");
    ok(changed[idx],"карточка 2200 не изменилась");
    ok(changed.filter(Boolean).length===1,"изменились соседние карточки");
    await mode("lab");await approve("visual","Масштаб по сетке подходит");await mode("cm");
    await shot("02-catalog-grid");
    for(const s of ["mobile","search","reco"]){await click(`[data-action="vs-surface"][data-value="${s}"]`,900);await shot("02-catalog-"+s);}
    await click('[data-action="vs-surface"][data-value="grid"]',900);
    return "изменилась только карточка 2200 из 8; принята версия для каталога; 4 поверхности";
  });

  await step("Фон кадра 3 меняет только фон",async()=>{
    await object("gallery");await mode("lab");await frame("fr-facts","checks");await approve("visual","Сцена подходит");
    await mode("cm");await role("marketer");await frame("fr-facts","checks");await approve("text","Текст сверен с гайдом");
    const h=()=>page.evaluate(()=>{const v=VS.state().data.vs;return {layers:VSModel.layerHashes(v,"fr-facts"),text:VSModel.textHash(v,"fr-facts","ru"),others:["fr-pack","fr-inside","fr-howto","fr-comp"].map(id=>VSModel.visualHash(v,id))};});
    const a=await h();
    await mode("lab");await applyVariant("var-oak");
    const b=await h();
    ok(a.layers.background!==b.layers.background,"фон не изменился");
    ok(a.layers.pack===b.layers.pack&&a.layers.substrate===b.layers.substrate,"изменились упаковка или подложка");
    ok(a.text===b.text,"изменился текст");
    ok(JSON.stringify(a.others)===JSON.stringify(b.others),"изменились другие кадры");
    await mode("cm");await frame("fr-facts","checks");
    const s=await page.evaluate(()=>VSModel.frameState(VS.state().data.vs,"fr-facts","ru"));
    ok(s.visual.status==="recheck"&&s.text.status==="approved","статусы после смены фона: "+s.visual.status+"/"+s.text.status);
    await shot("03-facts-oak-recheck");
    return "визуал → повторная проверка, согласование текста сохранено";
  });

  await step("Поле 8% при правиле 10% → «Сдвиньте текст вправо на 24 px»",async()=>{
    await mode("lab");await frame("fr-facts","layers");
    if(await page.locator('[data-action="vs-unlock"][data-value="fr-facts:ru"]').count())await click('[data-action="vs-unlock"][data-value="fr-facts:ru"]',800);
    await page.locator('[data-bind="vs.facts.x"]').fill("8");await page.locator('[data-bind="vs.facts.x"]').press("Tab");await wait(1200);
    await click('[data-action="vs-tab"][data-value="checks"]',1000);
    const text=await page.locator(".vs-checks").innerText();
    ok(/Сдвиньте текст вправо на 24 px/.test(text),"нет ошибки поля: "+text.slice(0,200));
    ok(await page.locator(".vs-fix").count()===1,"нет подсветки границы на холсте");
    ok(/не хватает 2 п\.п\./.test(text),"нет разницы в процентных пунктах");
    ok(await page.locator(".vs-gap").count()===1,"на холсте не показана недостающая полоса");
    ok(/Профиль проверки/.test(text),"не показана версия профиля проверки");
    await shot("04-frame-margin-error");
    await click('[data-action="vs-tab"][data-value="layers"]',800);
    await page.locator('[data-bind="vs.facts.x"]').fill("10");await page.locator('[data-bind="vs.facts.x"]').press("Tab");await wait(1200);
    await click('[data-action="vs-tab"][data-value="checks"]',1000);
    const fixed=await page.locator(".vs-checks").innerText();
    ok(!/Сдвиньте текст вправо/.test(fixed),"ошибка не исчезла");
    return "ошибка и граница показаны, после исправления исчезают";
  });

  await step("Изменение текста после согласования → повторная проверка",async()=>{
    await mode("lab");await frame("fr-facts","checks");await approve("visual","Дуб подходит");
    await mode("cm");await role("marketer");await frame("fr-facts","checks");
    let s=await page.evaluate(()=>VSModel.frameState(VS.state().data.vs,"fr-facts","ru"));
    ok(s.text.status==="recheck"||s.text.status==="approved","неожиданный статус текста "+s.text.status);
    await approve("text","Поля исправлены");
    await click('[data-action="vs-tab"][data-value="layers"]',900);
    if(await page.locator('[data-action="vs-lock"][data-value="fr-facts:ru"]').count())await click('[data-action="vs-lock"][data-value="fr-facts:ru"]',800);
    ok(await page.locator(".vs-locked").count()===1,"утверждённый текст не защищён");
    await click('[data-action="vs-unlock"][data-value="fr-facts:ru"]',800);
    const b=page.locator('[data-bind="vs.facts.bullet.2"]');await b.fill("Серебро и витамин C");await wait(900);
    s=await page.evaluate(()=>VSModel.frameState(VS.state().data.vs,"fr-facts","ru"));
    ok(s.text.status==="recheck","текст не отправлен на повторную проверку");
    ok(s.visual.status==="approved","визуал сбросился при правке текста");
    await click('[data-action="vs-screen"][data-value="series"]',1200);
    const reasons=await page.locator(".vs-reasons").innerText();
    ok(/3\. Факты: текст RU — Повторная проверка/.test(reasons),"экспорт не ждёт решения по тексту");
    await frame("fr-facts","checks");await approve("text","Формулировка сверена");
    return "текст RU → повторная проверка, визуал сохранён, экспорт ждёт решения";
  });

  await step("Сцена для баннера идёт без текста галереи",async()=>{
    await object("banners");await mode("cm");
    await click('[data-action="slide"][data-value="december-artichoke"]');await click('[data-action="tab"][data-value="layout"]');
    if(await page.locator('[data-bind="ui.scope"]').inputValue()!=="common"){await page.locator('[data-bind="ui.scope"]').selectOption("common");await wait(300);}
    const before=(await state()).data.records.find(r=>r.id==="december-artichoke").copy.ru;
    await click('[data-action="vs-scene-pick"]',1500);
    await shot("05-scene-picker");
    ok(await page.locator('[data-action="vs-use-scene"][data-value="fr-howto"]').count()===0,"кадр инструкции доступен для промобаннера");
    await click('[data-action="vs-scene-try"][data-value="fr-facts"]',2500);
    const dlg=await page.locator("#dialog").innerText();
    ok(/Источник — Корал-Майн Сильвер · артикул 2200/.test(dlg.replace(/\s+/g," ")),"не назван товар-источник");
    ok(/подтвердите совместное промо/.test(dlg),"нет предупреждения о несовпадении товара");
    ok(await page.locator('[data-action="vs-use-scene"]').isDisabled(),"сцена применяется к чужому товару без подтверждения");
    await shot("05-scene-tryon-mismatch");
    await page.locator('[data-bind="vs.pickPresets"]').selectOption("recommended");await wait(1500);
    await page.locator('[data-bind="vs.pickJoint"]').check();await wait(1500);
    ok(!(await page.locator('[data-action="vs-use-scene"]').isDisabled()),"подтверждение совместного промо не разблокировало перенос");
    await click('[data-action="vs-use-scene"]',300);
    await page.waitForFunction(()=>{const s=VS.state(),r=s.data.records.find(x=>x.id==="december-artichoke");return String(r.common.photo).startsWith("vs-scene-");},null,{timeout:20000});await wait(1500);
    const s=await state(),r=s.data.records.find(x=>x.id==="december-artichoke"),u=s.data.uploads[r.common.photo];
    ok(u&&u.vs&&u.vs.noText&&u.vs.frame==="fr-facts","нет связи с кадром галереи: "+r.common.photo+" · "+JSON.stringify(u&&u.vs));
    ok(u.vs.sku==="2200"&&u.vs.joint&&u.vs.joint.slide===r.name,"не сохранены артикул источника и подтверждение совместного промо");
    ok(JSON.stringify(r.copy.ru)===JSON.stringify({...before,alt:r.copy.ru.alt}),"поля оффера изменились");
    ok(r.overrides.desktop.preset==="B"&&["A","C"].includes(r.overrides.mobile.preset),"не собраны B Desktop и A/C Mobile");
    await click('[data-action="device"][data-value="desktop"]',1800);await shot("06-banner-desktop-B");
    const nd=await page.locator(".review-metrics").first().innerText();
    await click('[data-action="device"][data-value="tablet"]',1800);await shot("06-banner-tablet");
    const nt=await page.locator(".review-metrics").first().innerText();
    await page.locator('[data-bind="ui.width"]').fill("1100");await page.locator('[data-bind="ui.width"]').press("Enter");await wait(1500);
    const nw=await page.locator(".review-metrics").first().innerText();await shot("06-banner-1100");
    await click('[data-action="device"][data-value="mobile"]',1800);await shot("06-banner-mobile-A");
    const nm=await page.locator(".review-metrics").first().innerText();
    ok(/без текста PDP/.test(nd+nm),"нет пометки о сцене без текста");
    ok(await page.locator("#stage .offer-cta").count()===1,"CTA баннера пропал");
    return [nd,nt,nw,nm].map(t=>t.split("\n").filter(l=>/упаковка|Оффер|расширение/i.test(l)).join(" / ")).join(" | ");
  });

  await step("Кадр Mobile: Design Lab → черновик → Content Manager → «Применить к слайду» → перезагрузка",async()=>{
    const style=v=>page.locator(`#stage [data-view="${v}"] .creative-img`).getAttribute("style");
    const rec=()=>page.evaluate(()=>{const s=VS.state();return JSON.parse(JSON.stringify(s.data.records.find(x=>x.id==="december-artichoke")));});
    await click('[data-action="device"][data-value="desktop"]',1500);const desktop0=await style("cm");
    await click('[data-action="device"][data-value="mobile"]',1500);const s0=await style("cm");
    /* «Исправить кадр» in Content Manager opens the Design Lab editor on the same slide and device. */
    await click('[data-action="crop-fix"]',1500);
    let st=await state();ok(st.ui.mode==="lab"&&st.ui.device==="mobile"&&st.ui.id==="december-artichoke","редактор открыт не на том слайде или адаптиве");
    ok(await page.locator(".crop-bar").count()===1,"нет панели кадра в Design Lab");
    ok(/только Mobile/.test(await page.locator(".crop-bar").innerText()),"не видно, что сохраняется только Mobile");
    const d0=await style("draft");
    await page.locator("[data-crop-zoom]").fill("150");await page.locator("[data-crop-zoom]").dispatchEvent("input");await wait(400);
    await page.locator("body").press("ArrowRight");await page.locator("body").press("ArrowDown");await wait(500);
    ok((await style("draft"))!==d0,"кадр не изменился при сдвиге");
    await page.keyboard.press("Escape");await wait(800);
    ok(await page.locator(".crop-bar").count()===0&&!/scale\(/.test(await style("draft"))&&!(await state()).data.frameLab?.drafts?.["december-artichoke"],"отмена не вернула исходный вид или оставила черновик");
    await click('[data-action="crop-start"]',900);
    await page.locator("[data-crop-zoom]").fill("150");await page.locator("[data-crop-zoom]").dispatchEvent("input");await wait(300);
    const box=await page.locator('#stage [data-view="draft"] .crop-frame').boundingBox(),beforeDrag=await style("draft");
    /* Grab the photo where the offer text lies over it (A/C): the text must let the pointer through. */
    await page.mouse.move(box.x+box.width/2,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width/2-40,box.y+box.height*.5-30,{steps:6});await page.mouse.up();await wait(600);
    ok((await style("draft"))!==beforeDrag,"перетаскивание мышью не сдвинуло фото");
    await click('[data-action="compare"][data-value="both"]',1200);
    ok(await page.locator('#stage [data-view="ref"]').count()===1&&await page.locator(".crop-bar").count()===1,"эталон недоступен во время кадрирования");
    await shot("07-crop-mobile-lab");
    await click('[data-action="crop-save-device"]',1500);
    let r=await rec();ok(!r.overrides.mobile.crop,"слайд изменился до передачи");
    ok(/Черновик сохранён/.test(await page.locator(".frame-status").innerText()),"нет статуса черновика");
    await click('[data-action="frame-send"]',2000);
    st=await state();ok(st.ui.mode==="cm"&&st.ui.device==="mobile","Content Manager не открыт на Mobile");
    const strip=await page.locator(".frame-strip").innerText();
    ok(/вариант №\d/.test(strip)&&/Desktop\s*без изменений/.test(strip),"в CM не видно переданного варианта: "+strip);
    ok(await page.locator('#stage [data-view="sent"]').count()===1&&await page.locator('#stage [data-view="cm"]').count()===1,"вариант не показан рядом с текущим");
    ok((await style("cm"))===s0,"текущий слайд изменился до «Применить к слайду»");
    await shot("07-crop-mobile-cm-variant");
    await click('[data-action="frame-apply"]',1500);
    r=await rec();ok(r.overrides.mobile.crop&&r.overrides.mobile.crop.zoom===1.5,"кадр Mobile не применён");
    ok(!r.overrides.desktop.crop&&!r.overrides.tablet.crop&&!r.common.crop,"затронуты Desktop, Tablet или общий кадр");
    await page.reload();await wait(1600);
    st=await state();ok(st.data.records.find(x=>x.id==="december-artichoke").overrides.mobile.crop,"кадр не пережил перезагрузку");
    ok(/scale\(1\.5\)/.test(await style("cm")),"после перезагрузки кадр Mobile не применён");
    await click('[data-action="device"][data-value="desktop"]',1500);
    ok((await style("cm"))===desktop0,"Desktop изменился");
    await click('[data-action="device"][data-value="mobile"]',1200);
    return "«Исправить кадр» → Design Lab на Mobile; Esc отменяет; черновик не меняет слайд; вариант №N рядом с текущим; после перезагрузки Mobile ×1.5, Desktop прежний";
  });

  await step("Общий кадр и фокус через черновик, индивидуальный сброс в CM",async()=>{
    await click('[data-action="device"][data-value="desktop"]',1500);
    await mode("lab");await wait(600);
    await click('[data-action="frame-scope"][data-value="common"]',600);
    await page.locator('[data-bind="frame.focus"]').selectOption("end");await wait(1200);
    await click('[data-action="crop-start"]',900);
    for(let i=0;i<4;i++)await page.locator("body").press("Shift+ArrowDown");await wait(400);
    await click('[data-action="crop-save-common"]',1500);
    const changes=await page.locator("#inspector .frame-changes").innerText();
    ok(/Mobile\s*без изменений/.test(changes),"черновик общего кадра меняет Mobile со своим кадром: "+changes);
    await click('[data-action="frame-send"]',2000);await click('[data-action="frame-apply"]',1500);
    let s=await state(),r=s.data.records.find(x=>x.id==="december-artichoke");
    ok(r.common.crop&&r.overrides.mobile.crop&&r.common.focus==="end","общий кадр перезаписал индивидуальный или фокус не применён");
    const m=await page.evaluate(()=>{const r=VS.state().data.records.find(x=>x.id==="december-artichoke");return PromoModel.layout(r,"mobile").crop;});
    ok(m.zoom===1.5,"Mobile не сохранил свой кадр до сброса");
    await click('[data-action="device"][data-value="mobile"]',1500);
    await click('[data-action="crop-revert-device"]',1200);
    s=await state();r=s.data.records.find(x=>x.id==="december-artichoke");
    const m2=await page.evaluate(()=>{const r=VS.state().data.records.find(x=>x.id==="december-artichoke");return PromoModel.layout(r,"mobile").crop;});
    ok(!r.overrides.mobile.crop&&JSON.stringify(m2)===JSON.stringify(r.common.crop),"после сброса Mobile не показывает общий кадр");
    await shot("08-crop-common");
    return "фокус и общий кадр прошли через черновик; свой кадр Mobile сохранён до сброса, после сброса — общий";
  });

  await step("Ручной кадр как в Figma и передача варианта: Parashield K+ · Mobile · A",async()=>{
    /* Visible photo box in the given view, in screen pixels. */
    const geo=view=>page.evaluate(v=>{const i=document.querySelector(`#stage [data-view="${v}"] .creative-img`);if(!i)return null;
      const cs=getComputedStyle(i),W=Number(i.getAttribute("width"))||i.naturalWidth,H=Number(i.getAttribute("height"))||i.naturalHeight,ew=i.offsetWidth,eh=i.offsetHeight;
      const s=Math.max(ew/W,eh/H),cw=W*s,ch=H*s,b=i.getBoundingClientRect(),k=b.width/ew;
      const [px,py]=cs.objectPosition.split(" ").map((p,n)=>p.endsWith("%")?parseFloat(p)/100*(n?eh-ch:ew-cw):parseFloat(p));
      const a=i.closest(".banner").getBoundingClientRect();return {x:b.left+px*k-a.left,y:b.top+py*k-a.top,w:cw*k,h:ch*k};},view);
    const far=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y),Math.abs(a.w-b.w),Math.abs(a.h-b.h));
    const probe=view=>page.evaluate(v=>{const a=document.querySelector(`#stage [data-view="${v}"] .banner`);if(!a)return null;const kids=[...a.querySelector(".offer").children].map(e=>e.className.split(" ")[0]);
      return {bottom:a.classList.contains("reverse"),benefitFirst:kids.indexOf("benefit")>-1&&kids.indexOf("benefit")<kids.indexOf("offer-title"),crop:/scale\(/.test(a.querySelector(".creative-img").style.transform)};},view);
    await mode("cm");await click('[data-action="slide"][data-value="december-para"]',1200);
    /* Desktop shows the source panorama: entering the editor keeps its position and scale. */
    await click('[data-action="device"][data-value="desktop"]',1500);await mode("lab");await wait(600);
    await click('[data-action="frame-scope"][data-value="device"]',600);
    const before=await geo("draft");await click('[data-action="crop-start"]',1200);const entered=await geo("draft");
    ok(far(before,entered)<=1.5,`Desktop: фото скачет при входе ${JSON.stringify(before)} → ${JSON.stringify(entered)}`);
    ok(/по ширине/.test(await page.locator(".crop-bar").innerText()),"нет подсказки про масштаб для горизонтального сдвига");
    await page.keyboard.press("Escape");await wait(800);ok(far(before,await geo("draft"))<=1.5,"Esc не вернул исходный кадр");
    /* Mobile: entry without a jump, horizontal and diagonal drag 1:1 with the pointer. */
    await click('[data-action="device"][data-value="mobile"]',1500);
    const m0=await geo("draft");await click('[data-action="crop-start"]',1200);ok(far(m0,await geo("draft"))<=1.5,"Mobile: фото скачет при входе");
    await page.locator("[data-crop-zoom]").fill("150");await page.locator("[data-crop-zoom]").dispatchEvent("input");await wait(500);
    const box=await page.locator('#stage [data-view="draft"] .crop-frame').boundingBox(),cx=box.x+box.width/2,cy=box.y+box.height/2;
    const drag=async(dx,dy)=>{const a=await geo("draft");await page.mouse.move(cx,cy);await page.mouse.down();await page.mouse.move(cx+dx,cy+dy,{steps:8});await page.mouse.up();await wait(500);const b=await geo("draft");return [b.x-a.x,b.y-a.y];};
    const [hx,hy]=await drag(-30,0);ok(Math.abs(hx+30)<=1.5&&Math.abs(hy)<=1,`горизонтальный сдвиг не следует за мышью: ${hx.toFixed(1)}/${hy.toFixed(1)}`);
    const [dx,dy]=await drag(20,15);ok(Math.abs(dx-20)<=1.5&&Math.abs(dy-15)<=1.5,`диагональный сдвиг не следует за мышью: ${dx.toFixed(1)}/${dy.toFixed(1)}`);
    const g=await geo("draft"),ab=await page.locator('#stage [data-view="draft"] .banner').boundingBox(),fb=await page.locator('#stage [data-view="draft"] .crop-frame').boundingBox(),fr={x:fb.x-ab.x,y:fb.y-ab.y,width:fb.width,height:fb.height};
    ok(g.x<=fr.x+1&&g.y<=fr.y+1&&g.x+g.w>=fr.x+fr.width-1&&g.y+g.h>=fr.y+fr.height-1,"появилась пустая полоса");
    await click('[data-action="crop-save-device"]',1500);ok(far(g,await geo("draft"))<=1.5,"сохранённый кадр отличается от видимого");
    await click('[data-action="crop-start"]',1200);ok(far(g,await geo("draft"))<=1.5,"кадр скачет при повторном открытии");
    await page.keyboard.press("Escape");await wait(700);ok(far(g,await geo("draft"))<=1.5,"Esc после повторного открытия меняет кадр");
    /* Discount above the title and offer at the bottom are part of the same variant. */
    await page.locator('[data-bind="effect.order"]').selectOption("benefit");await wait(700);
    await page.locator('[data-bind="effect.position"]').selectOption("end");await wait(700);
    await save();
    const lab=await probe("draft");ok(lab.crop&&lab.benefitFirst&&lab.bottom,"черновик не содержит всех трёх правок");
    await click('[data-action="frame-send"]',2000);
    const now=await probe("cm"),sent=await probe("sent");
    ok(now&&!now.crop&&!now.benefitFirst&&!now.bottom,"«Сейчас на слайде» уже показывает правки");
    ok(sent&&sent.crop&&sent.benefitFirst&&sent.bottom,"«Вариант из Design Lab» без части правок: "+JSON.stringify(sent));
    ok(await page.locator('#stage [data-view="ref"]').count()===0,"эталон E5 показан в Content Manager");
    await click('[data-action="frame-apply"]',1500);
    const applied=await probe("cm");ok(applied.crop&&applied.benefitFirst&&applied.bottom,"после «Применить» слайд не совпадает с вариантом");
    await click('[data-action="device"][data-value="desktop"]',1300);const desk=await probe("cm");
    ok(!desk.crop&&!desk.benefitFirst&&!desk.bottom,"правка «Только Mobile» изменила Desktop");
    await click('[data-action="device"][data-value="mobile"]',1300);
    await page.reload();await page.waitForFunction(()=>window.VS&&document.querySelector("#stage .banner"));await wait(1200);
    if(!(await page.locator('#stage [data-view="cm"]').count()))await mode("cm");
    const reloaded=await probe("cm");ok(reloaded.crop&&reloaded.benefitFirst&&reloaded.bottom,"после перезагрузки правки потеряны");
    await shot("08b-para-mobile-variant");
    return "вход без скачка (Desktop-панорама, Mobile); сдвиг X и по диагонали 1:1; Esc/повторное открытие без скачка; кадр + скидка выше заголовка + оффер снизу прошли передачу, применение и перезагрузку; Desktop без изменений";
  });

  await step("Новая версия упаковки: зависимые материалы, принятые версии без изменений",async()=>{
    await click('[data-action="vs-library"]',1200);
    await click('[data-action="vs-demo-v2"]',1500);
    const text=await page.locator(".vs-library").innerText();
    const pending=(text.match(/Источник обновлён/g)||[]).length;
    ok(pending>=3,"зависимые материалы не показаны: "+pending);
    let s=await state();
    ok(s.data.vs.packshot.source.version==="v1","черновик изменился без явного выбора");
    await shot("09-library-v2",page);
    await click('[data-action="vs-apply-all"]',300);
    await page.waitForFunction(()=>/Применено к/.test(document.querySelector("#status")?.textContent||""),null,{timeout:15000});
    s=await state();
    ok(s.data.vs.packshot.source.version==="v2"&&s.data.vs.frames["fr-facts"].pack.version==="v2","v2 не применена");
    const accepted=await page.evaluate(()=>VSModel.acceptedPackshot(VS.state().data.vs).source.version);
    ok(accepted==="v1","принятая карточка каталога изменилась");
    await click('[data-action="close"]',500);
    await object("catalog");await click('[data-action="vs-catview"][data-value="diff"]',1800);await shot("09-catalog-before-after");
    const dec=await page.evaluate(()=>VSModel.decisionState(VS.state().data.vs,"catalog:2200","visual",VSModel.catalogHash(VS.state().data.vs)).status);
    ok(dec==="recheck","карточка не отправлена на повторную проверку");
    await mode("lab");await approve("visual","Новая упаковка принята");await mode("cm");
    await click('[data-action="vs-catview"][data-value="draft"]',600);
    return `зависимых использований: ${pending}; принятая v1 → v2 только после «Применить» и решения`;
  });

  await step("A/B/C на одинаковом содержимом и длинный перевод",async()=>{
    await object("banners");
    await click('[data-action="slide"][data-value="december-para"]');
    await page.locator('#preview-head [data-bind="ui.locale"]').selectOption("de");await wait(500);
    const out=[];
    for(const d of ["desktop","mobile"]){
      await click(`[data-action="device"][data-value="${d}"]`,900);
      for(const p of ["A","B","C"]){
        await click(`[data-action="preset"][data-value="${p}"]`,1200);
        const has=await page.evaluate(()=>({warn:!!document.querySelector("#stage .banner-warning"),cta:!!document.querySelector("#stage .offer-cta"),dots:document.querySelectorAll("#stage .carousel-pagination button").length,overflow:!!document.querySelector("#stage [data-overflow]")}));
        ok(has.warn&&has.cta&&has.dots>1,`${d} ${p}: нет предупреждения, CTA или пагинации`);
        out.push(`${d} ${p}${has.overflow?" (переполнение)":""}`);
        await shot(`10-abc-${d}-${p}-de`);
      }
    }
    await click('[data-action="preset"][data-value="A"]',600);
    await page.locator('#preview-head [data-bind="ui.locale"]').selectOption("ru");await wait(500);
    await click('[data-action="device"][data-value="desktop"]',600);
    await object("gallery");await page.locator('#vs-root [data-bind="ui.locale"]').selectOption("de");await wait(1200);
    await frame("fr-facts","checks");
    const de=await page.locator(".vs-checks").innerText();await shot("10-gallery-de");
    await page.locator('#vs-root [data-bind="ui.locale"]').selectOption("ru");await wait(900);
    return out.join(", ")+" · галерея DE: "+de.split("\n").filter(l=>/поле|Пунктов|Слов|alt/i.test(l)).slice(0,3).join(" / ");
  });

  let zipPath="";
  await step("Неполный комплект блокируется, затем ZIP с манифестом",async()=>{
    await object("gallery");await mode("cm");
    await click('[data-action="vs-screen"][data-value="series"]',1200);
    await click('[data-action="vs-zip"]',2500);
    const blocked=await page.locator(".vs-reasons li").count();
    ok(blocked>0,"экспорт не заблокирован");
    await shot("11-export-blocked");
    for(const id of ["fr-pack","fr-inside","fr-facts","fr-howto","fr-comp"]){
      await mode("lab");await frame(id,"checks");
      const errors=await page.locator(".vs-checks .lv-error").allInnerTexts();
      if(errors.some(t=>/Контраст/.test(t))){await click('[data-action="vs-tab"][data-value="layers"]',700);await page.locator('[data-bind="vs.facts.substrate"]').check();await wait(1000);await click('[data-action="vs-tab"][data-value="checks"]',800);}
      await approve("visual","Готово к выпуску");await mode("cm");await role("marketer");await frame(id,"checks");
      if(await page.locator('[data-action="vs-approve"][data-value*="|text|"]').count())await approve("text","Сверено");
      if(await page.locator('[data-action="vs-approve"][data-value*="|data|"]').count())await approve("data","Данные подтверждены (демо)");
    }
    await click('[data-action="vs-screen"][data-value="series"]',1500);
    await role("cm");
    await approve("set","Порядок и состав подтверждены");
    const left=await page.locator(".vs-reasons li").allInnerTexts();
    ok(left.length===0,"остались блокировки: "+left.join("; "));
    await click('[data-action="vs-check-files"]',100);
    await page.waitForSelector(".vs-files",{timeout:60000});await wait(500);
    await shot("11-export-checked");
    const dl=page.waitForEvent("download",{timeout:90000});
    await click('[data-action="vs-zip"]',100);
    const d=await dl;zipPath=path.join(OUT,await d.suggestedFilename());await d.saveAs(zipPath);await wait(800);
    await shot("11-export-done");
    return `блокировок до согласования: ${blocked}; ZIP: ${path.basename(zipPath)}`;
  });

  await step("ZIP: порядок, размеры, вес и manifest.json",async()=>{
    ok(zipPath&&fs.existsSync(zipPath),"ZIP не сохранён");
    const buf=fs.readFileSync(zipPath),entries=[];let o=0;
    while(buf.readUInt32LE(o)===0x04034b50){const size=buf.readUInt32LE(o+18),n=buf.readUInt16LE(o+26),e=buf.readUInt16LE(o+28),name=buf.slice(o+30,o+30+n).toString();entries.push({name,data:buf.slice(o+30+n+e,o+30+n+e+size)});o+=30+n+e+size;}
    const manifest=JSON.parse(entries.find(e=>e.name==="manifest.json").data.toString());
    const order=manifest.frames.map(f=>f.frameId);
    ok(JSON.stringify(order)===JSON.stringify(["fr-pack","fr-inside","fr-facts","fr-howto","fr-comp"]),"порядок кадров "+order);
    const pngSize=b=>[b.readUInt32BE(16),b.readUInt32BE(20)];
    const webpSize=b=>{const t=b.toString("ascii",12,16);if(t==="VP8 ")return [b.readUInt16LE(26)&0x3fff,b.readUInt16LE(28)&0x3fff];if(t==="VP8L"){const v=b.readUInt32LE(21);return [(v&0x3fff)+1,((v>>14)&0x3fff)+1];}return [1+b.readUIntLE(24,3),1+b.readUIntLE(27,3)];};
    const rows=[];
    for(const f of manifest.frames){
      const m=entries.find(e=>e.name===f.files.master.name),w=entries.find(e=>e.name===f.files.web.name);
      ok(m&&w,"нет файла кадра "+f.frameId);
      const [mw,mh]=pngSize(m.data),[ww,wh]=webpSize(w.data);
      ok(mw===2000&&mh===2000,"мастер не 2000²: "+mw+"×"+mh);ok(ww===1200&&wh===1200,"веб не 1200²: "+ww+"×"+wh);
      ok(w.data.length<=400*1024,"веб больше 400 КБ: "+w.data.length);
      ok(m.data.length===f.files.master.bytes&&w.data.length===f.files.web.bytes,"вес в манифесте не совпадает с файлом");
      rows.push(`${f.order}. ${f.title}: PNG ${Math.round(m.data.length/1024)} КБ · WebP ${Math.round(w.data.length/1024)} КБ`);
    }
    ok(manifest.sku==="2200"&&manifest.dataVersion&&manifest.series.guideVersion&&manifest.approval.set.status==="approved","манифест неполный");
    fs.writeFileSync(path.join(OUT,"manifest.json"),JSON.stringify(manifest,null,2));
    return rows.join("; ");
  });

  await step("Баннер PNG сохраняется",async()=>{
    await object("banners");await click('[data-action="slide"][data-value="december-artichoke"]');await click('[data-action="device"][data-value="desktop"]',1500);
    const dl=page.waitForEvent("download",{timeout:30000});await click('[data-action="export-png"]',100);
    const d=await dl,p=path.join(OUT,await d.suggestedFilename());await d.saveAs(p);
    const b=fs.readFileSync(p);ok(b.readUInt32BE(0)===0x89504e47,"не PNG");
    return `${path.basename(p)} · ${b.readUInt32BE(16)}×${b.readUInt32BE(20)} · ${Math.round(b.length/1024)} КБ`;
  });

  await step("Превью покупателя и редактор кадра для отчёта",async()=>{
    await object("gallery");await click('[data-action="vs-screen"][data-value="series"]',1000);
    await click('[data-action="vs-view"][data-value="buyer"]',2500);
    await pv("channel","site");await pv("device","desktop",1800);await shot("12-buyer-site-desktop");
    await pv("device","mobile",1500);await shot("12-buyer-site-mobile");
    await pv("channel","app",1500);await shot("12-buyer-app");await pv("channel","site");await pv("device","desktop");
    await click('[data-action="vs-view"][data-value="frames"]',800);
    await mode("lab");await labStep("variants",2500);await shot("13-facts-variants-vs-reference");
    await frame("fr-facts","layers");await shot("13-frame-layers");
    await mode("cm");
    return "скриншоты сохранены";
  });


  await step("Маршрут Design Lab: артикул 2200 → «Факты» → варианты фона → передача",async()=>{
    await object("gallery");await mode("lab");await labStep("article",1200);
    await page.locator('#vs-root input[data-bind="vs.q"]').fill("корал-майн");await wait(500);
    const shown=await page.locator(".vs-prod:not([hidden])").evaluateAll(l=>l.map(x=>x.dataset.value||x.textContent.trim().slice(0,30)));
    ok(shown.length>=1&&shown.length<await page.locator(".vs-prod").count(),"поиск по названию не отфильтровал товары: "+shown.length);
    await page.locator('#vs-root input[data-bind="vs.q"]').fill("2200");await wait(500);
    ok(await page.locator(".vs-prod:not([hidden])").count()===1,"поиск по артикулу 2200 не нашёл один товар");
    await shot("20-route-article");
    await click('.vs-controls [data-action="vs-step"][data-value="storyboard"]',1800);
    let cap=await page.locator(".vs-caption").innerText();
    ok(/Корал-Майн Сильвер/.test(cap),"подпись над холстом не называет товар: "+cap);
    await shot("21-route-storyboard");
    await click('[data-action="vs-select"][data-value="fr-facts"]',900);
    await click('.vs-controls [data-action="vs-frame"]',2000);
    cap=await page.locator(".vs-caption").innerText();
    ok(/кадр 3 из 5/.test(cap)&&/Факты/.test(cap),"подпись не называет номер и кадр: "+cap);
    await shot("22-route-editor");
    const before=await page.evaluate(()=>VS.state().data.vs.frames["fr-facts"].variant);
    const target=before==="var-marble"?"var-oak":"var-marble";
    await click('.vs-controls [data-action="vs-step"][data-value="variants"]',2500);
    ok(await page.locator(".vs-compare-pair img, .vs-compare-pair canvas").count()>=2,"эталон и вариант не стоят рядом");
    await click(`[data-action="vs-pick"][data-value="${target}"]`,1800);
    await shot("23-route-variants-compare");
    await click('.vs-controls [data-action="vs-variant"]',1800);
    const after=await page.locator(".vs-controls").innerText();
    ok(/применён/.test(after)&&/Проверить серию/.test(after)&&/Следующий кадр/.test(after),"после применения нет следующего шага: "+after);
    ok(await page.evaluate(t=>VS.state().data.vs.frames["fr-facts"].variant===t,target),"фон не применён");
    await shot("24-route-applied");
    /* Background stays after leaving and returning to the frame. */
    await labStep("storyboard",1200);await labStep("editor",1500);
    ok(await page.evaluate(t=>VS.state().data.vs.frames["fr-facts"].variant===t,target),"фон сбросился после возврата к кадру");
    await labStep("review",2500);await acceptAll();
    const reasons=await page.locator("#vs-inspector").innerText();
    if(await page.locator('.vs-controls [data-action="vs-submit"]').isDisabled())throw new Error("передача заблокирована: "+reasons.slice(0,300));
    await shot("25-route-review");
    const hash=await page.evaluate(()=>VSModel.visualHash(VS.state().data.vs,"fr-facts"));
    await click('.vs-controls [data-action="vs-submit"]',2500);
    const s=await state();
    ok(s.ui.mode==="cm"&&["marketer","cm"].includes(s.ui.vs.role),"проверка не открылась в нужной роли: "+s.ui.mode+"/"+s.ui.vs.role);
    const sub=s.data.vs.submissions.at(-1);
    ok(sub&&sub.snapshot.frames["fr-facts"].variant===target,"в переданной версии не тот фон");
    const banner=await page.locator(".vs-received").innerText();
    ok(new RegExp("Версия №"+sub.n).test(banner),"Content Manager не показывает номер версии: "+banner);
    await shot("26-route-cm-received");
    return `фон ${before} → ${target}; версия №${sub.n} (кадр «Факты» ${hash}) открыта в роли «${s.ui.vs.role}»`;
  });

  await step("Content Manager показывает переданную версию, а не новый черновик",async()=>{
    const sub=(await state()).data.vs.submissions.at(-1),sent=sub.snapshot.frames["fr-facts"].variant;
    const other=sent==="var-marble"?"var-oak":"var-marble";
    await mode("lab");await applyVariant(other);
    await mode("cm");await click('[data-action="vs-screen"][data-value="series"]',1800);
    const banner=await page.locator(".vs-received").innerText();
    ok(/После передачи дизайнер изменил/.test(banner)&&new RegExp("переданная версия №"+sub.n).test(banner),"нет предупреждения о расхождении: "+banner);
    await shot("27-cm-drift");
    /* The CM view renders the submitted snapshot; the draft holds the new background. */
    const draft=await page.evaluate(()=>VS.state().data.vs.frames["fr-facts"].variant);
    ok(draft===other,"черновик не изменился");
    await mode("lab");await applyVariant(sent);
    await mode("cm");
    return `черновик ${other}, в CM — переданный ${sent} (версия №${sub.n})`;
  });

  await step("Замечание из CM возвращает к вариантам в Design Lab",async()=>{
    await mode("cm");await role("marketer");await frame("fr-facts","checks");
    if(await page.locator('[data-action="vs-changes"][data-value*="|text|"]').count()){
      await page.locator("#vs-comment-text").fill("Сократите второй пункт");await click('[data-action="vs-changes"][data-value*="|text|"]',1200);
    }
    await mode("lab");await labStep("storyboard",1800);
    const txt=await page.locator("#vs-inspector").innerText();
    ok(/Сократите второй пункт/.test(txt),"замечание не видно в раскадровке");
    ok(await page.locator('#vs-inspector [data-action="vs-step"][data-value="variants"]').count()>0,"нет возврата к вариантам из замечания");
    await shot("28-lab-remark");
    await click('#vs-inspector [data-action="vs-step"][data-value="variants"]',2000);
    ok((await state()).ui.vs.step==="variants","замечание не открыло варианты");
    await mode("cm");
    return "замечание маркетолога видно дизайнеру, кнопка «Вернуться к вариантам» работает";
  });

  await step("Состав: тестовый импорт показывает расхождения, пустых значений нет",async()=>{
    await mode("lab");await frame("fr-comp","layers");
    if(!(await page.locator('[data-bind="vs.composition"]').isChecked())){await page.locator('[data-bind="vs.composition"]').check();await wait(1200);}
    await page.locator('[data-bind="vs.imp.enabled"]').check();await wait(1200);
    ok(await page.locator(".vs-diffs li").count()===0,"расхождения без изменений: "+await page.locator(".vs-diffs").innerText().catch(()=>""));
    await page.locator('[data-bind="vs.imp.value.0"]').fill("999");await wait(1200);
    ok(await page.locator(".vs-comp tr.bad").count()===1,"строка с расхождением не выделена");
    const diff=await page.locator(".vs-diffs").innerText();
    ok(/импорт 999/.test(diff),"расхождение не показано: "+diff);
    await shot("29-composition-diff");
    await mode("cm");await role("marketer");await frame("fr-comp","checks");
    const box=await page.locator(".vs-checks").innerText();
    ok(/Расхождение с данными артикула/.test(box),"проверка не сообщает о расхождении");
    ok(await page.locator('[data-action="vs-approve"][data-value*="|data|"]').count()===0||await page.locator('[data-action="vs-approve"][data-value*="|data|"]').isDisabled(),"данные можно утвердить при расхождении");
    await mode("lab");await frame("fr-comp","layers");
    await page.locator('[data-bind="vs.imp.enabled"]').uncheck();await wait(1000);
    const empties=await page.evaluate(()=>VSModel.compRows(VS.state().data.vs).filter(r=>!String(r.value||"").trim()).length);
    ok(empties===0,"в таблице пустые значения: "+empties);
    await mode("cm");
    return "строка с изменённым значением показана, утверждение данных заблокировано; после выключения импорта расхождений нет";
  });

  await step("«Без окружения» показывает продукт, мобильная серия листается клавишами",async()=>{
    await mode("lab");await frame("fr-facts");
    const btnOff=page.locator('[data-action="vs-bg-off"]');
    if(!(await btnOff.isDisabled())){await click('[data-action="vs-bg-off"]',1800);ok(/Окружение скрыто/.test(await page.locator(".vs-frame-view figcaption").innerText()),"фон не скрыт");await shot("30-facts-background-off");await click('[data-action="vs-bg-off"]',1200);}
    await mode("cm");await object("gallery");await click('[data-action="vs-screen"][data-value="series"]',1000);
    await click('[data-action="vs-view"][data-value="buyer"]',2000);await pv("channel","site");await pv("device","mobile",1200);
    const strip=page.locator(".pv-car .pv-track");await strip.focus();
    await page.keyboard.press("Home");await wait(900);
    await page.keyboard.press("ArrowRight");await wait(900);await page.keyboard.press("ArrowRight");await wait(900);
    const idx=(await pvState()).idx;
    ok(idx===2,"стрелки не листают серию: "+idx);
    await page.keyboard.press("End");await wait(900);
    ok((await pvState()).idx===4,"End не ведёт к последнему кадру");
    await page.keyboard.press("Home");await wait(900);
    await click('[data-action="vs-view"][data-value="frames"]',800);
    return `${await btnOff.count()?"фон выключается":"—"}; стрелки → кадр ${idx+1}, End → 5`;
  });

  await step("Превью покупателя: обложка 3:2, окна сайта, раскрытый просмотр, приложение, тест длины серии, порядок",async()=>{
    await mode("lab");await object("gallery");await labStep("review",2500);
    const key=()=>page.evaluate(()=>{const s=VS.state();return JSON.stringify({vs:s.data.vs,records:s.data.records,frameLab:s.data.frameLab,uploads:Object.keys(s.data.uploads||{}),quality:s.ui.vs.quality});});
    const keep=()=>page.evaluate(()=>{const v=VS.state().data.vs;return JSON.stringify({order:v.series.order,frames:v.frames,decisions:v.decisions,alt:v.alt,packshot:v.packshot});});
    const kept=await keep();
    const size=sel=>page.evaluate(sel=>[...document.querySelectorAll(sel)].filter(e=>e.getClientRects().length).map(e=>e.offsetWidth+"x"+e.offsetHeight).join(),sel);
    const order=await page.evaluate(()=>VS.state().data.vs.series.order.join());
    await pv("channel","site");
    /* Cover: the square frame centred in 3:2 cuts the packs; the site framing shows them whole with a margin below. */
    await pv("device","desktop",1500);
    if(await page.locator('[data-action="vs-cover-mode"][data-value="center"][aria-pressed="true"]').count()===0){await click('[data-action="vs-cover-mode"][data-value="center"]',1800);}
    const before=await page.evaluate(()=>VS.coverFit());ok(before.before.desktop.share<.98,"без кадра упаковка не обрезана — проверка не нужна?");
    await shot("42-cover-before");
    await click('[data-action="vs-cover-mode"][data-value="auto"]',2000);
    const fit=await page.evaluate(()=>VS.coverFit());
    ok(fit.mode==="auto"&&fit.after.desktop.share>.995&&fit.after.tablet.share>.995,"упаковка не видна целиком на обложке: "+JSON.stringify(fit.after));
    ok(fit.after.desktop.below>=10&&fit.after.desktop.below<=70,"отступ под упаковкой "+Math.round(fit.after.desktop.below)+" px");
    await shot("42-cover-after");
    let g=await size(".pv-open");ok(g==="708x472,352x352,352x352,352x352,352x352","Desktop 1440: "+g);
    ok(await page.locator(".pv-grid .pv-crop").count()===1&&await page.locator('.pv-grid .pv-cover .pv-crop').count()===1,"кадр 3:2 попал не только в обложку");
    ok(JSON.stringify(Object.keys(await page.evaluate(()=>VS.state().data.vs.siteCrops)))==='["fr-pack"]',"кадр задан не только «Упаковке»");
    await pv("device","tabletL",1200);g=await size(".pv-open");ok(g==="500x333,248x248,248x248,248x248,248x248","Tablet 1024: "+g);
    /* Narrow screens: carousel above the title, one dot per frame. */
    for(const [d,w,h] of [["tabletP",834,556],["mobile",390,260]]){await pv("device",d,1200);g=await size(".pv-open");ok(g===Array(5).fill(w+"x"+h).join(),d+": "+g);
      const above=await page.evaluate(()=>{const a=document.querySelector(".pv-car").getBoundingClientRect(),t=document.querySelector(".pv-info h1").getBoundingClientRect();return a.bottom<=t.top;});
      ok(above,"карусель не над названием на "+d);ok(await page.locator(".pv-car .pv-dots button").count()===5,"точек не 5 на "+d);}
    /* Mobile card: order and height of elements as on the 390 px product page. */
    const geo=await page.evaluate(()=>{const pg=document.querySelector(".pv-page"),r0=pg.getBoundingClientRect(),s=+document.querySelector(".pv-holder").style.getPropertyValue("--s")||1;
      const y=sel=>{const e=[...pg.querySelectorAll(sel)].find(e=>e.getClientRects().length);return e?Math.round((e.getBoundingClientRect().top-r0.top)/s):null;};
      return {search:y(".pv-search-row"),crumbs:y(".pv-crumbs"),photo:y(".pv-car"),share:y(".pv-share-row"),title:y(".pv-info h1"),sku:y(".pv-sku")};});
    ok(geo.search===68&&geo.photo===220&&geo.share===480&&geo.title===536&&geo.sku===580,"мобильная карточка: "+JSON.stringify(geo));
    ok(!(await page.locator(".pv-screen .pv-mock-note").count())&&await page.locator(".pv-params .pv-mock-note").count()===1,"пояснение про цены внутри экрана покупателя");
    /* Mobile: swipe to photo 2 → open → arrow to 3 → close → the card still shows photo 2. */
    const track=page.locator(".pv-car .pv-track");await track.scrollIntoViewIfNeeded();const b=await track.boundingBox();
    await page.mouse.move(b.x+b.width*.8,b.y+b.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width*.15,b.y+b.height/2,{steps:10});await page.mouse.up();await wait(1000);
    ok((await pvState()).idx===1,"свайп не перелистнул на фото 2");
    ok(await page.locator('.pv-car .pv-dots button[aria-current="true"]').getAttribute("data-v")==="1","активная точка не сменилась");
    await click('.pv-car [data-pv-open="1"]',900);
    ok(await page.locator(".pv-lb").isVisible(),"раскрытый просмотр не открылся");
    await page.keyboard.press("ArrowRight");await wait(800);ok((await pvState()).lb===2,"стрелка не листает просмотр");
    await shot("40-buyer-mobile-lightbox");
    await page.keyboard.press("Escape");await wait(900);
    const s1=await pvState(),slide=await page.evaluate(()=>{const t=document.querySelector(".pv-car .pv-track");return Math.round(t.scrollLeft/t.clientWidth);});
    const focus=await page.evaluate(()=>document.activeElement.getAttribute("aria-label"));
    ok(s1.lb===null&&s1.idx===1&&slide===1,"после закрытия карточка не на фото 2");
    ok(focus==="Открыть изображение 2 из 5","фокус не вернулся к фото 2: "+focus);
    /* App: «Состав» through its thumbnail, then a swipe to the neighbour; photo and highlight move together. */
    await pv("channel","app",1500);
    await click('.pv-app [data-pv-open="0"]',900);
    ok(!(await page.locator(".pv-viewer .pv-count").count()),"счётчик по центру остался");
    ok(await page.locator('.pv-viewer-top .pv-chip [data-pv="app-share"]').count()===1&&await page.locator('.pv-viewer-top .pv-chip [data-pv="app-close"]').count()===1,"«Поделиться» и «Закрыть» не вместе");
    ok(await page.locator(".pv-thumbs button").count()===5,"миниатюр не 5");
    await click('.pv-thumbs [data-frame="fr-comp"]',1200);
    const comp=await page.evaluate(()=>VS.state().data.vs.series.order.indexOf("fr-comp"));
    const big=()=>page.evaluate(()=>{const t=document.querySelector("[data-track=viewer]");return Math.round(t.scrollLeft/t.clientWidth);});
    ok((await pvState()).app===comp&&await big()===comp&&await page.locator('.pv-thumbs [aria-current="true"]').getAttribute("data-frame")==="fr-comp","миниатюра «Состав» не открыла кадр");
    const vt=page.locator("[data-track=viewer]"),vb=await vt.boundingBox(),dir=comp>0?1:-1;
    await page.mouse.move(vb.x+vb.width*(dir>0?.2:.8),vb.y+vb.height/2);await page.mouse.down();await page.mouse.move(vb.x+vb.width*(dir>0?.85:.15),vb.y+vb.height/2,{steps:10});await page.mouse.up();await wait(1100);
    const nb=comp-dir;
    ok((await pvState()).app===nb&&await big()===nb&&await page.locator('.pv-thumbs [aria-current="true"]').getAttribute("data-v")===String(nb),"свайп и выделение миниатюры разошлись");
    ok(await page.locator(".pv-tabbar").isVisible()&&await page.locator(".pv-tabbar span").count()===5,"нижнее меню приложения");
    await shot("41-buyer-app-viewer");
    await click('[data-pv="app-close"]',800);ok(!(await page.locator(".pv-viewer").count()),"просмотр приложения не закрылся");
    /* Series length test: view only; back to the whole series in the original order. */
    ok(await page.locator('[data-pv="length"][data-v="0"][aria-pressed="true"]').count()===1,"по умолчанию не вся серия");
    for(const c of [1,3]){await pv("length",String(c),900);
      ok(await page.locator(".pv-app .pv-slide").count()===c,"кадров в приложении ≠ "+c);
      ok(await page.locator(".pv-app-dots").count()===(c>1?1:0),"точки при "+c+" кадрах");}
    await pv("length","1");await click('.pv-app [data-pv-open="0"]',800);ok(!(await page.locator(".pv-thumbs").count()),"миниатюры при одном кадре");await click('[data-pv="app-close"]',600);
    await pv("channel","site");await pv("device","mobile",1000);ok(!(await page.locator(".pv-car .pv-dots").count()),"точки карусели при одном кадре");
    await pv("device","desktop",1200);ok(await size(".pv-open")==="708x472","одна обложка на Desktop");
    await click('.pv-grid [data-pv-open="0"]',800);ok(!(await page.locator(".pv-lb-prev,.pv-lb-next,.pv-lb-dots").count()),"стрелки и точки при одном кадре");
    await page.keyboard.press("Escape");await wait(500);
    await pv("length","0",1200);
    const back=await page.evaluate(()=>[...document.querySelectorAll(".pv-grid [data-frame]")].map(e=>e.dataset.frame).join());
    ok(back===order,"после теста длины серия не восстановилась: "+back);
    /* A new order shows on both channels. */
    await labStep("storyboard",1800);await click('[data-action="vs-select"][data-value="fr-comp"]',700);await click('[data-action="vs-move"][data-value="fr-comp:-1"]',1500);
    const want=await page.evaluate(()=>VS.state().data.vs.series.order.join());
    await labStep("review",2200);await pv("channel","site");await pv("device","desktop",1000);
    const site=await page.evaluate(()=>[...document.querySelectorAll(".pv-grid [data-frame]")].map(e=>e.dataset.frame).join());
    await pv("channel","app",1200);const app=await page.evaluate(()=>[...document.querySelectorAll(".pv-app [data-frame]")].map(e=>e.dataset.frame).join());
    ok(site===want&&app===want,`порядок ${want} · сайт ${site} · приложение ${app}`);
    await labStep("storyboard",1500);await click('[data-action="vs-select"][data-value="fr-comp"]',700);await click('[data-action="vs-move"][data-value="fr-comp:1"]',1500);
    /* Back in the editor: order, texts and approvals as before the preview checks. */
    await labStep("editor",1800);
    ok(await keep()===kept,"после проверки изменились порядок, тексты, кадры или согласования");
    await labStep("review",1500);await pv("channel","site");
    const audit=await page.locator("[data-pv-audit]").textContent();
    ok(/Контрольные окна/.test(audit),"нет проверки по окнам");
    await mode("cm");
    return `обложка: видно ${Math.round(before.before.desktop.share*100)}% → 100%, отступ ${Math.round(fit.after.desktop.below)} px; сетка 708/352 и 500/248; карусель 834 и 390 над названием; мобильная карточка 68/220/480/536/580; фото 2 → 3 → карточка 2; «Состав» и сосед в приложении; длина 1/3 → вся серия; порядок, тексты и согласования сохранены`;
  });

  await step("Готовые серии из Figma: выбор товара, обложка и четыре кадра, упаковка на Desktop, последняя строка «Состава» на Mobile",async()=>{
    await mode("lab");await object("gallery");await labStep("article",1200);
    /* An earlier step searched for 2200: clear the search so the whole list is visible. */
    await page.locator('[data-bind="vs.q"]').fill("");await wait(500);
    try{return await figmaSeries();}finally{await page.evaluate(()=>{VS.state().ui.vs.product="2200";});await mode("cm");}
  });
  async function figmaSeries(){
    const keep=()=>page.evaluate(()=>{const v=VS.state().data.vs;return JSON.stringify({order:v.series.order,frames:v.frames,decisions:v.decisions,alt:v.alt,packshot:v.packshot,siteCrops:v.siteCrops,submissions:v.submissions});});
    const kept=await keep(),records=await page.evaluate(()=>JSON.stringify(VS.state().data.records));
    const SERIES={"promarine-peptides":["1441","1444","1442","1445","1443"],"advanced-collagen":["1","2","3","4","5"],"hydro-boost":["01","02","03","04","05"],"skin-harmony":["01","02","03","04","05"],"promarine-tripeptides":["01","02","03","04","05"]};
    const listed=await page.$$eval(".vs-prod",x=>x.map(b=>b.dataset.value));
    ok(listed[0]==="2200"&&Object.keys(SERIES).every(id=>listed.includes(id)),"в селекторе нет серий: "+listed.join());
    const notes=[];
    for(const [id,layers] of Object.entries(SERIES)){
      await click(`.vs-prod[data-value="${id}"]`,1000);
      ok(/Галерея товара · /.test(await page.locator("#page-heading h1").textContent())&&!(await page.locator("#page-heading h1").textContent()).includes("2200"),"заголовок не сменился на товар "+id);
      const src=await page.evaluate(id=>VSData.readySeries.find(r=>r.id===id).frames.map(f=>f.layer),id);
      ok(src.length===5&&src.every((l,i)=>l.split(" ")[0]===layers[i]),`порядок слоёв ${id}: ${src.join(" → ")}`);
      await click('.vs-controls [data-action="vs-step"][data-value="review"]',1800);
      ok(await page.locator('.vs-steps [data-value="editor"]').isDisabled(),"редактор открыт для готовой серии");
      await pv("channel","site");await pv("device","desktop",1500);
      /* Cover and the four next frames, all loaded, in the order of the canvas. */
      const grid=await page.$$eval(".pv-site .pv-grid img",x=>x.map(i=>({s:i.getAttribute("src"),ok:i.complete&&i.naturalWidth>0})));
      ok(grid.length===5&&grid.every((g,i)=>g.ok&&g.s.endsWith(`/series/${id}/0${i+1}.webp`)),`сетка ${id}: `+JSON.stringify(grid));
      ok(await page.locator(".pv-site .pv-cover").count()===1&&await page.locator(".pv-site .pv-tile").count()===4,"нет обложки и четырёх плиток");
      const fit=await page.evaluate(()=>VS.coverFit());
      ok(fit.after.desktop.share>.995&&fit.after.tablet.share>.995&&fit.after.desktop.below>=10,`упаковка ${id} не помещается в обложку: `+JSON.stringify(fit.after.desktop));
      if(id==="advanced-collagen")await shot("43-figma-cover-desktop");
      /* Mobile: the composition frame is opened from the carousel; its last line is inside the view. */
      await pv("device","mobile",1500);
      await click('.pv-car [data-pv="dot"][data-v="4"]',900);await click('.pv-car [data-pv-open="4"]',1200);
      ok((await page.locator(".pv-lb .pv-lb-img img").getAttribute("src")).endsWith(`/series/${id}/05.webp`),"открыт не кадр «Состав»");
      const last=await page.evaluate(()=>VS.lastLine()),lb=last.mobile.find(w=>w.key==="lb"),slide=last.mobile.find(w=>w.key==="slide");
      ok(last.index===4&&lb.inside&&lb.below>=8,`последняя строка «Состава» ${id} вне раскрытого просмотра: `+JSON.stringify(lb));
      const shown=await page.evaluate(()=>{const img=document.querySelector(".pv-lb-img img"),box=document.querySelector(".pv-lb-img").getBoundingClientRect(),r=img.getBoundingClientRect();
        const ar=img.naturalWidth/img.naturalHeight,h=Math.min(r.height,r.width/ar);return {top:r.top+(r.height-h)/2,bottom:r.top+(r.height+h)/2,stageTop:box.top,stageBottom:box.bottom};});
      ok(shown.top>=shown.stageTop-1&&shown.bottom<=shown.stageBottom+1,"кадр «Состав» не помещается в раскрытый просмотр");
      if(id==="skin-harmony")await shot("43-figma-comp-mobile");
      await click('.pv-lb [data-pv="lb-close"]',800);
      /* App: the viewer with five thumbnails, «Состав» by its thumbnail. */
      await pv("channel","app",1200);await click('.pv-app [data-pv-open="0"]',1000);
      ok(await page.locator(".pv-thumbs button").count()===5,"в приложении не пять миниатюр");
      await click('.pv-thumbs [data-v="4"]',1200);ok((await pvState()).app===4,"миниатюра «Состав» не открыла кадр");
      await click('[data-pv="app-close"]',700);await pv("channel","site");
      notes.push(`${id.replace(/-.*/,"")}: обложка ${fit.crop.w>1?"по высоте":"3:2"}, отступ ${Math.round(fit.after.desktop.below)} px; «Состав» ${lb.size} px, запас ${lb.below} px${slide.inside?"":" (в слайде — за краем)"}`);
      await labStep("article",1000);
    }
    await click('.vs-prod[data-value="2200"]',1200);
    ok((await page.locator("#page-heading h1").textContent()).includes("2200"),"заголовок 2200 не вернулся");
    ok(await keep()===kept&&await page.evaluate(()=>JSON.stringify(VS.state().data.records))===records,"серия 2200 или черновики изменились");
    return notes.join("; ");
  }

  await step("Сцена на новый слайд 2200: визуал меняется, композиции остаются",async()=>{
    await object("banners");await click('[data-action="slide"][data-value="december-artichoke"]');
    await click('[data-action="vs-scene-pick"]',1500);await click('[data-action="vs-scene-try"][data-value="fr-inside"]',2500);
    const n0=(await state()).data.records.length;
    await click('[data-action="vs-scene-newslide"]',2500);
    let s=await state();const rec=s.data.records.find(r=>r.id===s.ui.id);
    ok(s.data.records.length===n0+1&&rec.sku==="2200","новый слайд 2200 не создан");
    ok(!/подтвердите совместное промо/.test(await page.locator("#dialog").innerText()),"для слайда 2200 осталось предупреждение");
    const presets=JSON.stringify(["desktop","tablet","mobile"].map(d=>rec.overrides[d]?.preset));
    const copy=JSON.stringify(rec.copy.ru);
    await click('[data-action="vs-use-scene"]',300);
    await page.waitForFunction(id=>String(VS.state().data.records.find(x=>x.id===id).common.photo).startsWith("vs-scene-fr-inside"),rec.id,{timeout:20000});await wait(1200);
    s=await state();const r2=s.data.records.find(r=>r.id===rec.id);
    ok(JSON.stringify(["desktop","tablet","mobile"].map(d=>r2.overrides[d]?.preset))===presets,"композиции изменились при «Оставить текущие»");
    ok(JSON.stringify({...JSON.parse(copy),alt:r2.copy.ru.alt})===JSON.stringify(r2.copy.ru),"оффер или CTA изменились");
    await shot("31-banner-new-slide-2200");
    await page.evaluate(id=>{const s=VS.state();s.data.records=s.data.records.filter(r=>r.id!==id);s.ui.id="december-artichoke";},rec.id);
    await click('[data-action="slide"][data-value="december-artichoke"]',800);
    return "слайд «Корал-Майн Сильвер · 2200» создан, сцена применена без смены композиций и текста";
  });

  await step("Конфликт двух вкладок",async()=>{
    await save();
    const a=page,b=await ctx.newPage();await b.goto(URL_);await b.waitForFunction(()=>window.VS&&document.querySelector("#appbar .topbar"));await wait(1000);
    await a.bringToFront();await a.locator('[data-action="object"][data-value="banners"]').click();await wait(500);
    await a.locator('[data-action="tab"][data-value="copy"]').click();await a.locator('[data-bind="copy.title"]').fill("Вкладка A");await wait(200);
    await a.locator('[data-action="save"]').click();await wait(900);
    await b.bringToFront();await b.locator('[data-action="object"][data-value="banners"]').click();await wait(500);
    await b.locator('[data-action="tab"][data-value="copy"]').click();await b.locator('[data-bind="copy.title"]').fill("Вкладка B");await wait(200);
    await b.locator('[data-action="save"]').click();await wait(900);
    const t=await b.locator("#status").textContent();
    ok(/В другой вкладке сохранена более новая версия/.test(t),"нет предупреждения о конфликте: "+t);
    await shot("14-two-tabs-conflict",b);
    await b.reload();await wait(1300);
    const title=await b.evaluate(()=>{const s=VS.state();return s.data.records.find(r=>r.id===s.ui.id).copy[s.ui.locale].title;});
    ok(title==="Вкладка A","более новая версия недоступна: "+title);
    await b.close();
    return "устаревшая вкладка предупреждена, сохранена версия вкладки A";
  });

  await stop();await browser.close();
  fs.writeFileSync(path.join(OUT,"results.json"),JSON.stringify(results,null,2));
  const failed=results.filter(r=>!r.ok);
  console.log(`\n${results.length-failed.length}/${results.length} проверок пройдено · ${OUT}`);
  process.exitCode=failed.length?1:0;
})().catch(async e=>{console.error(e);await stop();process.exitCode=1;});
