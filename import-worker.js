/* Spreadsheet parsing isolated from the application and its credentials.
 * SheetJS CE 0.20.3 is loaded from its official distribution when Excel is imported.
 * Input bytes are never sent by this worker to a server. */
self.onmessage=({data})=>{
 try{
  if(!self.XLSX)importScripts("https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js");
  if(XLSX.version!=="0.20.3")throw Error("Excel irakurgailuaren bertsioa ez dator bat.");
  const wb=XLSX.read(data.bytes,{type:"array",cellFormula:true,cellDates:false,cellNF:false,cellHTML:false});
  if(wb.SheetNames.length>50)throw Error("Orri gehiegi.");
  let totalCells=0;const sheets=wb.SheetNames.map(name=>{
   const ws=wb.Sheets[name],ref=ws["!ref"];
   if(!ref)return {name,rows:[],cols:0};
   const range=XLSX.utils.decode_range(ref);
   if(range.e.r>=10000||range.e.c>=150)throw Error("Orriaren tamaina handiegia: "+name);
   totalCells+=(range.e.r+1)*(range.e.c+1);if(totalCells>750000)throw Error("Lan-liburuaren tamaina handiegia; esportatu beharrezko orriak soilik.");
   const rows=[];
   for(let r=0;r<=range.e.r;r++){const row=[];for(let c=0;c<=range.e.c;c++){
    const cell=ws[XLSX.utils.encode_cell({r,c})];
    row.push(!cell?null:{v:cell.v??null,w:cell.w??"",formula:!!cell.f,error:cell.t==="e"});
   }rows.push(row)}
   return {name,rows,cols:range.e.c+1}
  });
  self.postMessage({sheets});
 }catch(e){self.postMessage({error:String(e?.message||e)})}
};