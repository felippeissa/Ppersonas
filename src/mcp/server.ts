#!/usr/bin/env node
import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  buscarPorId,
  carregarPersonas,
  filtrar,
  resumir,
  sortear,
  type Filtros,
  type Persona,
} from "../core/personas.js";

const personas = carregarPersonas();

const server = new McpServer({ name: "ppersonas", version: "0.2.0" });

const json = (dados: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(dados, null, 2) }],
});

const erro = (mensagem: string) => ({
  isError: true,
  content: [{ type: "text" as const, text: mensagem }],
});

const filtrosShape = {
  regiao: z.enum(["Norte", "Nordeste", "Centro-Oeste", "Sudeste", "Sul"]).optional().describe("Região do Brasil"),
  uf: z.string().length(2).optional().describe("Sigla do estado, ex.: SP"),
  zona: z.enum(["urbana", "rural"]).optional(),
  idade_min: z.number().int().optional(),
  idade_max: z.number().int().optional(),
  genero: z.string().optional().describe("ex.: feminino, masculino"),
  classe_social: z.enum(["A", "B", "C", "D", "E"]).optional(),
  letramento_digital: z.enum(["baixo", "médio", "alto"]).optional(),
  paciencia: z.enum(["baixa", "média", "alta"]).optional(),
  confianca_em_tecnologia: z.enum(["baixa", "média", "alta"]).optional(),
  com_acessibilidade: z
    .boolean()
    .optional()
    .describe("true: só personas com alguma necessidade de acessibilidade; false: só sem"),
  tag: z.string().optional().describe("ex.: idosa, pcd, rural, medo-de-golpe"),
  texto: z.string().optional().describe("Busca livre em todos os campos, sem diferenciar acentos"),
};

server.registerTool(
  "listar_personas",
  {
    title: "Listar personas",
    description:
      "Lista todas as proto-personas brasileiras fictícias, em versão resumida (id, nome, idade, local, perfil). Use buscar_persona para o perfil completo.",
    inputSchema: {},
  },
  async () => json({ total: personas.length, personas: personas.map(resumir) }),
);

server.registerTool(
  "buscar_persona",
  {
    title: "Buscar persona",
    description:
      "Retorna o perfil completo de uma persona pelo id: contexto de vida, tecnologia, comportamento, voz e gatilhos de abandono.",
    inputSchema: { id: z.string().describe("id da persona, ex.: maria-das-gracas") },
  },
  async ({ id }) => {
    const persona = buscarPorId(personas, id);
    if (!persona) {
      return erro(`Persona "${id}" não encontrada. Ids disponíveis: ${personas.map((p) => p.id).join(", ")}`);
    }
    return json(persona);
  },
);

server.registerTool(
  "filtrar_personas",
  {
    title: "Filtrar personas",
    description:
      "Filtra as personas por região, UF, zona, idade, classe social, letramento digital, paciência, acessibilidade, tag ou texto livre. Todos os filtros são opcionais e se combinam (E).",
    inputSchema: filtrosShape,
  },
  async (filtros: Filtros) => {
    const resultado = filtrar(personas, filtros);
    return json({ total: resultado.length, personas: resultado.map(resumir) });
  },
);

server.registerTool(
  "sortear_personas",
  {
    title: "Sortear personas",
    description:
      "Sorteia personas distintas (opcionalmente dentro de um filtro) e retorna os perfis completos, prontos para um teste de usabilidade.",
    inputSchema: {
      quantidade: z.number().int().min(1).max(50).default(3).describe("Quantas personas sortear"),
      ...filtrosShape,
    },
  },
  async ({ quantidade, ...filtros }) => {
    const candidatas = filtrar(personas, filtros);
    if (candidatas.length === 0) return erro("Nenhuma persona atende a esses filtros.");
    return json({ total: Math.min(quantidade, candidatas.length), personas: sortear(candidatas, quantidade) });
  },
);

server.registerResource(
  "persona",
  new ResourceTemplate("persona://{id}", {
    list: async () => ({
      resources: personas.map((p) => ({
        uri: `persona://${p.id}`,
        name: p.nome,
        description: `${p.idade} anos, ${p.profissao}, ${p.localizacao.cidade}/${p.localizacao.uf}`,
        mimeType: "application/json",
      })),
    }),
  }),
  { title: "Persona", description: "Perfil completo de uma proto-persona", mimeType: "application/json" },
  async (uri, { id }) => {
    const persona = buscarPorId(personas, String(id));
    if (!persona) throw new Error(`Persona "${id}" não encontrada.`);
    return { contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(persona, null, 2) }] };
  },
);

function instrucoesDeTeste(persona: Persona, alvo: string, tarefa: string): string {
  return `Você vai conduzir um teste de usabilidade AGINDO COMO a persona abaixo. Ela é fictícia.

## Persona
${JSON.stringify(persona, null, 2)}

## Teste
- Solução: ${alvo}
- Tarefa: ${tarefa}

## Como agir
1. Pense, decida e reaja como ${persona.apelido ?? persona.nome.split(" ")[0]}: considere o aparelho, a conexão, o letramento digital, as necessidades de acessibilidade, a paciência e os gatilhos de abandono dela.
2. Tente cumprir a tarefa passo a passo. A cada tela, narre em primeira pessoa, com a voz e as expressões da persona, o que ela vê, o que entende e o que sente.
3. Se um gatilho de abandono acontecer, ou se a persona realisticamente desistiria, pare e explique por quê.
4. Não use conhecimento que a persona não teria.

## Relatório final (fora do personagem)
- Concluiu a tarefa? (sim / com dificuldade / desistiu)
- Pontos de atrito, cada um com a tela/etapa, a gravidade (baixa, média, alta, bloqueante) e a evidência
- O que funcionou bem
- Sugestões de melhoria priorizadas
- Uma citação da persona resumindo a experiência`;
}

server.registerPrompt(
  "testar_como_persona",
  {
    title: "Testar como persona",
    description: "Gera as instruções para a IA testar uma solução no papel de uma persona e devolver um relatório de usabilidade.",
    argsSchema: {
      persona_id: z.string().describe("id da persona, ex.: diego-ferreira"),
      alvo: z.string().describe("URL, repositório ou descrição da solução a testar"),
      tarefa: z.string().describe("O que a persona deve tentar fazer, ex.: pedir um lanche e pagar com Pix"),
    },
  },
  ({ persona_id, alvo, tarefa }) => {
    const persona = buscarPorId(personas, persona_id);
    if (!persona) throw new Error(`Persona "${persona_id}" não encontrada.`);
    return { messages: [{ role: "user", content: { type: "text", text: instrucoesDeTeste(persona, alvo, tarefa) } }] };
  },
);

await server.connect(new StdioServerTransport());
