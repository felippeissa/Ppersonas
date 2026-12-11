// Valida todas as personas contra o JSON Schema e confere que os CPFs são inválidos (fictícios).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const schema = JSON.parse(readFileSync("schema/persona.schema.json", "utf8"));
const ajv = new Ajv2020({ allErrors: true });
addFormats(ajv);
const validar = ajv.compile(schema);

const dv = (d) => {
  let s = 0;
  d.forEach((n, i) => (s += n * (d.length + 1 - i)));
  const r = (s * 10) % 11;
  return r === 10 ? 0 : r;
};
const cpfValido = (cpf) => {
  const n = cpf.replace(/\D/g, "").split("").map(Number);
  return dv(n.slice(0, 9)) === n[9] && dv(n.slice(0, 10)) === n[10];
};

let falhas = 0;
const ids = new Set();
for (const arquivo of readdirSync("personas").filter((a) => a.endsWith(".json")).sort()) {
  const p = JSON.parse(readFileSync(join("personas", arquivo), "utf8"));
  const problemas = [];
  if (!validar(p)) problemas.push(...validar.errors.map((e) => `${e.instancePath || "/"} ${e.message}`));
  if (`${p.id}.json` !== arquivo) problemas.push(`id "${p.id}" diferente do nome do arquivo`);
  if (ids.has(p.id)) problemas.push(`id duplicado "${p.id}"`);
  ids.add(p.id);
  if (p.cpf && cpfValido(p.cpf)) problemas.push(`CPF ${p.cpf} é VÁLIDO: use um CPF com dígitos verificadores inválidos`);
  if (problemas.length) {
    falhas++;
    console.error(`✗ ${arquivo}\n  - ${problemas.join("\n  - ")}`);
  } else console.log(`✓ ${arquivo}`);
}
console.log(`\n${ids.size} personas, ${falhas} com problema`);
process.exit(falhas ? 1 : 0);
