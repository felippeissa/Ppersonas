// Abre a sala de testes sem o Claude, para ver como ela funciona.
//   node scripts/demo-sala.mjs              → só abre a sala (você escolhe as personas)
//   node scripts/demo-sala.mjs --simular    → simula um teste com falas de exemplo
//   --sem-navegador                         → não abre o navegador automaticamente
import { carregarPersonas } from "../dist/core/personas.js";
import { abrirNavegador, SalaDeTestes } from "../dist/sala/sala.js";

const simular = process.argv.includes("--simular");
const sala = new SalaDeTestes(carregarPersonas());
const url = await sala.abrir();
console.log(`Sala de testes: ${url}`);
if (!process.argv.includes("--sem-navegador")) abrirNavegador(url);

const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

if (simular) {
  const roteiro = [
    ["maria-das-gracas", "navegando", "Deixa eu ver… a letra tá pequena, vou aumentar."],
    ["diego-ferreira", "navegando", "Bora, quero ver o preço logo."],
    ["ana-clara-ribeiro", "navegando", "O leitor de tela chegou no cardápio."],
    ["valdir-schmitt", "pensando", "Quanto custa a entrega até a fazenda?"],
    ["lucas-oliveira", "navegando", "Até que a tela inicial é bonitinha."],
    ["francisca-alves", "pensando", "Oxe, pra que esse app quer meu CPF?"],
    ["diego-ferreira", "travou", "Pediu pra criar conta antes de mostrar o frete. Demorou demais isso aí."],
    ["ana-clara-ribeiro", "travou", "O botão de adicionar não tem rótulo, o leitor só diz 'botão'."],
    ["maria-das-gracas", "pensando", "Isso aqui é seguro? Vou perguntar pra minha filha."],
    ["lucas-oliveira", "travou", "Apareceu uma taxa de serviço só no final. Bizarro."],
    ["valdir-schmitt", "desistiu", "Não entrega na zona rural. Não serve pra mim."],
    ["francisca-alves", "navegando", "Achei o Pix. Agora sim."],
    ["diego-ferreira", "desistiu", "Fechei. Vou no outro app que é mais rápido."],
    ["ana-clara-ribeiro", "navegando", "Usei a busca por voz e encontrei o lanche."],
    ["lucas-oliveira", "concluiu", "Pedi, mas por causa do cupom. Sem ele eu ia pro concorrente."],
    ["francisca-alves", "concluiu", "Paguei com Pix e veio o comprovante. Ufa."],
    ["maria-das-gracas", "concluiu", "Consegui! Demorou, mas consegui sozinha."],
    ["ana-clara-ribeiro", "concluiu", "Concluí, mas só porque eu já conheço truques de acessibilidade."],
  ];
  const ids = [...new Set(roteiro.map(([id]) => id))];

  await esperar(2500);
  sala.definirSelecao(ids);
  await esperar(2500);
  sala.iniciarTeste("https://app-de-lanche.exemplo.test", "Pedir um lanche e pagar com Pix", ids);
  for (const [id, estado, fala] of roteiro) {
    await esperar(2200);
    sala.atualizar(id, estado, fala);
  }
  await esperar(2000);
  sala.finalizar(
    "4 de 6 concluíram, 2 desistiram.\n" +
      "Bloqueantes: entrega rural recusada; cadastro exigido antes do frete.\n" +
      "Altos: botões sem rótulo para leitor de tela; taxa de serviço só no final.\n" +
      "Médio: pedido de CPF sem explicação gera desconfiança.",
  );
  console.log("Simulação concluída. A sala continua aberta (Ctrl+C para sair).");
}
