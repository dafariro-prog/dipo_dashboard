import xlsx from "xlsx";
const wb = xlsx.readFile("input/DIPO_2026-06-25.xlsx");
console.log("HOJAS:", wb.SheetNames);
for (const name of wb.SheetNames) {
  const ws = wb.Sheets[name];
  const rows = xlsx.utils.sheet_to_json(ws, { defval: null });
  console.log("\n===== HOJA:", name, "| filas:", rows.length, "=====");
  if (rows.length) {
    console.log("COLUMNAS:", Object.keys(rows[0]));
    console.log("PRIMERAS 3 FILAS:");
    console.log(JSON.stringify(rows.slice(0,3), null, 2));
  }
}
