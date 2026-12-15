/* SrScint workspace UI; calculation and database code remain in index.html. */
(function(){
"use strict";
let issues=[],stages=[],showMissing=false,records=[],loadState="idle",request=0;
const DRAFT_KEY="srscint.localDraft.v1";let draftReady=false,detailCache=new Map(),detailPending=new Map(),generation=0,sourceRequest=0,detailsState="idle",detailsError=0;
function draftNotice(message){$("draftStatus").textContent=message}
function clearDraft(){try{localStorage.removeItem(DRAFT_KEY);draftNotice("")}catch{draftNotice("Tokiko zirriborroa ezin izan da kendu.")}}
function persistDraft(){
 if(!draftReady)return;
 if(stored){clearDraft();return}
 if(!hasEdits()&&!recordId){clearDraft();return}
 try{const d={schema:1,id:recordId,inputs:inputs(),pending:savePending,savedAt:new Date().toISOString()};localStorage.setItem(DRAFT_KEY,JSON.stringify(d));draftNotice("Zirriborroa gailu honetan gordeta · ez datu-basean.")}
 catch{draftNotice("Ezin da tokiko zirriborroa gorde. Gorde datu-basean edo esportatu datuak.")}
}
function recoverDraft(){
 try{const raw=localStorage.getItem(DRAFT_KEY);if(!raw)return;const d=JSON.parse(raw);if(d.schema!==1||!d.inputs||!Object.hasOwn(typeDefs,d.inputs.trialType))throw Error("formatua");restoreRecord({id:d.id||null,inputs:d.inputs,results:{}});stored=false;savePending=d.pending?.id&&d.pending?.signature?d.pending:null;showMissing=false;draftNotice("Tokiko zirriborroa berreskuratuta · ez datu-basean.")}
 catch{draftNotice("Tokiko zirriborroa ezin izan da berreskuratu.")}
}
function invalidateDetails(){generation++;sourceRequest++;detailCache.clear();detailPending.clear();}
async function detail(id){
 if(detailCache.has(id))return detailCache.get(id);
 if(detailPending.has(id))return detailPending.get(id);
 const g=generation,p=api("get",{id}).then(d=>{if(g!==generation)throw Error("Konexioa aldatu da.");const rec=d.record;if(!rec||rec.id!==id||!rec.inputs)throw Error("Erregistro osatugabea.");detailCache.set(id,rec);return rec}).finally(()=>{if(detailPending.get(id)===p)detailPending.delete(id)});
 detailPending.set(id,p);return p;
}
async function hydrate(rows){let next=0,failed=0;await Promise.all(Array.from({length:Math.min(3,rows.length)},async()=>{while(next<rows.length){let r=rows[next++];try{await detail(r.id)}catch{failed++}}}));return failed;}
async function readAnalysisRecords(){if(!key)throw Error("Konektatu datu-basera.");const g=generation,data=await api("list");if(g!==generation)throw Error("Konexioa aldatu da.");const rows=data.records||[],failed=await hydrate(rows);if(g!==generation)throw Error("Konexioa aldatu da.");return {records:rows.map(r=>{const rec=detailCache.get(r.id);return rec?{...rec,...(!Object.prototype.hasOwnProperty.call(rec,"parent")&&Object.prototype.hasOwnProperty.call(r,"parent")?{parent:r.parent}:{}),savedAt:r.savedAt||rec.savedAt||""}:null}).filter(Boolean),failed};}
function typeOf(row){const rec=detailCache.get(row.id);return rec?inferType(rec):""}
function typeLabel(t){return typeDefs[t]||"Mota zehaztu gabe"}
function resultText(rec,target){
 const a=rec.results||{},i=rec.inputs||{},f=n=>Number.isFinite(n)?Number(n.toPrecision(4)).toString().replace(".",","):"—";
 if(target==="blankRef")return "V1 "+f(a.b1)+" · V2 "+f(a.b2)+" cpm";
 if(target==="calRef")return i.ei+"Sr · V"+i.ev+" · ε "+f(a.E*100)+" %";
 return "R "+f(a.R*100)+" %";
}
function compatible(rec,target){
 const t=inferType(rec),a=rec.results||{},i=rec.inputs||{};
 if(target==="blankRef")return ["blank","full"].includes(t)&&Number.isFinite(a.b1)&&Number.isFinite(a.b2)&&a.tb>0;
 if(target==="calRef")return ["calibration","full"].includes(t)&&Number.isFinite(a.E)&&a.E>0&&a.E<=1&&["89","90"].includes(i.ei)&&["1","2"].includes(i.ev);
 return ["recovery","full"].includes(t)&&Number.isFinite(a.R)&&a.R>0&&a.R<=1;
}
async function refreshSources(){
 const n=++sourceRequest,targets=({blank:[],recovery:[],simulation:["blankRef"],calibration:["blankRef","calRRef"],sample:["blankRef","sampleRRef","calRef"],full:["blankRef","calRRef","sampleRRef","calRef"]})[kind()]||[];if(!targets.length)return;
 if(!key){for(const k of targets)$(k+"Select").replaceChildren(new Option("Konektatu datu-basera",""));return}
 try{
 const data=await api("list");if(n!==sourceRequest)return;
 const rows=sort((data.records||[]).filter(r=>r.id!==recordId));
 const failed=await hydrate(rows);if(n!==sourceRequest)return;
 for(const k of targets){const el=$(k+"Select"),old=el.value;
 el.replaceChildren(new Option(failed?"Hautatu erregistroa… (batzuk ezin eskuratu)":"Hautatu erregistro bateragarria…",""));
 const candidates=rows.filter(r=>detailCache.has(r.id)&&compatible(detailCache.get(r.id),k));
 for(const row of candidates){const rec=detailCache.get(row.id),i=rec.inputs,match=k==="calRef"&&(i.ei!==$("li").value||i.ev!==$("lv").value);el.add(new Option([i.sample||row.sample||"—",i.date||row.date,resultText(rec,k),match?"Beste isotopo/tarte bat":""].filter(Boolean).join(" · "),row.id))}
 if([...el.options].some(o=>o.value===old))el.value=old;
 if(!candidates.length)el.options[0].textContent=failed?"Ez dago egiaztatutako erregistrorik":"Ez dago erregistro bateragarririk";
 }
 }catch(e){if(n===sourceRequest&&kind()!=="blank"&&kind()!=="recovery")msg("Ezin izan dira lotzeko erregistroak eskuratu: "+e.message)}
}

const TYPES=[["blank","Hondoaren karakterizazioa","Zuria","experimental","activity"],["recovery","Errendimendu kimikoa","AAS bidezko masa-balantzea","experimental","flask"],["calibration","Detekzio-eraginkortasuna","Kalibrazioa","experimental","target"],["sample","Aktibitatearen determinazioa","Lagina","experimental","tube"],["simulation","Simulazioa","Erabaki-atalasea eta detekzio-muga","simulation","calculator"],["full","Saiakuntza osoa","Kalkulu-prozesu integratua","integrated","layers"]];
const ICONS={
 activity:'<path d="M2.5 12h4.2l3-7.5 4.6 15 3-7.5h5.2"/>',
 flask:'<path d="M9 3h6M10 3v7.5l-5.8 8.8A1.1 1.1 0 0 0 5.1 21h13.8a1.1 1.1 0 0 0 .9-1.7L14 10.5V3M7 15h10"/>',
 target:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".7"/>',
 tube:'<rect x="7.5" y="3" width="9" height="4" rx=".8"/><path d="M8.5 7v11a3 3 0 0 0 3 3h1a3 3 0 0 0 3-3V7M8.5 14h7"/>',
 calculator:'<rect x="5.5" y="2.5" width="13" height="19" rx="1.5"/><path d="M8.5 6h7v4h-7zM8.5 14h2m3 0h2m-7 4h2m3 0h2"/>',
 layers:'<path d="m12 3 9 4.5-9 4.5-9-4.5L12 3ZM3 12l9 4.5 9-4.5M3 16.5l9 4.5 9-4.5"/>',
 arrow:'<path d="M4.5 12h15m-5.5-5.5 5.5 5.5-5.5 5.5"/>',
 history:'<path d="M3 11a9 9 0 1 1 2.7 7.4M3 4v7h7M12 7v5l3 2"/>',
 copy:'<rect x="8" y="8" width="12" height="13" rx="1.5"/><path d="M16 8V4a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h3"/>',
 file:'<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5M8 13h8M8 17h6"/>'
};
function iconMarkup(name){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+(ICONS[name]||'')+'</svg>'}
function updateTrialIdentity(){const type=TYPES.find(t=>t[0]===kind())||TYPES[0],icon=$("trialIcon");if(!icon)return;if(icon.dataset.type!==type[0]){icon.dataset.type=type[0];icon.dataset.family=type[3];icon.innerHTML=iconMarkup(type[4]);}$("trialKindTitle").textContent=type[1];}

const text=(tag,value,className="")=>{const el=document.createElement(tag);el.className=className;el.textContent=value;return el};
const positive=x=>x>0,nonneg=x=>x>=0,pct=x=>x>0&&x<=100;
function validate(){
 const t=kind(),r=result,errors=[],steps=[],value=id=>$(id).value.trim();
 const add=(panel,id,message,level="error",missing=false)=>errors.push({panel,id,message,level,missing});
 const numeric=(p,id,test,message,time=false,required=true)=>{if(!value(id)){if(required)add(p,id,"Balioa falta da.","error",true);return !required}const x=time?timeMinutes(value(id)):v(id);if(!Number.isFinite(x)||!test(x)){add(p,id,message);return false}return true};
 const required=(p,id)=>{if(!value(id)){add(p,id,"Datu hau falta da.","error",true);return false}return true};
 const step=(id,label,fn,optional=false)=>{const n=errors.length,done=fn(),own=errors.slice(n).filter(e=>e.level==="error");steps.push({id,label,optional,state:own.some(e=>!e.missing)?"invalid":!done||own.length?"pending":"complete"})};
 step("identityPanel","Identifikazioa",()=>required("identityPanel","sample"));
 const tracer=t==="calibration"&&value("effMode")==="tracer";
 if(t!=="recovery")step("blankPanel","Hondoa",()=>{
   const p="blankPanel",used=[];for(let i=0;i<blankCount;i++)if([0,1,2,3].some(j=>value("b"+i+j)))used.push(i);
   if(!used.length){if(!tracer)add(p,"b00","Gutxienez neurketa bat behar da.","error",true);return false}
   for(const i of used){numeric(p,"b"+i+"0",positive,"Denbora positiboa behar da.",true);for(const j of [1,2])numeric(p,"b"+i+j,nonneg,"Zenbaketa-tasa ez-negatiboa behar da.");numeric(p,"b"+i+"3",nonneg,"SQP(E) ez-negatiboa behar da.",false,false)}
   if(r.bValid&&r.bN>1){let inv=used.reduce((z,i)=>z+1/timeMinutes(value("b"+i+"0")),0)/used.length;for(const j of [1,2]){let expected=Math.sqrt(r["b"+j]*inv),sd=r["bSD"+j];if(expected>0&&sd>2*expected)add(p,null,"V"+j+": s / Poisson ≈ "+(sd/expected).toFixed(1).replace(".",",")+". Sakabanaketa berrikusi (2ko erlazioa orientagarria da, ez onarpen-irizpidea).","warning")}}
   return r.bValid;
 },tracer);
 if(t==="recovery"||t==="full")step("recoveryPanel","Errendimendua",()=>{
   const p="recoveryPanel";for(const id of ["mass","rho"])numeric(p,id,positive,"Balio positiboa behar da.");for(const id of ["aliquot","c0","cb0"])numeric(p,id,nonneg,"Balio ez-negatiboa behar da.");numeric(p,"f0",x=>x>=1,"Diluzio-faktorea ≥ 1.");
   if(finite(v("mass"),v("aliquot"))&&v("mass")<=v("aliquot"))add(p,"aliquot","Alikuotak hasierako masa baino txikiagoa izan behar du.");
   if(finite(v("c0"),v("cb0"))&&v("c0")<v("cb0"))add(p,"c0","Kontzentrazioa AAS zuriarena baino txikiagoa da.");
   if(value("wasteStatus")!=="quantified"){add(p,"wasteStatus","Hondakina ez dago kuantifikatuta: R zehatza ez dago erabilgarri.","warning");return false}
   numeric(p,"vw",positive,"Bolumen positiboa behar da.");for(const id of ["cw","cbw"])numeric(p,id,nonneg,"Kontzentrazio ez-negatiboa behar da.");numeric(p,"fw",x=>x>=1,"Diluzio-faktorea ≥ 1.");
   if(finite(v("cw"),v("cbw"))&&v("cw")<v("cbw"))add(p,"cw","Kontzentrazioa AAS zuriarena baino txikiagoa da.");
   if(finite(r.m0,r.mw)&&r.mw>r.m0)add(p,"cw","Hondakineko Sr masa hasierakoa baino handiagoa da.");
   for(const id of ["uMass0","uMassW"])numeric(p,id,nonneg,"Ziurgabetasun ez-negatiboa behar da.",false,false);
   if(Number.isFinite(r.R)&&!Number.isFinite(r.uR))add(p,null,"R kalkulatuta, baina u(R) ez dago erabilgarri.","warning");
   return Number.isFinite(r.R);
 });
 if(t==="calibration"||t==="full")step("calibrationPanel","Kalibrazioa",()=>{
   const p="calibrationPanel",tr=value("effMode")==="tracer";numeric(p,"eg",nonneg,"Zenbaketa-tasa ez-negatiboa behar da.");numeric(p,"ea",positive,"Aktibitate positiboa behar da.");
   if(tr){numeric(p,"egBefore",nonneg,"Zenbaketa-tasa ez-negatiboa behar da.");if(finite(v("eg"),v("egBefore"))&&v("eg")<v("egBefore"))add(p,"eg","Gehikuntzaren ondorengo tasa aurrekoa baino txikiagoa da.")}
   else numeric(p,"er",pct,"R: 0 baino handiagoa eta gehienez 100 %.");
   if(!Number.isFinite(r.E)&&finite(v("eg"),v("ea"))&&v("ea")>0&&errors.every(e=>e.panel!==p||e.level!=="error")&&(tr||r.bValid))add(p,"eg","Eraginkortasuna ez da baliozkoa; berrikusi tasak, A eta R.");
   for(const id of ["egTime",...(tr?["beforeTime"]:[])])numeric(p,id,positive,"Denbora positiboa behar da.",true,false);
   for(const id of ["effUA",...(tr?[]:["effUR"])])numeric(p,id,nonneg,"Ziurgabetasun ez-negatiboa behar da.",false,false);
   if(Number.isFinite(r.E)&&!Number.isFinite(r.uE))add(p,null,"ε kalkulatuta, baina u(ε) falta da; berrikusi denborak eta ziurgabetasunak.","warning");
   return Number.isFinite(r.E);
 });
 function limits(p,sim){
   const f=sim?["blEff","blRec","blTime","blM","blUnit","blK","blUe","blUr","blUm","blDecay","blankDecayMode","blankDays","blIso"]:["le","lr","lt","lm","lu","lk","ure","urr","urm","dec","sampleDecayMode","sampleDays","li"];
   const [e,R,T,M,unit,k,ue,ur,um,dec,mode,days,isotope]=f;
   numeric(p,e,pct,"ε: 0 baino handiagoa eta gehienez 100 %.");numeric(p,R,pct,"R: 0 baino handiagoa eta gehienez 100 %.");numeric(p,T,positive,"Denbora positiboa behar da.",true);
   numeric(p,M,x=>x>0&&(value(unit)!=="Bq"||x===1),"M positiboa; Bq unitaterako M = 1.");numeric(p,k,positive,"k positiboa behar da.");
   for(const id of [ue,ur,um])numeric(p,id,nonneg,"Ziurgabetasun ez-negatiboa behar da.");
   if(value(mode)==="days"){required(p,isotope);numeric(p,days,nonneg,"Igarotako denbora ez-negatiboa behar da.")}else numeric(p,dec,nonneg,"λt ez-negatiboa behar da.");
   if([k,ue,ur,um].every(id=>Number.isFinite(v(id)))&&1-v(k)**2*(v(ue)**2+v(ur)**2+v(um)**2)/10000<=0)add(p,k,"1 − k²q² ≤ 0: ez dago LID finiturik.");
   if([ue,ur,um].some(id=>value(id)!==""&&v(id)===0))add(p,null,"Ziurgabetasun-ekarpen bat edo gehiago zero gisa sartu dira; hipotesia berrikusi.","warning");
   if(!sim){numeric(p,"lg",nonneg,"Zenbaketa-tasa ez-negatiboa behar da.");numeric(p,"sampleKu",positive,"Estaldura-faktorea positiboa behar da.");if(value("sampleBasis")==="assumed")add(p,null,"ε eta R suposatutako edo egiaztatu gabeko balioak dira.","warning");return finite(r.a,r.lc,r.lid,r.U)}
   return finite(r.blLc1,r.blLc2,r.blLid1,r.blLid2);
 }
 if(hasLimitEstimate())step("blankLimitsPanel","LC eta LID",()=>limits("blankLimitsPanel",true));
 if(t==="sample"||t==="full")step("samplePanel","Aktibitatea",()=>limits("samplePanel",false));
 return {issues:errors,stages:steps};
}
function goField(id){const el=$(id);if(!el)return;tab("work");const p=el.closest("details.panel");if(p)p.open=true;el.scrollIntoView({block:"center"});el.focus()}
function render(){
 updateTrialIdentity();({issues,stages}=validate());
 for(const id of fieldIds){const el=$(id),err=$("error-"+id);el.removeAttribute("aria-invalid");if(el.getAttribute("aria-describedby")==="error-"+id)el.removeAttribute("aria-describedby");if(err)err.remove();}
 const shown=new Set();for(const e of issues){if(e.level!=="error"||!e.id||e.missing&&!showMissing||shown.has(e.id))continue;shown.add(e.id);const el=$(e.id);el.setAttribute("aria-invalid","true");el.setAttribute("aria-describedby","error-"+e.id);const p=el.closest(".field")||el.parentElement;const span=text("small",e.message,"fieldError");span.id="error-"+e.id;p.append(span)}
 const req=stages.filter(s=>!s.optional),done=req.filter(s=>s.state==="complete").length;$("workflowCount").textContent=done+" / "+req.length+" osatuta";$("workflowProgress").style.width=(done/Math.max(1,req.length)*100)+"%";
 const box=$("workflowSteps");box.replaceChildren();for(const st of stages){const b=text("button",(st.state==="complete"?"✓ ":st.state==="invalid"?"! ":st.optional?"○ ":"· ")+st.label,"stepButton");b.type="button";b.dataset.state=st.state;b.onclick=()=>{showMissing=true;render();const p=$(st.id);if(p.tagName==="DETAILS")p.open=true;const e=issues.find(x=>x.panel===st.id&&x.level==="error"&&x.id);if(e)goField(e.id);else p.scrollIntoView({block:"start"});};box.append(b)}
 for(const st of stages){const p=$(st.id),summary=p.querySelector("summary");if(!summary)continue;let x=summary.querySelector(".stageStatus");if(!x){x=text("span","","stageStatus");summary.append(x)}x.textContent=st.state==="complete"?"Osatuta":st.state==="invalid"?"Berrikusi":st.optional?"Aukerakoa":"Osatu gabe";}
 const validation=$("validationSummary");validation.replaceChildren();const bad=issues.filter(x=>x.level==="error"&&!x.missing),missing=issues.filter(x=>x.level==="error"&&x.missing);
 if(bad.length||missing.length){const p=text("p",(bad.length?bad.length+" datu berrikusteko. ":"")+(missing.length?missing.length+" datu falta.":""),"validationLine");p.dataset.level="error";validation.append(p)}
 for(const e of [...bad,...issues.filter(x=>x.level==="warning"),...(showMissing?missing:[])].slice(0,8)){const p=text("div","","validationLine");p.dataset.level=e.level;if(e.id){const b=text("button",(document.querySelector('label[for="'+e.id+'"]')?.textContent||$(e.id).getAttribute("aria-label")||e.id)+": "+e.message);b.type="button";b.onclick=()=>goField(e.id);p.append(b)}else p.textContent=e.message;validation.append(p)}
 $("resumeTrial").hidden=!stored&&!hasEdits();
}
function reset(type="blank"){
 if(saving||linkBusy)return false;if(!stored&&hasEdits()&&!confirm("Gorde gabeko aldaketak eta tokiko zirriborroa baztertu?"))return false;clearDraft();
 for(const id of fieldIds)$(id).value=defaults[id];$("date").value=new Date().toLocaleDateString("sv-SE");$("trialType").value=type;recordId=null;stored=false;savePending=null;links={};legacyBlankEstimate=false;showMissing=false;setBlankCount(3);updatePanels(true);msg("");tab("work");calculate();return true;
}
function complete(){return stages.every(s=>(s.optional&&s.state!=="invalid")||s.state==="complete")}
function state(){return complete()?"complete":"incomplete"}
function beforeSave(){showMissing=true;render();return complete()||confirm("Saiakuntza osatu gabe dago edo datuak berrikusi behar dira. Osatu gabeko erregistro gisa gorde nahi duzu?")}
function sort(rows,mode="recent"){return [...rows].sort((a,b)=>{if(mode==="code")return String(a.sample||"").localeCompare(String(b.sample||""),"eu");const x=String(a.savedAt||a.date||""),y=String(b.savedAt||b.date||"");return mode==="oldest"?x.localeCompare(y):y.localeCompare(x)})}
function openRecord(id,copy=false){if(saving||linkBusy)return;if(!stored&&hasEdits()&&!confirm("Gorde gabeko aldaketak eta tokiko zirriborroa baztertu?"))return;const before=JSON.stringify(inputs()),parent=recordId;linkBusy=true;detail(id).then(rec=>{if(JSON.stringify(inputs())!==before||recordId!==parent)throw Error("Saiakuntza aldatu da; saiatu berriz.");clearDraft();restoreRecord(rec);showMissing=false;if(copy)prepareCopy();tab("work");calculate();if(copy)persistDraft();msg(copy?"Kopia berria · jatorrizko erregistroa ez da aldatu.":"Erregistroa irekita. Aldaketak bertsio berri gisa gordeko dira.")}).catch(e=>msg(e.message)).finally(()=>{linkBusy=false})}
function prepareCopy(){
 // Duplicate conditions, not experimental observations or a historical version identifier.
 const t=kind(),keepBlank=!!links.blankRef&&t!=="blank",oldCode=$("sample").value;
 recordId=null;stored=false;savePending=null;legacyBlankEstimate=false;
 $("sample").value="";$("date").value=new Date().toLocaleDateString("sv-SE");
 for(const id of ["notes","qFile","qSample","qDate","qCycle","qComment","eg","egBefore","lg","mass","aliquot","vw","c0","cw","uMass0","uMassW"])$(id).value=defaults[id];
 if(!keepBlank){for(let n=0;n<MAX_BLANK;n++)for(let j=0;j<4;j++)$("b"+n+j).value="";$("blankCode").value="";delete links.blankRef;setBlankCount(3)}
 // Calibration and recovery values linked to saved sources may be reused; manually entered values require re-entry.
 if(!links.calRef){$("le").value="";$("ure").value=""}
 if(!links.sampleRRef){$("lr").value="";$("urr").value=""}
 if(!links.calRRef){$("er").value="";$("effUR").value=""}
 $("notes").value="Baldintzen kopia: "+oldCode+". Neurketa berrien datuak sartu.";
 updatePanels(true);
}
function duplicateCurrent(){if(saving||linkBusy)return;if(!confirm("Oraingo saiakuntzaren baldintzak kopiatu? Neurketa berrien datuak berriz sartu beharko dira. Oraingo zirriborroa ordeztuko da."))return;clearDraft();prepareCopy();tab("work");calculate();persistDraft();msg("Kopia berria; laginaren kodea eta neurketa berriak sartu.");$("sample").focus()}
function lineage(id,all){
 const by=new Map(all.map(r=>[r.id,r])),seen=new Set(),ancestors=new Set();let p=id;
 while(p&&by.has(p)&&!ancestors.has(p)){ancestors.add(p);p=by.get(p).parent||null}
 const roots=[...ancestors],root=roots.at(-1),result=[];let queue=[root];
 while(queue.length){const k=queue.shift();if(seen.has(k)||!by.has(k))continue;seen.add(k);result.push(by.get(k));for(const row of all)if(row.parent===k&&!seen.has(row.id))queue.push(row.id)}
 return result;
}
async function showVersions(id){
 const box=$("versionRows");box.replaceChildren(text("p","Bertsioak eskuratzen…","note"));$("versionDialog").showModal();
 const g=generation;try{const data=await api("list");if(g!==generation)return;const rows=data.records||[],failed=await hydrate(rows);if(g!==generation)return;const all=rows.map(r=>{const rec=detailCache.get(r.id);return rec?{...rec,...(!Object.prototype.hasOwnProperty.call(rec,"parent")&&Object.prototype.hasOwnProperty.call(r,"parent")?{parent:r.parent}:{})}:null}).filter(Boolean);if(!all.some(r=>r.id===id))throw Error("Erregistroa ezin izan da eskuratu.");
 const versions=lineage(id,all);box.replaceChildren();if(failed)box.append(text("p","Erregistro batzuk ezin izan dira eskuratu; historia osatugabea izan daiteke.","note"));
 if(!versions.length)throw Error("Ez dago bertsio eskuragarririk.");if(all.some(r=>!Object.prototype.hasOwnProperty.call(r,"parent")))box.append(text("p","APIak ez du erregistro guztien aurreko IDa itzuli; ezin da bertsioen historia osoa bermatu.","note"));
 if(versions.some(r=>r.parent&&!all.some(x=>x.id===r.parent)))box.append(text("p","Aurreko erregistro bat ez dago eskuragarri.","note"));
 for(const rec of versions){const row=text("div","","historyrow"),d=text("div","","recordDetail");d.append(text("b",rec.inputs.sample||rec.id),text("small",[rec.inputs.date,rec.id===id?"Hautatutako bertsioa":"",rec.parent?"Aurrekoa: "+rec.parent:Object.prototype.hasOwnProperty.call(rec,"parent")?"Hasierako erregistroa":"Aurrekoa zehaztu gabe"].filter(Boolean).join(" · ")));const b=text("button","Ireki");b.type="button";b.onclick=()=>{$("versionDialog").close();openRecord(rec.id)};row.append(d,b);box.append(row)}
 }catch(e){box.replaceChildren(text("p",e.message,"note"))}
}
function row(r){
 const root=text("div","","historyrow"),d=text("div","","recordDetail"),rec=detailCache.get(r.id),t=typeOf(r),type=TYPES.find(x=>x[0]===t);
 const title=text("b",r.sample||rec?.inputs.sample||"—"),meta=text("small",[String(r.date||rec?.inputs.date||r.savedAt||"").slice(0,10),typeLabel(t),rec?.inputs.workspaceStatus==="incomplete"?"Kalkulua osatu gabe":rec?.inputs.workspaceStatus==="complete"?"Kalkulua osatuta":""].filter(Boolean).join(" · "));
 meta.title=r.id||"";d.append(title,meta);
 const identity=text("div","","recordIdentity"),symbol=text("span","","typeIcon recordIcon");symbol.dataset.family=type?.[3]||"unknown";symbol.innerHTML=iconMarkup(type?.[4]||"file");symbol.setAttribute("aria-hidden","true");identity.append(symbol,d);
 const actions=text("div","","recordActions");
 for(const [label,icon,action] of [["Bertsioak","history",()=>showVersions(r.id)],["Bikoiztu","copy",()=>openRecord(r.id,true)],["Ireki","arrow",()=>openRecord(r.id)]]){
   const primary=icon==="arrow",btn=text("button","","recordAction "+(primary?"recordOpen":"recordIconAction"));btn.type="button";btn.title=label;btn.setAttribute("aria-label",label+" · "+title.textContent);btn.onclick=action;
   if(primary){btn.append(text("span",label));const arrow=text("span","","recordActionGlyph");arrow.innerHTML=iconMarkup(icon);btn.append(arrow)}
   else{btn.innerHTML=iconMarkup(icon)}
   actions.append(btn)
 }
 root.append(identity,actions);return root
}
function empty(box,message){box.replaceChildren(text("p",message,"emptyState"))}
function renderRecords(){const list=$("records"),count=$("recordCount");if(loadState==="loading"){empty(list,"Erregistroak eskuratzen…");count.textContent="";return}
 if(loadState==="error"||!key){empty(list,"Ezin izan dira erregistroak eskuratu. Egiaztatu konexioa eta sakatu Eguneratu.");count.textContent="";return}
 const q=$("recordSearch").value.trim().toLowerCase(),filter=$("recordType").value,rows=sort(records.filter(r=>(!filter||typeOf(r)===filter)&&[r.sample,r.date,r.savedAt,r.id,typeLabel(typeOf(r))].some(x=>String(x||"").toLowerCase().includes(q))),$("recordOrder").value);list.replaceChildren(...rows.map(row));count.textContent=rows.length+" / "+records.length+" erregistro";
 if(detailsState==="loading")count.textContent+=" · motak eskuratzen…";
 if(detailsError)count.textContent+=" · "+detailsError+" mota egiaztatu gabe";
 if(!rows.length)empty(list,q||filter?"Ez dago iragazkiekin bat datorren erregistrorik.":"Ez dago erregistrorik.");
}
async function loadRecords(){const n=++request;if(!key){records=[];loadState="error";renderRecords();return}loadState="loading";detailsError=0;renderRecords();try{const data=await api("list");if(n!==request)return;records=data.records||[];loadState="ready";detailsState="loading";renderRecords();status("konektatuta");const failed=await hydrate(records);if(n!==request)return;detailsError=failed;detailsState="ready";renderRecords()}catch(e){if(n!==request)return;records=[];loadState="error";renderRecords();if(activeTab==="history")msg(e.message)}}
function forget(){++request;invalidateDetails();records=[];loadState="error";renderRecords()}
function init(){for(const [type,label,desc,family,icon] of TYPES){const root=$(family==="experimental"?"homeTypes":"homeTools")||$("homeTypes"),b=text("button","","homeType");b.type="button";b.dataset.type=type;b.dataset.family=family;const square=text("span","","typeIcon");square.innerHTML=iconMarkup(icon);square.setAttribute("aria-hidden","true");const labels=text("span","","typeLabels");labels.append(text("b",label),text("small",desc));const arrow=text("span","","typeArrow");arrow.innerHTML=iconMarkup("arrow");arrow.setAttribute("aria-hidden","true");b.append(square,labels,arrow);b.onclick=()=>reset(type);root.append(b)}
 $("resumeTrial").onclick=()=>tab("work");$("recordSearch").oninput=renderRecords;$("recordOrder").onchange=renderRecords;$("recordType").onchange=renderRecords;$("duplicateTrial").onclick=duplicateCurrent;$("closeVersions").onclick=()=>$("versionDialog").close();recoverDraft();draftReady=true;
 window.addEventListener("beforeunload",e=>{if(!stored&&hasEdits()){e.preventDefault();e.returnValue="";}});
}
window.SrWorkspace={init,render,reset,beforeSave,loadRecords,forget,sort,validate,state,persistDraft,clearDraft,refreshSources,invalidateDetails,lineage,compatible,readAnalysisRecords};
})();