(function(){
  "use strict";
  const {createServer}=require("node:http");
  const fs=require("node:fs");
  const path=require("node:path");
  const types={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".jpg":"image/jpeg",".png":"image/png",".webp":"image/webp",".otf":"font/otf"};
  const fontFolders=[process.env.PROMO_FONT_DIR,
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA,"Microsoft","Windows","Fonts"),
    process.env.WINDIR && path.join(process.env.WINDIR,"Fonts")].filter(Boolean);
  const port=Number(process.argv[2]||4173);
  if(!Number.isInteger(port)||port<1||port>65535){console.error("Укажите порт от 1 до 65535.");process.exit(1);}
  const app=createServer((req,res)=>{
    if(!["GET","HEAD"].includes(req.method)){res.writeHead(405,{Allow:"GET, HEAD"});return res.end();}
    let route;
    try{route=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname);}catch{res.writeHead(400);return res.end();}
    if(route==="/")route="/index.html";
    let target;
    if(/^\/fonts\/SuisseIntl-(?:Regular|Medium|SemiBold)\.otf$/.test(route)){
      const name=path.basename(route);
      target=fontFolders.map(dir=>path.join(dir,name)).find(file=>fs.existsSync(file));
      if(!target){res.writeHead(204);return res.end();}
    }else{
      if(!/^\/(?:[a-z][\w.-]*|assets\/[a-z][\w.-]*|assets\/series\/[a-z][\w-]*\/\d\d\.webp)$/i.test(route)){res.writeHead(404);return res.end();}
      target=path.join(__dirname,route);
    }
    const mime=types[path.extname(target)];
    if(!mime){res.writeHead(404);return res.end();}
    fs.stat(target,(err,stat)=>{
      if(err||!stat.isFile()){res.writeHead(404);return res.end();}
      res.writeHead(200,{"Content-Type":mime,"Content-Length":stat.size,"X-Content-Type-Options":"nosniff","Cache-Control":"no-cache"});
      if(req.method==="HEAD")return res.end();
      const stream=fs.createReadStream(target);stream.on("error",()=>res.destroy());stream.pipe(res);
    });
  });
  app.on("error",err=>{console.error(err.code==="EADDRINUSE"?`Порт ${port} занят. Укажите другой порт после имени скрипта.`:err.message);process.exitCode=1;});
  app.listen(port,"127.0.0.1",()=>console.log(`Promo Banner Builder · http://127.0.0.1:${port}/`));
})();
