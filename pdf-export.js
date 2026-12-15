/* SrScint PDF export. pdfmake 0.2.20 and Roboto are served locally. */
(function(){
"use strict";
const W=595.28,H=841.89,M=56.69,CW=W-2*M,INK="#171916",MUTED="#656861",GREEN="#5FD790",LINE="#D5D4CE",PAPER="#EEECE9";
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
function formulaRenderer(){
  const ctx=document.createElement("canvas").getContext("2d");
  const glyph=(v,size,italic=false)=>{v=String(v).replaceAll("\u0304","\u00AF");ctx.font=(italic?"italic ":"")+size+"px Arial";let width=Math.max(1,ctx.measureText(v).width*1.08);return {w:width,a:size*.84,d:size*.27,draw:(x,y)=>'<text x="'+x+'" y="'+y+'" font-family="Roboto" font-size="'+size+'"'+(italic?' font-style="italic"':'')+' fill="'+INK+'">'+xml(v)+'</text>'};};
  const line=(x1,y1,x2,y2)=>'<path d="M'+x1+' '+y1+' L'+x2+' '+y2+'" fill="none" stroke="'+INK+'" stroke-width=".65"/>';
  function seq(parts,gap=1.6){if(!parts.length)return glyph("",10);const a=Math.max(...parts.map(p=>p.a)),d=Math.max(...parts.map(p=>p.d)),w=parts.reduce((s,p)=>s+p.w,0)+gap*(parts.length-1);return {w,a,d,draw:(x,y)=>{let b=x;return parts.map(p=>{let s=p.draw(b,y);b+=p.w+gap;return s;}).join("");}};}
  function fraction(n,d,s){let w=Math.max(n.w,d.w)+5,a=n.a+n.d+4,dn=d.a+d.d+4;return{w,a,d:dn,draw:(x,y)=>n.draw(x+(w-n.w)/2,y-3-n.d)+line(x,y,x+w,y)+d.draw(x+(w-d.w)/2,y+3+d.a)};}
  function root(p,s){const left=9,a=p.a+4,d=p.d+1,w=p.w+left+2;return{w,a,d,draw:(x,y)=>'<path d="M'+x+' '+(y-2)+' l3 2 l3 '+(p.d+1)+' L'+(x+left)+' '+(y-p.a-2)+' H'+(x+w)+'" fill="none" stroke="'+INK+'" stroke-width=".8"/>'+p.draw(x+left+1,y)};}
  function script(b,p,up){const y=up?-b.a*.64:b.d+2;return{w:b.w+p.w+1,a:Math.max(b.a,p.a-y),d:Math.max(b.d,p.d+y),draw:(x,z)=>b.draw(x,z)+p.draw(x+b.w,z+y)};}
  const over=b=>({w:b.w,a:b.a+3,d:b.d,draw:(x,y)=>b.draw(x,y)+line(x,y-b.a-1,x+b.w,y-b.a-1)});
  function math(el,size=11){const name=el.localName.toLowerCase(),kids=Array.from(el.children);
    if(["mi","mn","mo","mtext"].includes(name))return glyph(el.textContent,size,name==="mi"&&el.textContent.length===1);
    if(name==="mfrac"&&kids.length===2)return fraction(math(kids[0],size*.9),math(kids[1],size*.9),size);
    if(name==="msqrt")return root(seq(kids.map(k=>math(k,size))),size);
    if((name==="msub"||name==="msup")&&kids.length===2)return script(math(kids[0],size),math(kids[1],size*.72),name==="msup");
    if(name==="mover"&&kids.length===2)return over(math(kids[0],size));
    return seq(kids.length?kids.map(k=>math(k,size)):[glyph(el.textContent,size)]);
  }
  // Numerical substitutions contain only controlled expression strings. Convert their
  // top-level fractions, sums, powers and radicals without evaluating the expression.
  function balance(s){let depth=0;for(let i=0;i<s.length;i++){if("([".includes(s[i]))depth++;if(")]".includes(s[i]))depth--;if(depth===0&&i!==s.length-1)return false;if(depth<0)return false;}return depth===0;}
  function splitTop(s,ops){let depth=0,last=0,parts=[];for(let i=0;i<s.length;i++){const c=s[i];if(c==="("||c==="[")depth++;else if(c===")"||c==="]")depth--;else if(depth===0&&ops.includes(c)&&i>0){parts.push(s.slice(last,i).trim(),c);last=i+1;}}if(!parts.length)return null;parts.push(s.slice(last).trim());return parts;}
  function numerical(s,size=9.5,level=0){s=s.trim();if(level>20||!s)return glyph(s,size);let parts;
    for(const ops of ["=;","+-−","·×","/"]){parts=splitTop(s,ops);if(parts){if(ops==="/"&&parts.length===3)return fraction(numerical(parts[0],size*.92,level+1),numerical(parts[2],size*.92,level+1),size);return seq(parts.map((p,j)=>j%2?glyph(p,size):numerical(p,size,level+1)),2);}}
    if(s.startsWith("√")&&s.length>1){let z=s.slice(1).trim();if((z.startsWith("(")&&z.endsWith(")")||z.startsWith("[")&&z.endsWith("]"))&&balance(z))z=z.slice(1,-1);return root(numerical(z,size,level+1),size);}
    if(s.endsWith("²"))return script(numerical(s.slice(0,-1),size,level+1),glyph("2",size*.72),true);
    if((s.startsWith("(")&&s.endsWith(")")||s.startsWith("[")&&s.endsWith("]"))&&balance(s))return seq([glyph(s[0],size),numerical(s.slice(1,-1),size,level+1),glyph(s.at(-1),size)],1);
    return glyph(s.replaceAll("ᵦ","_B").replaceAll("ᵥ","_w").replaceAll("ᵢ","_i").replaceAll("ₐ","_a").replaceAll("ₜ","t").replaceAll("ₓ","x").replaceAll("ₗ","l"),size);
  }
  function svg(p,max,minimum=.68){const scale=Math.min(1,max/(p.w+6));if(scale<minimum)return null;let width=(p.w+6),height=p.a+p.d+5;return {svg:'<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'">'+p.draw(3,p.a+2)+'</svg>',width:width*scale,height:height*scale,alignment:"center",margin:[0,1,0,1]};}
  return {symbolic:(el,max)=>svg(math(el),max),numeric:(s,max)=>!s||/[0-9][eE][+-]?\d|—|kalkulatu gabe/.test(s)?null:svg(numerical(s),max,.83)};
}
function tableNode(el,annex,txt){
  const trs=Array.from(el.querySelectorAll("tr"));if(!trs.length)return null;
  const header=Array.from(trs[0].children).map(textOf),n=header.length;
  const widths=n===5?[33,96,"*","*","*"]:n===4?(header[1]==="Ikurra"?["*",54,79,53]:["*",79,79,49]):n===3?["*",105,65]:[126,"*"];
  const body=trs.map((tr,j)=>Array.from(tr.children).map((cell,k)=>{
    const a=cell.classList.contains("numCell")?"right":(header[k]==="Unitatea"?"left":"left");
    return txt(textOf(cell),{alignment:a,bold:j===0||tr.classList.contains("emphasis"),fontSize:j===0?8.4:annex?8.8:8.4,color:INK,fillColor:j===0?PAPER:undefined});
  }));
  const result={table:{headerRows:1,keepWithHeaderRows:1,dontBreakRows:true,widths,body},layout:{hLineWidth:(i,node)=>i===0||i===node.table.body.length?0.65:0.35,vLineWidth:()=>0,hLineColor:()=>LINE,paddingLeft:()=>4,paddingRight:()=>4,paddingTop:()=>annex?1.8:1.3,paddingBottom:()=>annex?1.8:1.3},margin:[0,1,0,2]};
  return trs.length<=6?{stack:[result],unbreakable:true}:result;
}
function makeDefinition(report,logo,options){
  const annex=!!options.annex,code=options.code||"SrScint",title=annex?"Kalkulu-eranskina":"Txosten teknikoa",math=formulaRenderer(),content=[],typography=options.typography||null,txt=textFactory(typography),sans=typography?"EHUSans":"Roboto",serif=typography?"EHUSerif":"Roboto";
  const h2=report.querySelector("h2"),state=report.querySelector(".docState"),meta=Array.from(report.querySelectorAll(".docMeta div"));
  content.push(txt(textOf(h2),{fontSize:annex?16:15,bold:true,margin:[0,0,0,2]}),txt(textOf(state),{fontSize:8.5,color:MUTED,margin:[0,0,0,4]}));
  const metaCells=meta.filter(e=>!["Erregistroaren IDa","Saiakuntzaren kodea","Data"].includes(textOf(e.querySelector("span")))).map(e=>({stack:[txt(textOf(e.querySelector("span")),{fontSize:8,color:MUTED}),txt(textOf(e.querySelector("b")),{fontSize:9.5,bold:true})],margin:[0,0,0,2]}));
  for(let j=0;j<metaCells.length;j+=3){let columns=metaCells.slice(j,j+3);while(columns.length<3)columns.push({text:""});content.push({columns,columnGap:10,margin:[0,0,0,2]});}
  function node(el){
    if(el.tagName==="TABLE")return tableNode(el,annex,txt);
    if(el.classList.contains("docCalc")){
      const label=textOf(el.querySelector("b")),expr=el.querySelector(".expression"),sub=textOf(el.querySelector(".substitution")),m=expr?.querySelector("math");
      let equation=m?math.symbolic(m,CW-12):null;
      if(!equation)equation=math.numeric(textOf(expr),CW-12)||txt(textOf(expr),{fontSize:10,alignment:"center",margin:[0,3,0,3]});
      let numeric=math.numeric(sub,CW-12)||txt(sub,{fontSize:9,margin:[0,1,0,0]});
      const together=equation.svg&&numeric.svg&&equation.width+numeric.width+12<=CW;
      const formulas=together?[{columns:[{...equation,alignment:'left'},{...numeric,alignment:'left'}],columnGap:12}]:[equation,numeric];
      return {stack:[txt(label,{bold:true,fontSize:9,margin:[0,0,0,0]}),...formulas],unbreakable:true,margin:[0,1,0,3]};
    }
    if(el.classList.contains("docResultStatement"))return txt(textOf(el),{bold:true,fontSize:10,margin:[0,4,0,4]});
    return txt(textOf(el),{font:serif,fontSize:annex?9.5:8.7,margin:[0,.5,0,1],lineHeight:1.08});
  }
  for(const section of report.querySelectorAll(".docBlock")){
    const kids=Array.from(section.children),heading=kids.shift();
    const label=textOf(heading),items=kids.map(node).filter(Boolean);
    if(!items.length)continue;
    const hd=txt(label,{fontSize:10.2,bold:true,margin:[0,annex?4:3,0,2],headlineLevel:1});
    // A heading is kept with its first real item; longer tables paginate with repeated headers.
    const short=items.length===1&&(kids[0]?.tagName!=="TABLE"||kids[0].querySelectorAll("tr").length<=6);
    if(short)content.push({stack:[hd,items[0]],unbreakable:true});
    else{content.push(hd,...items);}
  }
  const header=(page)=>({margin:[M,16,M,0],stack:[{columns:[{svg:logo,width:33,height:33,margin:[0,0,8,0]},{stack:[txt("SrScint · GrAL",{fontSize:10.5,bold:true}),txt("Estrontzio erradioaktiboaren determinazioa",{fontSize:7.7,color:MUTED})],margin:[0,4,0,0]},{stack:[txt(code,{fontSize:9,bold:true,alignment:"right"}),txt((options.date||"—")+" · v1.2",{fontSize:7.7,color:MUTED,alignment:"right"})],width:170,margin:[0,4,0,0]}]},{canvas:[{type:"line",x1:0,y1:1,x2:CW,y2:1,lineWidth:2,lineColor:GREEN}]}]});
  const footer=(page,pages)=>({margin:[M,0,M,17],stack:[{canvas:[{type:"line",x1:0,y1:0,x2:CW,y2:0,lineWidth:1,lineColor:GREEN}]},{columns:[txt(code,{fontSize:7.6,color:MUTED}),txt(title+" · "+page+" / "+pages,{fontSize:7.6,color:MUTED,alignment:"right"})],margin:[0,5,0,0]}]});
  return {pageSize:"A4",pageMargins:[M,64,M,44],defaultStyle:{font:sans,fontSize:annex?9.5:9,color:INK,lineHeight:1.08},header,footer,content,info:{title:code+" · "+title,author:options.author||"SrScint",subject:"GrAL · "+title,creator:"SrScint 1.2"},pageBreakBefore:(current,following)=>current.headlineLevel===1&&following.length===0};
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
  let dd=makeDefinition(snapshot,logo,{...options,typography});
  let name=(options.code||"SrScint").replace(/[\\/:*?"<>|]+/g,"_")+"_"+(options.annex?"Kalkulu-eranskina":"Txostena")+".pdf";
  // Wait for PDF generation before announcing a download. No browser print dialogue.
  const blob=await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(new Error('PDF sorrera ez da osatu.')),30000);try{window.pdfMake.createPdf(dd,undefined,fonts,vfs).getBlob(b=>{clearTimeout(timeout);resolve(b)});}catch(e){clearTimeout(timeout);reject(e);}});
  if(!(blob instanceof Blob)||blob.size<100)throw new Error("PDF fitxategia ez da sortu.");
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);return {typography:typography?"EHU":"Roboto"};
}
window.SrScintPDF={download,makeDefinition};
})();