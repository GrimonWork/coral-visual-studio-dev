/* Coral Visual Studio · ready-made gallery series from Figma (internal Coral Club materials).
   Loaded after vs-data.js. Not part of the Pages build unless INCLUDE_FIGMA_SERIES=1:
   see scripts/build-pages.sh. Without this file the selector shows only the 2200 series and demo products. */
(function(){
  "use strict";
  if(!window.VSData)return;
  /* Ready-made series from Figma («Rich components», page Product, node 2704:5478): five frames per
     section, left to right on the canvas. Text, instructions and composition are part of the images,
     so these series are only viewed, not edited. Exported at 1200 px (2× of the 600 px frames).
     productBox: the package on the first frame (normalized, measured on the export against the plain
     background). lines: the text of the composition frame — top of the first line, top and bottom
     of the last line (share of the height) and the height of the last line in px of the 1200 file.
     The article number is not in the layouts: it stays empty until the catalogue confirms it. */
  const FIGMA={file:"V3SQr95zVacd3GSCGmwfFG",name:"Rich components",page:"Product",node:"2704:5478"};
  const ready=(id,name,pack,section,frames,cover,lines)=>({id,name,pack,section,figma:FIGMA,
    frames:frames.map(([node,layer,title,role],i)=>({id:`${id}-${i+1}`,node,layer,title,role,src:`assets/series/${id}/0${i+1}.webp`,width:1200,height:i===4&&lines.h?lines.h:1200,
      text:i===0?"none":i===1?"none":"embedded"})),cover,lines});
  window.VSData.readySeries=[
    ready("promarine-peptides","Promarine Collagen Peptides","10 флаконов по 50 мл","11314:39240",[
      ["11314:39242","1441","Упаковка","pack"],["11314:39303","1444","Десять флаконов","inside"],["11314:39243","1442","Promarine","facts"],
      ["11314:39304","1445","Как применять","howto"],["11314:39256","1443","Состав","composition"]],
      {productBox:{x:.1208,y:.2533,width:.7583,height:.49},edge:["#ebebeb","#ececec"]},{top:.0605,lastTop:.9511,bottom:.9693,lastSize:22,h:1206}),
    ready("advanced-collagen","Advanced Collagen","Биоцеллюлозная маска · 5 саше по 25 мл","11314:39321",[
      ["11314:39323","1","Упаковка","pack"],["11314:39350","2","Пять саше","inside"],["11314:39324","3","Advanced Collagen","facts"],
      ["11314:39351","4","Как применять","howto"],["11314:39337","5","Состав","composition"]],
      {productBox:{x:.2408,y:.1483,width:.5283,height:.7167},edge:["#eeeeee","#eeeeee"]},{top:.0567,lastTop:.8525,bottom:.8767,lastSize:29}),
    ready("hydro-boost","Hydro Boost","Биоцеллюлозная маска · 5 саше по 25 мл","11314:39368",[
      ["11314:39370","01 · Упаковка","Упаковка","pack"],["11314:39413","02 · Пять саше","Пять саше","inside"],["11314:39371","03 · Hydro Boost","Hydro Boost","facts"],
      ["11314:39396","04 · Как применять","Как применять","howto"],["11314:39384","05 · Состав","Состав","composition"]],
      {productBox:{x:.24,y:.15,width:.5158,height:.70},edge:["#f6f6f6","#f6f6f6"]},{top:.0567,lastTop:.8975,bottom:.9217,lastSize:29}),
    ready("skin-harmony","Skin Harmony","Биоцеллюлозная маска · 5 саше по 25 мл","11314:39414",[
      ["11314:39416","01 · Упаковка","Упаковка","pack"],["11314:39460","02 · Пять саше","Пять саше","inside"],["11314:39417","03 · Skin Harmony","Skin Harmony","facts"],
      ["11314:39443","04 · Как применять","Как применять","howto"],["11314:39430","05 · Состав","Состав","composition"]],
      {productBox:{x:.24,y:.15,width:.5158,height:.6992},edge:["#f6f6f6","#f6f6f6"]},{top:.0567,lastTop:.945,bottom:.9675,lastSize:27}),
    ready("promarine-tripeptides","Promarine Collagen Tripeptides","10 флаконов по 50 мл","11314:39461",[
      ["11314:39463","01 · Упаковка","Упаковка","pack"],["11314:39557","02 · Десять флаконов","Десять флаконов","inside"],["11314:39464","03 · Трипептиды коллагена","Трипептиды коллагена","facts"],
      ["11314:39540","04 · Как принимать","Как принимать","howto"],["11314:39477","05 · Состав","Состав","composition"]],
      {productBox:{x:.1008,y:.2375,width:.7975,height:.5233},edge:["#f6f6f6","#f6f6f6"]},{top:.03,lastTop:.8908,bottom:.9125,lastSize:26})
  ];

})();
