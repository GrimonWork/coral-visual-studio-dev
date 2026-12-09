/* Minimal ZIP writer (stored entries, CRC-32). Images are already compressed, so no deflate is needed. */
(function(){
  "use strict";
  const table=new Uint32Array(256);
  for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;table[n]=c>>>0;}
  function crc32(bytes){let c=0xffffffff;for(let i=0;i<bytes.length;i++)c=table[(c^bytes[i])&255]^(c>>>8);return (c^0xffffffff)>>>0;}
  function dosTime(date){
    return {time:(date.getHours()<<11)|(date.getMinutes()<<5)|(date.getSeconds()>>1),
      date:((date.getFullYear()-1980)<<9)|((date.getMonth()+1)<<5)|date.getDate()};
  }
  /* files: [{name, data: Uint8Array}] → Blob (application/zip) */
  function zip(files,now=new Date()){
    const enc=new TextEncoder(),parts=[],central=[];let offset=0;
    const {time,date}=dosTime(now);
    for(const file of files){
      const name=enc.encode(file.name),data=file.data,crc=crc32(data);
      const local=new DataView(new ArrayBuffer(30));
      local.setUint32(0,0x04034b50,true);local.setUint16(4,20,true);local.setUint16(6,0x0800,true);local.setUint16(8,0,true);
      local.setUint16(10,time,true);local.setUint16(12,date,true);local.setUint32(14,crc,true);
      local.setUint32(18,data.length,true);local.setUint32(22,data.length,true);local.setUint16(26,name.length,true);local.setUint16(28,0,true);
      parts.push(local,name,data);
      const entry=new DataView(new ArrayBuffer(46));
      entry.setUint32(0,0x02014b50,true);entry.setUint16(4,20,true);entry.setUint16(6,20,true);entry.setUint16(8,0x0800,true);entry.setUint16(10,0,true);
      entry.setUint16(12,time,true);entry.setUint16(14,date,true);entry.setUint32(16,crc,true);entry.setUint32(20,data.length,true);entry.setUint32(24,data.length,true);
      entry.setUint16(28,name.length,true);entry.setUint16(30,0,true);entry.setUint16(32,0,true);entry.setUint16(34,0,true);entry.setUint16(36,0,true);
      entry.setUint32(38,0,true);entry.setUint32(42,offset,true);
      central.push(entry,name);
      offset+=30+name.length+data.length;
    }
    const size=central.reduce((s,p)=>s+p.byteLength,0);
    const end=new DataView(new ArrayBuffer(22));
    end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);
    end.setUint32(12,size,true);end.setUint32(16,offset,true);
    return new Blob([...parts,...central,end],{type:"application/zip"});
  }
  window.VSZip={zip,crc32};
})();
