/* SrScint PDF export. pdfmake 0.2.20 and Roboto are served locally. */
(function(){
"use strict";
const W=595.28,H=841.89,M=56.69,CW=W-2*M,INK="#171916",MUTED="#656861",GREEN="#5FD790",LINE="#D5D4CE",PAPER="#EEECE9",SOFTGREEN="#B2FBBF",STRIPE="#EBEBEB";
let loaded;
const scripts=["vendor/pdfmake-0.2.20.min.js","vendor/pdfmake-0.2.20-fonts.js"];
function loadScript(src){return new Promise((resolve,reject)=>{const a=document.createElement("script");a.src=src;a.onload=resolve;a.onerror=()=>{a.remove();reject(new Error("Ezin izan da PDF liburutegia kargatu: "+src));};document.head.append(a);});}
function ready(){if(!loaded)loaded=(async()=>{if(!window.pdfMake)await loadScript(scripts[0]);await loadScript(scripts[1]);if(!window.pdfMake?.createPdf)throw new Error("PDF motorra ez dago erabilgarri.");})().catch(e=>{loaded=null;throw e;});return loaded;}
const str=x=>String(x??"").trim();
const textOf=e=>str(e?.textContent);
const subMap={"ᵦ":"B","ᵥ":"w","ᵤ":"U","ₐ":"a","ₜ":"t","ₓ":"x","ₗ":"l","ᵢ":"i","₀":"0","₁":"1","₂":"2","₃":"3","₄":"4","₅":"5","₆":"6","₇":"7","₈":"8","₉":"9"};
// Use real text with subscript runs for missing glyphs, not image-only pages.
function rich(x,typography,family,bold){let out=[],buf="",font=family;const flush=()=>{if(buf){out.push({text:buf,font});buf=""}};const fontFor=c=>!typography||typography.has(family,bold,c.codePointAt(0))?family:"Roboto";for(let c of String(x??"")){if(c in subMap){flush();const t=subMap[c];out.push({text:t,sub:true,fontSize:7,font:fontFor(t)});continue}if(c==="\u0304")c="\u00AF";const next=fontFor(c);if(next!==font){flush();font=next}buf+=c}flush();return out.length?out:[{text:"",font:family}];}
const textFactory=typography=>(x,extra={})=>{const font=extra.font||(typography?"EHUSans":"Roboto");return {text:rich(x,typography,font,!!extra.bold),...extra,font}};
const xml=x=>String(x).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
function tableNode(el,annex,txt,typography){
  const trs=Array.from(el.querySelectorAll("tr"));if(!trs.length)return null;
  const header=Array.from(trs[0].children).map(textOf),n=header.length;
  const widths=n===5?[53,92,"*","*","*"]:n===4?(header[1]==="Ikurra"?["*",54,79,53]:["*",79,79,49]):n===3?["*",105,65]:[112,"*"];
  const body=trs.map((tr,j)=>Array.from(tr.children).map((cell,k)=>{
    const a=cell.classList.contains("numCell")?"right":(header[k]==="Unitatea"?"center":"left");
    const emphasis=tr.classList.contains("emphasis");
    return txt(textOf(cell),{alignment:a,font:typography?(j===0||emphasis?"EHUSans":"EHUSansLight"):"Roboto",bold:emphasis,fontSize:10.1,color:INK,fillColor:j===0?SOFTGREEN:j%2===0?STRIPE:"#FFFFFF"});
  }));
  const result={table:{headerRows:1,keepWithHeaderRows:1,dontBreakRows:true,widths,body},layout:{hLineWidth:()=>0,vLineWidth:()=>0,paddingLeft:()=>4,paddingRight:()=>4,paddingTop:()=>4,paddingBottom:()=>4},margin:[0,4,0,8]};
  return trs.length<=6?{stack:[result],unbreakable:true}:result;
}
function makeDefinition(report,logo,options){
  const annex=!!options.annex,code=options.code||"SrScint",title=annex?"Kalkulu-eranskina":"Txosten teknikoa",content=[],typography=options.typography||null,txt=textFactory(typography),sans=typography?"EHUSans":"Roboto",serif=typography?"EHUSansLight":"Roboto",rendered=options.rendered||new Map();let eqNumber=0;
  const h2=report.querySelector("h2"),state=report.querySelector(".docState"),meta=Array.from(report.querySelectorAll(".docMeta div"));
  content.push(txt(textOf(h2),{fontSize:18,bold:true,margin:[0,0,0,5]}),txt(textOf(state),{font:serif,fontSize:10,color:MUTED,margin:[0,0,0,12]}));
  const metaCells=meta.filter(e=>!["Erregistroaren IDa","Saiakuntzaren kodea","Data"].includes(textOf(e.querySelector("span")))).map(e=>({stack:[txt(textOf(e.querySelector("span")),{font:serif,fontSize:9.5,color:MUTED}),txt(textOf(e.querySelector("b")),{fontSize:11,bold:true})],margin:[0,0,0,5]}));
  for(let j=0;j<metaCells.length;j+=3){let columns=metaCells.slice(j,j+3);while(columns.length<3)columns.push({text:""});content.push({columns,columnGap:14,margin:[0,0,0,4]});}
  function node(el){
    if(el.tagName==="TABLE")return tableNode(el,annex,txt,typography);
    if(el.classList.contains("docCalc")){
      const label=textOf(el.querySelector("b")),expr=el.querySelector(".expression"),sub=textOf(el.querySelector(".substitution")),m=expr?.querySelector("math");
      const pair=rendered.get(textOf(expr)+"\n"+sub),number=++eqNumber;
      const equation=pair?.symbolic||txt(expr?.getAttribute("data-equation")||textOf(expr),{fontSize:11,alignment:"center",margin:[0,5,0,5]});
      const numeric=pair?.numeric||txt(sub,{fontSize:10,alignment:"center",margin:[0,5,0,5]});
      return {stack:[{columns:[txt(label,{bold:true,fontSize:10.4}),txt("("+number+")",{fontSize:9,color:MUTED,alignment:"right",width:36})]},equation,numeric],unbreakable:true,margin:[0,5,0,12]};
    }
    if(el.classList.contains("docResultStatement"))return txt(textOf(el),{bold:true,fontSize:10,margin:[0,4,0,4]});
    return txt(textOf(el),{font:serif,fontSize:10.6,margin:[0,2,0,5],lineHeight:1.24});
  }
  for(const section of report.querySelectorAll(".docBlock")){
    const kids=Array.from(section.children),heading=kids.shift();
    const label=textOf(heading),items=kids.map(node).filter(Boolean);
    if(!items.length)continue;
    const hd={columns:[{canvas:[{type:"rect",x:0,y:0,w:2.5,h:17,color:GREEN,lineWidth:0}],width:5},txt(label,{fontSize:12,bold:true,margin:[2,0,0,0]})],margin:[0,13,0,6],headlineLevel:1};
    // A heading is kept with its first real item; longer tables paginate with repeated headers.
    const short=items.length===1&&(kids[0]?.tagName!=="TABLE"||kids[0].querySelectorAll("tr").length<=6);
    if(short)content.push({stack:[hd,items[0]],unbreakable:true});
    else{content.push(hd,...items);}
  }
  const header=(page)=>({margin:[M,16,M,0],stack:[{columns:[{svg:logo,width:41,height:41,margin:[0,0,10,0]},{stack:[txt("SrScint · GrAL",{fontSize:11.5,bold:true}),txt("Estrontzio erradioaktiboaren determinazioa",{font:serif,fontSize:8.5,color:MUTED})],margin:[0,4,0,0]},{stack:[txt(code,{fontSize:9,bold:true,alignment:"right"}),txt((options.date||"—")+" · v1.5.1",{fontSize:7.7,color:MUTED,alignment:"right"})],width:170,margin:[0,4,0,0]}]},{canvas:[{type:"line",x1:0,y1:1,x2:CW,y2:1,lineWidth:2,lineColor:GREEN}]}]});
  const footer=(page,pages)=>({margin:[M,0,M,17],stack:[{canvas:[{type:"line",x1:0,y1:0,x2:CW,y2:0,lineWidth:1,lineColor:GREEN}]},{columns:[txt(code,{font:serif,fontSize:8.2,color:MUTED}),txt(title+" · "+page+" / "+pages,{font:serif,fontSize:8.2,color:MUTED,alignment:"right"})],margin:[0,5,0,0]}]});
  return {pageSize:"A4",pageMargins:[M,77,M,50],defaultStyle:{font:sans,fontSize:10.3,color:INK,lineHeight:1.18},header,footer,content,info:{title:code+" · "+title,author:options.author||"SrScint",subject:"GrAL · "+title,creator:"SrScint 1.5.1"},pageBreakBefore:(current,following)=>current.headlineLevel===1&&following.length===0};
}
async function download(report,options){
  if(!report?.querySelector(".docBlock"))throw new Error("Txostena ez dago prest.");
  const snapshot=report.cloneNode(true);
  await ready();
  let response=await fetch("ehu-logo.svg",{credentials:"same-origin"});if(!response.ok)throw new Error("EHU logoa ezin izan da kargatu.");
  let logo=await response.text();logo=logo.slice(logo.indexOf("<svg"));if(!logo.startsWith("<svg"))throw new Error("EHU logoaren formatua ez da zuzena.");
  await window.SrEHUFonts?.ready();const typography=window.SrEHUFonts?.pdfConfig()||null;
  const baseFonts={Roboto:{normal:"Roboto-Regular.ttf",bold:"Roboto-Medium.ttf",italics:"Roboto-Italic.ttf",bolditalics:"Roboto-MediumItalic.ttf"}};
  // pdfmake 0.2.20 replaces, rather than merges, the global VFS. Supply a complete per-document configuration.
  const baseVfs=window.vfs;if(!baseVfs?.["Roboto-Regular.ttf"])throw new Error("PDFko ordezko letra-tipoak ezin izan dira kargatu.");
  const fonts={...baseFonts,...(typography?.fonts||{})},vfs={...baseVfs,...(typography?.vfs||{})};
  const rendered=options.annex?await window.SrScintMath.prepare(snapshot):new Map();
  let dd=makeDefinition(snapshot,logo,{...options,typography,rendered});
  let name=(options.code||"SrScint").replace(/[\\/:*?"<>|]+/g,"_")+"_"+(options.annex?"Kalkulu-eranskina":"Txostena")+".pdf";
  // Wait for PDF generation before announcing a download. No browser print dialogue.
  const blob=await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(new Error('PDF sorrera ez da osatu.')),30000);try{window.pdfMake.createPdf(dd,undefined,fonts,vfs).getBlob(b=>{clearTimeout(timeout);resolve(b)});}catch(e){clearTimeout(timeout);reject(e);}});
  if(!(blob instanceof Blob)||blob.size<100)throw new Error("PDF fitxategia ez da sortu.");
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);return {typography:typography?"EHU":"Roboto"};
}
window.SrScintPDF={download,makeDefinition};
})();