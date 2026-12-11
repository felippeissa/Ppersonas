# Ppersonas

**Proto-personas brasileiras sintéticas para testes de usabilidade, UX e validação de soluções com IA.**

O Ppersonas é uma base aberta de pessoas fictícias de todo o Brasil, com contexto de vida, relação com a tecnologia, comportamento e jeito de falar. A ideia é que qualquer IA consiga consultar essas personas e "vestir" cada uma delas para testar um produto, e devolver um relatório de usabilidade com a visão de cada uma.

> ⚠️ **Todas as personas são fictícias.** Nomes, CPFs e histórias foram inventados. Os CPFs têm dígitos verificadores **propositalmente inválidos** para nunca coincidir com o documento de uma pessoa real.

## As 10 primeiras personas

| Persona | Idade | Local | Perfil | Destaque para testes |
|---|---|---|---|---|
| [Maria das Graças (Dona Graça)](personas/maria-das-gracas.json) | 68 | Picos, PI | Professora aposentada | Idosa, baixo letramento digital, fonte grande, tremor nas mãos |
| [Diego Ferreira](personas/diego-ferreira.json) | 27 | São Paulo, SP | Entregador de app | Pressa, uso com uma mão, dados móveis limitados |
| [Ana Clara Ribeiro](personas/ana-clara-ribeiro.json) | 34 | Porto Alegre, RS | Assistente administrativa | Baixa visão, usa leitor de tela (VoiceOver) |
| [Joana Batista](personas/joana-batista.json) | 41 | Parintins, AM | Artesã ribeirinha | Internet muito instável, endereço rural, celular compartilhado |
| [Lucas Oliveira](personas/lucas-oliveira.json) | 22 | Belo Horizonte, MG | Estudante e estagiário | Early adopter, exigente com UI, sensível a taxas escondidas |
| [Francisca Alves (Chica)](personas/francisca-alves.json) | 52 | Salvador, BA | Diarista (MEI) | Baixo letramento, medo de golpe, pouco armazenamento |
| [Roberto Tanaka](personas/roberto-tanaka.json) | 45 | Curitiba, PR | Gerente de TI | Privacidade, segurança, alta renda |
| [Thaís Monteiro](personas/thais-monteiro.json) | 31 | Goiânia, GO | Técnica de enfermagem | Mãe solo, pouco tempo, atenção dividida |
| [Gabriel Santos (Biel)](personas/gabriel-santos.json) | 29 | Rio de Janeiro, RJ | Dono de barbearia | Daltonismo, empreendedor, entrega em comunidade |
| [Valdir Schmitt](personas/valdir-schmitt.json) | 58 | Sorriso, MT | Produtor rural | Agro, uso offline, sol forte na tela |

Cobertura: as 5 regiões do Brasil, zona urbana e rural, classes A a E, letramento digital baixo, médio e alto, e diferentes necessidades de acessibilidade.

## Usar no Claude (servidor MCP)

O Ppersonas é um servidor [MCP](https://modelcontextprotocol.io): qualquer IA compatível (Claude Code, Claude Desktop, Cursor, VS Code…) consegue consultar as personas. Requer Node.js 18 ou superior.

**Claude Code**

```bash
claude mcp add ppersonas -- npx -y github:felippeissa/Ppersonas
```

**Claude Desktop** (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "ppersonas": {
      "command": "npx",
      "args": ["-y", "github:felippeissa/Ppersonas"]
    }
  }
}
```

**A partir de um clone local**

```bash
git clone https://github.com/felippeissa/Ppersonas.git
cd Ppersonas && npm install
claude mcp add ppersonas -- node "$(pwd)/dist/mcp/server.js"
```

### O que o servidor oferece

| Tipo | Nome | Para que serve |
|---|---|---|
| Ferramenta | `listar_personas` | Lista todas as personas, resumidas |
| Ferramenta | `buscar_persona` | Perfil completo de uma persona pelo `id` |
| Ferramenta | `filtrar_personas` | Filtra por região, UF, zona, idade, classe, letramento digital, paciência, acessibilidade, tag ou texto livre |
| Ferramenta | `sortear_personas` | Sorteia N personas (opcionalmente filtradas) com perfil completo |
| Recurso | `persona://{id}` | Cada persona como recurso JSON |
| Prompt | `testar_como_persona` | Instruções para a IA testar uma solução no papel da persona e devolver um relatório de usabilidade |

Exemplos de pedidos ao Claude:

> "Use o ppersonas e me mostre as personas com baixo letramento digital."
>
> "Sorteie 3 personas do Nordeste e teste como cada uma faria o cadastro em https://meuapp.test."

Para usar outra pasta de personas, defina a variável de ambiente `PPERSONAS_DIR`.

## Estrutura

```
personas/                  ← uma persona por arquivo JSON
schema/persona.schema.json ← JSON Schema que toda persona segue
src/core/                  ← lógica: carregar, buscar, filtrar, sortear
src/mcp/                   ← servidor MCP (expõe o core)
scripts/                   ← validação das personas e teste do servidor
```

## Contribuir com novas personas

1. Crie `personas/<id>.json` seguindo o [schema](schema/persona.schema.json). O `id` deve ser igual ao nome do arquivo.
2. Use um CPF **com dígitos verificadores inválidos**.
3. Rode `npm test`: ele valida todas as personas contra o schema, confere os CPFs e testa o servidor.

Cada persona traz:

- **Identidade:** nome, apelido, idade, gênero, raça/cor (categorias do IBGE), CPF fictício
- **Localização:** cidade, bairro, UF, região, zona urbana ou rural
- **Contexto de vida:** escolaridade, profissão, renda, família, rotina
- **Tecnologia:** dispositivo, sistema, conexão, letramento digital, apps, meios de pagamento, acessibilidade
- **Comportamento:** objetivos, frustrações, paciência, confiança em tecnologia, como decide, gatilhos de abandono
- **Voz:** estilo de fala e expressões típicas
- **Citação:** uma frase que resume a persona

## Como usar hoje

Sem MCP, você também pode colar o JSON de uma ou mais personas no seu assistente de IA e pedir, por exemplo:

> "Aja como esta persona e tente pedir um lanche no meu app em `<url>`. Narre o que você pensa a cada tela, onde trava e se desistiria."

## Roadmap

- [x] **v0.1:** schema + 10 personas
- [x] **v0.2:** servidor MCP para qualquer IA consultar, listar, filtrar e sortear personas
- [ ] Sala de testes visual: sala isométrica em pixel art, com a lista de personas à esquerda, as personas sentadas à mesa durante o teste e a ficha da persona selecionada à direita
- [ ] Agente testador: recebe uma URL ou repositório e uma tarefa, testa com as personas e gera um relatório de usabilidade
- [ ] Mais personas e um gerador de novas personas

## Aviso importante

Usuários sintéticos **não substituem** testes com pessoas reais. O Ppersonas serve como uma **triagem rápida** para achar problemas óbvios antes de investir em pesquisa com usuários de verdade.

## Licença

[MIT](LICENSE)
