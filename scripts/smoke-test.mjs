// Sobe o servidor MCP via stdio e exercita ferramentas, recurso e prompt.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import assert from "node:assert/strict";

const client = new Client({ name: "smoke-test", version: "0.0.0" });
await client.connect(new StdioClientTransport({ command: process.execPath, args: ["dist/mcp/server.js"] }));
const dados = (r) => JSON.parse(r.content[0].text);

const tools = (await client.listTools()).tools.map((t) => t.name).sort();
assert.deepEqual(tools, [
  "abrir_sala_de_testes",
  "atualizar_teste",
  "buscar_persona",
  "filtrar_personas",
  "finalizar_teste",
  "iniciar_teste",
  "listar_personas",
  "obter_selecao",
  "sortear_personas",
]);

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

// --- sala de testes ---
const salaAberta = dados(await client.callTool({ name: "abrir_sala_de_testes", arguments: { abrir_navegador: false } }));
assert.match(salaAberta.url, /^http:\/\/127\.0\.0\.1:\d+\/$/);
const url = salaAberta.url;

const pagina = await fetch(url);
assert.equal(pagina.status, 200);
assert.match(await pagina.text(), /Sala de testes/);
assert.equal((await fetch(url + "sala.js")).status, 200);
assert.equal((await fetch(url + "..%2Fpackage.json")).status, 404);
assert.equal((await (await fetch(url + "api/personas")).json()).length, 10);

const sel = await fetch(url + "api/selecao", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ ids: ["joana-batista", "roberto-tanaka", "nao-existe"] }),
});
assert.deepEqual((await sel.json()).selecao, ["joana-batista", "roberto-tanaka"]);

const selecao = dados(await client.callTool({ name: "obter_selecao", arguments: {} }));
assert.equal(selecao.total, 2);
assert.equal(selecao.personas[0].nome, "Joana Batista Ferreira");

const inicio = dados(await client.callTool({ name: "iniciar_teste", arguments: { alvo: "https://exemplo.test", tarefa: "comprar" } }));
assert.deepEqual(inicio.participantes, ["joana-batista", "roberto-tanaka"]);

const bloqueada = await fetch(url + "api/selecao", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ ids: [] }),
});
assert.equal(bloqueada.status, 409);

const upd = dados(await client.callTool({ name: "atualizar_teste", arguments: { persona_id: "joana-batista", estado: "travou", fala: "A internet caiu de novo" } }));
assert.equal(upd.historico.length, 2);
const fora = await client.callTool({ name: "atualizar_teste", arguments: { persona_id: "diego-ferreira", estado: "navegando" } });
assert.equal(fora.isError, true);

// o estado chega ao vivo pelos eventos
const eventos = await fetch(url + "eventos");
const leitor = eventos.body.getReader();
const primeiro = new TextDecoder().decode((await leitor.read()).value);
assert.match(primeiro, /A internet caiu de novo/);
await leitor.cancel();

const fim = dados(await client.callTool({ name: "finalizar_teste", arguments: { resumo: "ok" } }));
assert.equal(fim.status, "finalizado");

const prompts = (await client.listPrompts()).prompts.map((p) => p.name).sort();
assert.deepEqual(prompts, ["testar_como_persona", "teste_na_sala"]);

await client.close();
console.log("smoke test ok: 9 ferramentas, 10 recursos, 2 prompts, sala de testes");
