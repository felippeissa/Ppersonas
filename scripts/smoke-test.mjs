// Sobe o servidor MCP via stdio e exercita ferramentas, recurso e prompt.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import assert from "node:assert/strict";

const client = new Client({ name: "smoke-test", version: "0.0.0" });
await client.connect(new StdioClientTransport({ command: process.execPath, args: ["dist/mcp/server.js"] }));
const dados = (r) => JSON.parse(r.content[0].text);

const tools = (await client.listTools()).tools.map((t) => t.name).sort();
assert.deepEqual(tools, ["buscar_persona", "filtrar_personas", "listar_personas", "sortear_personas"]);

const lista = dados(await client.callTool({ name: "listar_personas", arguments: {} }));
assert.equal(lista.total, 10);

const graca = dados(await client.callTool({ name: "buscar_persona", arguments: { id: "maria-das-gracas" } }));
assert.equal(graca.localizacao.uf, "PI");

const inexistente = await client.callTool({ name: "buscar_persona", arguments: { id: "nao-existe" } });
assert.equal(inexistente.isError, true);

const nordeste = dados(await client.callTool({ name: "filtrar_personas", arguments: { regiao: "Nordeste" } }));
assert.deepEqual(nordeste.personas.map((p) => p.id).sort(), ["francisca-alves", "maria-das-gracas"]);

const acentos = dados(await client.callTool({ name: "filtrar_personas", arguments: { texto: "ribeirinha", letramento_digital: "médio" } }));
assert.deepEqual(acentos.personas.map((p) => p.id), ["joana-batista"]);

const pcd = dados(await client.callTool({ name: "filtrar_personas", arguments: { com_acessibilidade: false } }));
assert.deepEqual(pcd.personas.map((p) => p.id), ["lucas-oliveira"]);

const sorteio = dados(await client.callTool({ name: "sortear_personas", arguments: { quantidade: 3, zona: "urbana" } }));
assert.equal(sorteio.personas.length, 3);
assert.equal(new Set(sorteio.personas.map((p) => p.id)).size, 3);
assert.ok(sorteio.personas.every((p) => p.localizacao.zona === "urbana"));

const recursos = await client.listResources();
assert.equal(recursos.resources.length, 10);
const recurso = await client.readResource({ uri: "persona://valdir-schmitt" });
assert.equal(JSON.parse(recurso.contents[0].text).localizacao.uf, "MT");

const prompt = await client.getPrompt({
  name: "testar_como_persona",
  arguments: { persona_id: "diego-ferreira", alvo: "https://exemplo.test", tarefa: "pedir um lanche" },
});
assert.match(prompt.messages[0].content.text, /Diegão/);

await client.close();
console.log("smoke test ok: 4 ferramentas, 10 recursos, 1 prompt");
