/* EHU typography: load the institution's existing OTF assets from this application. */
(function(){
"use strict";
const KEY="srscint.ehuFonts.v1",roles=["sansRegular","sansBold","sansLight","serifRegular","serifBold","serifLight"],names={sansRegular:"EHU Sans Regular",sansBold:"EHU Sans Bold",sansLight:"EHU Sans Light",serifRegular:"EHU Serif Regular",serifBold:"EHU Serif Bold",serifLight:"EHU Serif Light"};
let current=null,faces=[],pending=0;
function decode(s){return Uint8Array.from(atob(s),x=>x.charCodeAt(0))}
function encode(bytes){let s="";for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
function parseFont(bytes){
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),get16=p=>v.getUint16(p),get32=p=>v.getUint32(p),tag=p=>String.fromCharCode(...bytes.subarray(p,p+4));
  if(bytes.length<12||!(tag(0)==="OTTO"||get32(0)===65536||tag(0)==="true"))throw Error("OTF edo TTF fitxategia behar da.");
  const tables={};for(let i=0;i<get16(4);i++){const p=12+16*i,o=get32(p+8),l=get32(p+12);if(o+l>bytes.length)throw Error("Letra-tipoaren fitxategia hondatuta dago.");tables[tag(p)]={o,l}}
  if(!tables.name||!tables.cmap||!tables["OS/2"])throw Error("Letra-tipoaren metadatuak falta dira.");
  const n=tables.name.o,start=n+get16(n+4),vals={};for(let i=0;i<get16(n+2);i++){let p=n+6+i*12,platform=get16(p),id=get16(p+6),len=get16(p+8),pos=start+get16(p+10);if(![1,2,4,6,16,17].includes(id)||pos+len>n+tables.name.l)continue;let s="";if(platform===0||platform===3){for(let j=0;j+1<len;j+=2)s+=String.fromCharCode(get16(pos+j))}else for(let j=0;j<len;j++)s+=String.fromCharCode(bytes[pos+j]);if(s)(vals[id]??=[]).push(s)}
  const full=Object.values(vals).flat().join(" ").toLowerCase(),family=full.includes("ehu")?(full.includes("sans")?"sans":full.includes("serif")?"serif":null):null;
  const styles=[...(vals[2]||[]),...(vals[17]||[]),...(vals[6]||[])].join(" ").toLowerCase(),weight=get16(tables["OS/2"].o+4),fs=get16(tables["OS/2"].o+8);
  const style=/italic|oblique|black|book/.test(styles)?null:/light/.test(full)||weight>=200&&weight<=349?"Light":weight>=650?"Bold":weight>=350&&weight<=550?"Regular":null;
  const role=family&&style?family+style:null;
  // PDFKit subsets embedded fonts. Respect restricted or no-subsetting/bitmap-only embedding flags.
  if((fs&0x0002)||(fs&0x0100)||(fs&0x0200))throw Error("Letra-tipo honen metadatuek ez dute PDFan azpimultzoa txertatzea baimentzen.");
  const c=tables.cmap.o,maps=[];for(let i=0;i<get16(c+2);i++){let p=c+4+8*i,platform=get16(p),encoding=get16(p+2),o=c+get32(p+4),format=get16(o);if((platform===0||platform===3&&(encoding===1||encoding===10))&&[4,12].includes(format))maps.push({o,format});}
  if(!maps.length)throw Error("Unicode karaktere-mapa falta da.");
  function has(cp){for(const {o,format} of maps){if(format===12){let lo=0,hi=get32(o+12)-1;while(lo<=hi){let mid=(lo+hi)>>1,p=o+16+mid*12,a=get32(p),b=get32(p+4);if(cp<a)hi=mid-1;else if(cp>b)lo=mid+1;else {if(get32(p+8)+cp-a)return true;break}}}else if(cp<=65535){const count=get16(o+6)/2;for(let i=0;i<count;i++){const end=get16(o+14+2*i),beg=get16(o+16+2*count+2*i);if(cp<beg||cp>end)continue;const delta=v.getInt16(o+16+4*count+2*i),p=o+16+6*count+2*i,range=get16(p);let g=range?get16(p+range+2*(cp-beg)):cp;if(range&&g===0)break;if((g+delta)&65535)return true;break}}}return false}
  return {role,has,ext:tag(0)==="OTTO"?"otf":"ttf",full};
}
function fromSaved(data){if(!data||roles.some(k=>!data[k]?.base64))throw Error("Sei letra-tipoak behar dira.");const out={};for(const k of roles){let bytes=decode(data[k].base64),font=parseFont(bytes);if(font.role!==k)throw Error(names[k]+" ez dator bat fitxategiarekin.");out[k]={...data[k],...font,bytes};}return out}
async function activate(data){
  const id=++pending,parsed=fromSaved(data),next=[];
  for(const k of roles){const f=parsed[k],face=new FontFace(k.startsWith("sans")?"SrEHU Sans":"SrEHU Serif",f.bytes,{weight:k.endsWith("Bold")?"700":k.endsWith("Light")?"300":"400",style:"normal"});await face.load();next.push(face)}
  if(id!==pending)return false;
  for(const f of faces)document.fonts.delete(f);
  for(const f of next)document.fonts.add(f);
  faces=next;current=parsed;document.documentElement.classList.add("ehuTypography");return true;
}
function status(s){const el=document.getElementById("fontStatus");if(el)el.textContent=s}
function update(){const e=document.getElementById("fontIndicator");if(e)e.textContent=current?"EHU · aktibo":"Letra-tipoa · lehenetsia";const r=document.getElementById("forgetFonts");if(r)r.disabled=!current}
function restore(){try{const s=localStorage.getItem(KEY);if(s)return activate(JSON.parse(s)).then(()=>{update();status("EHU letra-tipoak gailu honetan aktibo daude.")}).catch(e=>{status("Ezin izan dira letra-tipoak leheneratu: "+e.message);update()})}catch(e){status(e.message)}return Promise.resolve()}
let restored;
const supplied={sansRegular:"EHUSans.otf",sansBold:"EHUSans-Bold.otf",sansLight:"EHUSans-Light.otf",serifRegular:"EHUSerif.otf",serifBold:"EHUSerif-Bold.otf",serifLight:"EHUSerif-Light.otf"};
function init(){
  restored=(async()=>{const data={};await Promise.all(roles.map(async k=>{const response=await fetch(supplied[k],{credentials:"same-origin"});if(!response.ok)throw Error(supplied[k]+" ezin izan da kargatu.");const bytes=new Uint8Array(await response.arrayBuffer());data[k]={name:supplied[k],base64:encode(bytes)};}));await activate(data);return true;})().catch(e=>{console.warn("SrScint EHU tipografia:",e);return false;});
}
function pdfConfig(){
 const snapshot=current;if(!snapshot)return null;const vfs={},fonts={};
 for(const family of ["sans","serif"]){let reg=snapshot[family+"Regular"],bold=snapshot[family+"Bold"],light=snapshot[family+"Light"],rn="local-EHU-"+family+"-regular."+reg.ext,bn="local-EHU-"+family+"-bold."+bold.ext,ln="local-EHU-"+family+"-light."+light.ext;
 vfs[rn]=reg.base64;vfs[bn]=bold.base64;vfs[ln]=light.base64;
 const name=family==="sans"?"EHUSans":"EHUSerif";fonts[name]={normal:rn,bold:bn,italics:rn,bolditalics:bn};fonts[name+"Light"]={normal:ln,bold:bn,italics:ln,bolditalics:bn};}
 return {vfs,fonts,has:(family,bold,cp)=>snapshot?.[(family.startsWith("EHUSerif")?"serif":"sans")+(bold?"Bold":family.endsWith("Light")?"Light":"Regular")]?.has(cp)??false}
}
window.SrEHUFonts={init,ready:()=>restored||Promise.resolve(),pdfConfig,parseFont};
})();