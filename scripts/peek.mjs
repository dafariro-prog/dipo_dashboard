import xlsx from "xlsx";
const wb = xlsx.readFile("input/DIPO_2026-06-25.xlsx");
const rows = xlsx.utils.sheet_to_json(wb.Sheets["Export"], { defval: null });
function serialToISO(s){ if(typeof s!=="number") return s; const d=new Date(Math.round((s-25569)*86400*1000)); return d.toISOString().slice(0,10); }
rows.forEach((r,i)=>{
  console.log(`\n--- MENCIÓN ${i+1} ---`);
  console.log("Fecha:", serialToISO(r["Fecha"]), r["Hora"]);
  console.log("Fuente:", r["Nombre de fuente"], "| medio:", r["Tipo de medio"], "| dominio:", r["Dominio"]);
  console.log("Título:", r["Portada"]);
  console.log("Keywords:", r["Palabras claves"]);
  console.log("Tonalidad:", r["Tonalidad"], "| País:", r["País"], "| Autor:", r["Nombre de autor"]);
  console.log("Alcance:", r["Alcance"], "| VPE:", r["VPE"], "| Engagement:", r["Engagement"], "| Vistas:", r["Vistas"]||r["vistas estimadas"]);
  console.log("URL:", r["URL"]);
});
