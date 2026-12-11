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

## Estrutura

```
personas/                  ← uma persona por arquivo JSON
schema/persona.schema.json ← JSON Schema que toda persona segue
```

Cada persona traz:

- **Identidade:** nome, apelido, idade, gênero, raça/cor (categorias do IBGE), CPF fictício
- **Localização:** cidade, bairro, UF, região, zona urbana ou rural
- **Contexto de vida:** escolaridade, profissão, renda, família, rotina
- **Tecnologia:** dispositivo, sistema, conexão, letramento digital, apps, meios de pagamento, acessibilidade
- **Comportamento:** objetivos, frustrações, paciência, confiança em tecnologia, como decide, gatilhos de abandono
- **Voz:** estilo de fala e expressões típicas
- **Citação:** uma frase que resume a persona

## Como usar hoje

Cole o JSON de uma ou mais personas no seu assistente de IA e peça, por exemplo:

> "Aja como esta persona e tente pedir um lanche no meu app em `<url>`. Narre o que você pensa a cada tela, onde trava e se desistiria."

## Roadmap

- [x] **v0.1:** schema + 10 personas
- [ ] Servidor MCP para qualquer IA consultar, listar e filtrar personas
- [ ] Agente testador: recebe uma URL ou repositório e uma tarefa, testa com as personas e gera um relatório de usabilidade
- [ ] Interface web para enviar a solução e receber o relatório
- [ ] Mais personas e um gerador de novas personas

## Aviso importante

Usuários sintéticos **não substituem** testes com pessoas reais. O Ppersonas serve como uma **triagem rápida** para achar problemas óbvios antes de investir em pesquisa com usuários de verdade.

## Licença

[MIT](LICENSE)
