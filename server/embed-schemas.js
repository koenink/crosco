/* Hasilkan schemas/embedded.js dari schemas/*.json (UI offline). Jalankan setelah mengubah skema. */
const fs=require("fs"),path=require("path"),d=path.join(__dirname,"../schemas"),o={};
fs.readdirSync(d).filter(f=>/\.v\d+\.json$/.test(f)).sort().forEach(f=>o["schemas/"+f]=JSON.parse(fs.readFileSync(path.join(d,f))));
fs.writeFileSync(path.join(d,"embedded.js"),"/* GENERATED oleh server/embed-schemas.js — jangan edit tangan */\nwindow.SCHEMAS="+JSON.stringify(o)+";\n");
console.log("embedded:",Object.keys(o).length,"skema");
