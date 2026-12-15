/* Scientific report formulas: TeX -> MathJax SVG, entirely local. */
(function(){
"use strict";
let loading;
const texMap={"α":"\\alpha","β":"\\beta","ε":"\\varepsilon","ω":"\\omega","λ":"\\lambda","ρ":"\\rho","Σ":"\\sum","∑":"\\sum","−":"-","·":"\\cdot ","×":"\\times ","≤":"\\leq ","≥":"\\geq ","±":"\\pm ","∞":"\\infty ","²":"^{2}","³":"^{3}","⁻":"-","—":"\\text{—}"};
const esc=s=>String(s).replace(/[\\{}%$&#_^~]/g,c=>({"\\":"\\textbackslash{}","{":"\\{","}":"\\}","%":"\\%","$":"\\$","&":"\\&","#":"\\#","_":"\\_","^":"\\textasciicircum{}","~":"\\textasciitilde{}"})[c]);
const atom=s=>Array.from(s).map(c=>texMap[c]||(/[A-Za-z0-9.,=+()\/[\] :;<>-]/.test(c)?c===","?"{,}":c:esc(c))).join("");
function mathML(el){
 const kids=Array.from(el.children),name=el.localName.toLowerCase(),a=()=>kids.map(mathML).join(" ");
 if(name==="mi")return el.textContent.length===1?atom(el.textContent):"\\mathrm{"+esc(el.textContent)+"}";
 if(name==="mn"||name==="mo")return atom(el.textContent);
 if(name==="mtext")return "\\text{"+esc(el.textContent)+"}";
 if(name==="mfrac")return "\\frac{"+mathML(kids[0])+"}{"+mathML(kids[1])+"}";
 if(name==="msqrt")return "\\sqrt{"+a()+"}";
 if(name==="msub"||name==="msup")return "{"+mathML(kids[0])+"}"+(name==="msub"?"_":"^")+"{"+mathML(kids[1])+"}";
 if(name==="mover")return "\\overline{"+mathML(kids[0])+"}";
 return a();
}
function enclosed(s){if(!["(","["].includes(s[0])||s.at(-1)!==(s[0]==="("?")":"]"))return false;let d=0;for(let i=0;i<s.length;i++){if("([".includes(s[i]))d++;if(")]".includes(s[i]))d--;if(d===0&&i!==s.length-1)return false;if(d<0)return false}return d===0}
function split(s,ops){let d=0,last=0,a=[];for(let i=0;i<s.length;i++){const c=s[i];if(c==="("||c==="[")d++;else if(c===")"||c==="]")d--;else if(d===0&&ops.includes(c)&&i>0&&!(c==="-"||c==="+")||false){a.push(s.slice(last,i).trim(),c);last=i+1;}else if(d===0&&ops.includes(c)&&i>0&&"+-".includes(c)&&!/[eE]/.test(s[i-1])&&!/[=+*/·(]/.test(s.slice(0,i).trim().at(-1)||"")){a.push(s.slice(last,i).trim(),c);last=i+1;}}if(!a.length)return null;a.push(s.slice(last).trim());return a}
const sub={"ᵦ":"B","ᵥ":"w","ᵤ":"U","ₐ":"a","ₜ":"t","ₓ":"x","ₗ":"l","ᵢ":"i","₀":"0","₁":"1","₂":"2","₃":"3","₄":"4","₅":"5","₆":"6","₇":"7","₈":"8","₉":"9"};
function numerical(s,level=0){
 s=String(s).trim();if(!s||level>40)return "\\text{"+esc(s)+"}";
 let arr;
 // Preserve precedence; division of two top-level operands becomes a genuine fraction.
 for(const ops of ["=;","+-−","·×","/"]){arr=split(s,ops);if(!arr)continue;
   if(ops==="/"&&arr.length===3)return "\\frac{"+numerical(arr[0],level+1)+"}{"+numerical(arr[2],level+1)+"}";
   return arr.map((p,j)=>j%2?atom(p):numerical(p,level+1)).join(" ");
 }
 if(s.startsWith("√")){let z=s.slice(1).trim();if(enclosed(z))z=z.slice(1,-1);return "\\sqrt{"+numerical(z,level+1)+"}"}
 if(s.endsWith("²")||s.endsWith("³"))return "{"+numerical(s.slice(0,-1),level+1)+"}^{"+(s.endsWith("²")?"2":"3")+"}";
 if(enclosed(s))return "\\left"+s[0]+numerical(s.slice(1,-1),level+1)+"\\right"+s.at(-1);
 let match=s.match(/^([+-]?\d+(?:[.,]\d+)?)(?:[eE]([+-]?\d+))?(\s+.+)?$/);
 if(match){let result=atom(match[1]);if(match[2])result+="\\cdot 10^{"+Number(match[2])+"}";if(match[3])result+="\\;\\text{"+esc(match[3].trim())+"}";return result;}
 if(/^exp\(.+\)$/.test(s))return "e^{"+numerical(s.slice(4,-1),level+1)+"}";
 if(/^[-\d.,eE]+$/.test(s))return atom(s);
 let parts=s.match(/^([A-Za-zαβεωλρ])([ᵦᵥᵤₐₜₓₗᵢ₀₁₂₃₄₅₆₇₈₉]+)$/);
 if(parts)return atom(parts[1])+"_{"+Array.from(parts[2],c=>sub[c]).join("")+"}";
 if(s==="B̄")return "\\overline{B}";
 if(s==="u(D)/D"||s==="u(ε)"||s==="u(R)")return atom(s);
 if(/^[A-Za-zαβεωλρΣ∑0-9.,() \-]+$/.test(s))return atom(s);
 return "\\text{"+esc(s)+"}";
}
function load(){
 if(!loading)loading=(async()=>{
   if(!window.MathJax?.tex2svgPromise){
    window.MathJax={startup:{typeset:false},svg:{fontCache:"none"},tex:{packages:{"[+]":["ams"]}},options:{enableMenu:false}};
    await new Promise((resolve,reject)=>{const a=document.createElement("script");a.src="vendor/mathjax-3.2.2-tex-svg.js";a.onload=resolve;a.onerror=()=>{a.remove();reject(Error("MathJax ezin izan da kargatu."));};document.head.append(a)});
   }
   await window.MathJax.startup.promise;if(typeof window.MathJax.tex2svgPromise!=="function")throw Error("LaTeX motorra ez dago erabilgarri.");
   return window.MathJax;
 })().catch(e=>{loading=null;throw e;});
 return loading;
}
async function render(engine,tex,max=465,size=12){
 const wrapper=await engine.tex2svgPromise(tex,{display:true});if(wrapper.querySelector("[data-mml-node='merror']"))return null;
 const original=wrapper.querySelector("svg");if(!original)return null;
 const vb=original.getAttribute("viewBox")?.trim().split(/\s+/).map(Number);
 if(!vb||vb.length!==4||!vb.every(Number.isFinite)||vb[2]<=0||vb[3]<=0)return null;
 const width=vb[2]/1000*size,height=vb[3]/1000*size,scale=Math.min(1,max/width);
 if(scale<.75)return null;
 const svg=original.cloneNode(true);svg.removeAttribute("style");svg.setAttribute("width",String(width*scale));svg.setAttribute("height",String(height*scale));svg.setAttribute("xmlns","http://www.w3.org/2000/svg");
 return {svg:svg.outerHTML.replaceAll("currentColor","#171916"),width:width*scale,height:height*scale,alignment:"center",margin:[0,5,0,5]};
}
async function prepare(report){
 const engine=await load(),map=new Map();
 for(const el of report.querySelectorAll(".docCalc")){
  const expr=el.querySelector(".expression"),m=expr?.querySelector("math"),sub=el.querySelector(".substitution")?.textContent?.trim()||"";
  const key=expr?.textContent?.trim()||"";
  let tex=m?mathML(m):numerical(key);
  let symbolic=await render(engine,tex,465,13);
  let numeric=null;
  if(sub&&!/—|kalkulatu gabe/.test(sub)){
    let ntex=numerical(sub);
    numeric=await render(engine,ntex,465,11.5);
    if(!numeric){
      const parts=split(sub,"=");
      if(parts&&parts.length>=3){
       const left=parts.slice(0,-2).join(" "),right=parts.at(-1);
       const l=await render(engine,numerical(left),465,11),r=await render(engine,"="+numerical(right),465,12);
       if(l&&r)numeric={stack:[l,r]};
      }
    }
  }
  map.set(key+"\n"+sub,{symbolic,numeric,tex});
 }
 return map;
}
window.SrScintMath={prepare,mathML,numerical,load};
})();