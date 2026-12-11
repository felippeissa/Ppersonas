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
import { abrirNavegador, ESTADOS, MAX_LUGARES, SalaDeTestes } from "../sala/sala.js";

const personas = carregarPersonas();
const sala = new SalaDeTestes(personas);

const server = new McpServer({ name: "ppersonas", version: "0.3.0" });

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
5. Se a sala de testes estiver aberta, chame atualizar_teste a cada etapa importante (estado + uma fala curta na voz da persona) para o usuário acompanhar ao vivo.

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

// ---------------------------------------------------------------------------
// Sala de testes visual
// ---------------------------------------------------------------------------

const tentar = async <T>(acao: () => T | Promise<T>) => {
  try {
    return json(await acao());
  } catch (e) {
    return erro((e as Error).message);
  }
};

server.registerTool(
  "abrir_sala_de_testes",
  {
    title: "Abrir sala de testes",
    description:
      "Abre no navegador a sala de testes visual: uma sala isométrica onde o usuário chama personas (lista à esquerda), vê a ficha de cada uma (à direita) e acompanha o teste ao vivo com as personas sentadas à mesa. Depois de abrir, peça ao usuário para chamar as personas e chame obter_selecao.",
    inputSchema: {
      abrir_navegador: z.boolean().default(true).describe("false para só devolver a URL"),
    },
  },
  async ({ abrir_navegador }) =>
    tentar(async () => {
      const url = await sala.abrir();
      const aberto = abrir_navegador ? abrirNavegador(url) : false;
      return {
        url,
        navegador_aberto: aberto,
        proximo_passo:
          "Peça ao usuário para chamar as personas na lista da esquerda e avisar quando terminar; então chame obter_selecao e iniciar_teste.",
      };
    }),
);

server.registerTool(
  "obter_selecao",
  {
    title: "Obter seleção da sala",
    description: "Retorna os perfis completos das personas que o usuário chamou para a sala de testes.",
    inputSchema: {},
  },
  async () =>
    tentar(() => {
      if (!sala.endereco) throw new Error("A sala não está aberta. Chame abrir_sala_de_testes primeiro.");
      const selecionadas = sala.personasSelecionadas();
      return { url: sala.endereco, total: selecionadas.length, personas: selecionadas };
    }),
);

server.registerTool(
  "iniciar_teste",
  {
    title: "Iniciar teste na sala",
    description: `Começa um teste na sala: as personas se sentam à mesa (até ${MAX_LUGARES}) e a página mostra a solução e a tarefa. Sem persona_ids, usa as personas que o usuário chamou para a sala. Abre a sala se ainda não estiver aberta.`,
    inputSchema: {
      alvo: z.string().describe("URL, repositório ou descrição da solução testada"),
      tarefa: z.string().describe("O que as personas vão tentar fazer"),
      persona_ids: z.array(z.string()).max(MAX_LUGARES).optional(),
    },
  },
  async ({ alvo, tarefa, persona_ids }) =>
    tentar(async () => {
      const novaSala = !sala.endereco;
      const url = await sala.abrir();
      if (novaSala) abrirNavegador(url);
      const teste = sala.iniciarTeste(alvo, tarefa, persona_ids);
      return {
        url,
        participantes: teste.participantes.map((p) => p.id),
        proximo_passo:
          "Teste cada persona com o prompt testar_como_persona (ou as mesmas regras) e chame atualizar_teste a cada etapa. No fim, chame finalizar_teste.",
      };
    }),
);

server.registerTool(
  "atualizar_teste",
  {
    title: "Atualizar persona no teste",
    description:
      "Mostra na sala o que uma persona está fazendo agora. Estados: aguardando, navegando, pensando, travou, desistiu, concluiu. A fala aparece num balão sobre a persona: use uma frase curta, em primeira pessoa e na voz dela.",
    inputSchema: {
      persona_id: z.string(),
      estado: z.enum(ESTADOS),
      fala: z.string().max(240).optional().describe("Frase curta na voz da persona"),
    },
  },
  async ({ persona_id, estado, fala }) => tentar(() => sala.atualizar(persona_id, estado, fala)),
);

server.registerTool(
  "finalizar_teste",
  {
    title: "Finalizar teste",
    description: "Encerra o teste na sala e mostra o resumo ao usuário.",
    inputSchema: { resumo: z.string().optional().describe("Resumo dos principais achados") },
  },
  async ({ resumo }) => tentar(() => sala.finalizar(resumo)),
);

server.registerPrompt(
  "teste_na_sala",
  {
    title: "Teste de usabilidade na sala",
    description: "Roteiro completo: abre a sala, o usuário escolhe as personas e cada uma testa a solução ao vivo.",
    argsSchema: {
      alvo: z.string().describe("URL, repositório ou descrição da solução a testar"),
      tarefa: z.string().describe("O que as personas devem tentar fazer"),
    },
  },
  ({ alvo, tarefa }) => ({
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text: `Quero um teste de usabilidade com as personas do Ppersonas.

- Solução: ${alvo}
- Tarefa: ${tarefa}

Roteiro:
1. Chame abrir_sala_de_testes e me peça para escolher as personas na sala. Espere eu confirmar.
2. Chame obter_selecao e depois iniciar_teste com a solução e a tarefa acima.
3. Para cada persona, uma de cada vez: aja como ela (use o perfil completo), tente cumprir a tarefa e chame atualizar_teste a cada etapa (navegando, pensando, travou, desistiu ou concluiu), sempre com uma fala curta na voz dela.
4. Chame finalizar_teste com um resumo.
5. Me entregue o relatório: resultado por persona, problemas que se repetem com gravidade e evidência, e melhorias priorizadas.`,
        },
      },
    ],
  }),
);

// Encerra a sala quando o cliente MCP desconecta.
process.stdin.on("close", () => {
  void sala.fechar().finally(() => process.exit(0));
});

await server.connect(new StdioServerTransport());
