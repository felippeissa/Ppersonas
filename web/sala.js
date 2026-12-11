// Ppersonas · Sala de testes
// Sala isométrica em pixel art, desenhada em canvas, sem imagens externas. Arte original.

// ---------------------------------------------------------------------------
// Estado
// ---------------------------------------------------------------------------
let personas = [];
let porId = new Map();
let estado = { selecao: [], teste: null };
let conectado = false;
let ativa = null; // id da persona com a ficha aberta
let sobMouse = null; // id da persona sob o cursor
let sincronizado = false;
const ultimaMudanca = new Map(); // id -> momento (ms) da última atualização no teste

const $ = (s) => document.querySelector(s);
const cena = $("#cena");
const ctx = cena.getContext("2d");
const palco = $("#palco");
const sobreposicao = $("#sobreposicao");

const ICONES = { aguardando: "⏳", navegando: "🖱️", pensando: "💭", travou: "❗", desistiu: "🚪", concluiu: "✅" };
const ROTULOS = {
  aguardando: "Aguardando",
  navegando: "Navegando",
  pensando: "Pensando",
  travou: "Travou",
  desistiu: "Desistiu",
  concluiu: "Concluiu",
};
const COR_ESTADO = {
  aguardando: "#8a93c7",
  navegando: "#4fa3ff",
  pensando: "#ffcc4d",
  travou: "#ff5a5f",
  desistiu: "#7d7d8c",
  concluiu: "#3ddc84",
};
const CONTORNO = "#21182e";

const esc = (t) =>
  String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// ---------------------------------------------------------------------------
// Aparência das personas (derivada do perfil, sempre igual para o mesmo id)
// ---------------------------------------------------------------------------
function hash(s) {
  let h = 2166136261;
  for (const c of s) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const PELES = {
  branca: ["#f7d2b3", "#dcae8c"],
  parda: ["#cf9466", "#ad7650"],
  preta: ["#80502f", "#613a21"],
  amarela: ["#f3d6aa", "#d6b486"],
  "indígena": ["#b98052", "#98623b"],
};
const CAMISAS = ["#e4572e", "#20b2a4", "#4f7cff", "#ffb400", "#9b5de5", "#f15bb5", "#00a86b", "#ff7a00", "#3a86ff", "#d62839"];
const CALCAS = ["#2f3150", "#3d405b", "#22577a", "#5c4033", "#4a4e69", "#1f3b4d"];
const CABELOS = ["#2b1a10", "#4a2c17", "#171717", "#7b4a1e", "#3b2414", "#5a3a22"];

function escurecer(hex, f = 0.72) {
  const n = parseInt(hex.slice(1), 16);
  const c = (s) => Math.round(((n >> s) & 255) * f);
  return `rgb(${c(16)},${c(8)},${c(0)})`;
}

const visuais = new Map();
function visual(p) {
  if (visuais.has(p.id)) return visuais.get(p.id);
  const h = hash(p.id);
  const [pele, peleSombra] = PELES[p.raca_cor] ?? PELES.parda;
  const acess = (p.tecnologia?.acessibilidade ?? []).join(" ").toLowerCase();
  const fem = p.genero === "feminino";
  let estilo = fem ? ["longo", "cacheado", "longo"][(h >>> 12) % 3] : ["curto", "topete", "curto"][(h >>> 12) % 3];
  if (fem && p.idade >= 60) estilo = "coque";
  if (!fem && p.idade >= 55) estilo = "raspado";
  const camisa = CAMISAS[h % CAMISAS.length];
  const v = {
    pele,
    peleSombra,
    camisa,
    camisaSombra: escurecer(camisa),
    calca: CALCAS[(h >>> 4) % CALCAS.length],
    cabelo: p.idade >= 65 ? "#e2e2e2" : p.idade >= 55 ? "#a3a3a3" : CABELOS[(h >>> 8) % CABELOS.length],
    estilo,
    oculos: /vis[aã]o|presbiop|óculos|oculos|leitor de tela/.test(acess),
    fase: (h % 1000) / 1000,
  };
  visuais.set(p.id, v);
  return v;
}

// ---------------------------------------------------------------------------
// Sprites dos bonecos: desenhados uma vez num canvas pequeno, com contorno, e reaproveitados
// ---------------------------------------------------------------------------
const SPRITE_L = 48;
const SPRITE_A = 60;
const PE_Y = 57; // linha dos pés dentro do sprite
const sprites = new Map();

/**
 * pose: "em_pe" | "sentado"; vista: "frente" (olhando para baixo-esquerda) | "costas" (para cima-direita)
 * quadro: 0/1 (passo ou digitação); humor: "normal" | "feliz" | "travado"
 */
function sprite(v, pose, vista, quadro, humor) {
  const chave = `${v.camisa}${v.calca}${v.cabelo}${v.estilo}${v.pele}${v.oculos}|${pose}|${vista}|${quadro}|${humor}`;
  if (sprites.has(chave)) return sprites.get(chave);

  const base = document.createElement("canvas");
  base.width = SPRITE_L;
  base.height = SPRITE_A;
  const c = base.getContext("2d");
  const P = (x, y, w, h, cor) => {
    c.fillStyle = cor;
    c.fillRect(x, y, w, h);
  };
  const sentado = pose === "sentado";
  const frente = vista === "frente";
  const oy = sentado ? 6 : 0; // corpo mais baixo quando sentado
  const sobe = PE_Y - 56; // ajuste fino da linha dos pés

  c.translate(0, sobe);

  // pernas
  if (!sentado) {
    const a = quadro ? -2 : 0;
    const b = quadro ? 0 : -2;
    P(18, 41, 5, 11 + a, v.calca);
    P(25, 41, 5, 11 + b, v.calca);
    P(17, 51 + a, 6, 4, "#2a2232");
    P(25, 51 + b, 6, 4, "#2a2232");
  } else if (frente) {
    P(16, 46, 16, 5, v.calca);
    P(17, 50, 5, 3, v.calca);
    P(25, 50, 5, 3, v.calca);
    P(16, 53, 6, 3, "#2a2232");
    P(24, 53, 6, 3, "#2a2232");
  } else {
    P(17, 46, 14, 3, v.calca);
  }
  P(17, 39 + oy, 14, 3, v.calca);

  // tronco
  P(16, 26 + oy, 16, 14, v.camisa);
  P(frente ? 28 : 16, 26 + oy, 4, 14, v.camisaSombra);
  if (frente) {
    P(21, 26 + oy, 6, 2, v.peleSombra);
    P(22, 28 + oy, 4, 1, v.peleSombra);
  }

  // braços
  const balanco = pose === "em_pe" ? (quadro ? 1 : -1) : 0;
  if (sentado && frente) {
    const digita = quadro ? 1 : 0;
    P(12, 27 + oy, 4, 8, v.camisa);
    P(32, 27 + oy, 4, 8, v.camisaSombra);
    P(13, 34 + oy, 7, 3, v.camisa);
    P(28, 34 + oy, 7, 3, v.camisaSombra);
    P(17, 35 + oy - digita, 4, 3, v.pele);
    P(27, 35 + oy + digita - 1, 4, 3, v.pele);
  } else {
    P(12, 27 + oy + balanco, 4, 11, frente ? v.camisa : v.camisaSombra);
    P(32, 27 + oy - balanco, 4, 11, frente ? v.camisaSombra : v.camisa);
    P(12, 38 + oy + balanco, 4, 3, v.pele);
    P(32, 38 + oy - balanco, 4, 3, v.peleSombra);
  }

  // pescoço e cabeça (cabeça grande, cantos arredondados)
  P(21, 24 + oy, 6, 3, v.peleSombra);
  P(16, 9 + oy, 16, 17, v.pele);
  P(15, 10 + oy, 18, 15, v.pele);
  if (frente) P(30, 10 + oy, 3, 15, v.peleSombra);
  else P(15, 10 + oy, 3, 15, v.peleSombra);

  const cab = v.cabelo;
  if (frente) {
    // olhos voltados para baixo-esquerda
    const olho = "#231c2e";
    P(18, 16 + oy, 3, 4, olho);
    P(24, 16 + oy, 3, 4, olho);
    P(18, 16 + oy, 1, 1, "#ffffff");
    P(24, 16 + oy, 1, 1, "#ffffff");
    P(16, 21 + oy, 2, 1, "rgba(255,110,110,.5)");
    P(27, 21 + oy, 2, 1, "rgba(255,110,110,.5)");
    if (humor === "feliz") {
      P(19, 22 + oy, 1, 1, "#7d2f35");
      P(24, 22 + oy, 1, 1, "#7d2f35");
      P(20, 23 + oy, 4, 1, "#7d2f35");
    } else if (humor === "travado") {
      P(21, 22 + oy, 3, 3, "#5a1d22");
      P(17, 14 + oy, 4, 1, cab);
      P(24, 14 + oy, 4, 1, cab);
    } else {
      P(20, 23 + oy, 4, 1, "#9a4a46");
    }
    P(32, 16 + oy, 2, 4, v.peleSombra); // orelha
    if (v.oculos) {
      const g = "#1d1826";
      for (const x of [17, 23]) {
        P(x, 15 + oy, 5, 1, g);
        P(x, 20 + oy, 5, 1, g);
        P(x, 15 + oy, 1, 6, g);
        P(x + 4, 15 + oy, 1, 6, g);
      }
      P(22, 17 + oy, 1, 1, g);
    }
    // cabelo (frente)
    if (v.estilo === "raspado") {
      P(16, 8 + oy, 16, 3, cab);
      P(31, 10 + oy, 2, 4, cab);
    } else if (v.estilo === "cacheado") {
      P(13, 6 + oy, 22, 7, cab);
      P(12, 9 + oy, 3, 15, cab);
      P(33, 9 + oy, 3, 15, cab);
      P(14, 5 + oy, 4, 1, cab);
      P(20, 4 + oy, 6, 2, cab);
      P(29, 5 + oy, 4, 1, cab);
      P(16, 12 + oy, 6, 2, cab);
    } else {
      P(15, 7 + oy, 18, 5, cab);
      P(30, 10 + oy, 3, 7, cab);
      P(16, 12 + oy, 10, 2, cab);
      if (v.estilo === "topete") P(17, 4 + oy, 11, 4, cab);
      if (v.estilo === "longo") {
        P(14, 10 + oy, 3, 19, cab);
        P(31, 10 + oy, 3, 19, cab);
      }
      if (v.estilo === "coque") {
        P(19, 2 + oy, 9, 6, cab);
        P(20, 1 + oy, 7, 1, cab);
      }
    }
  } else {
    // vista de costas: a cabeça é quase só cabelo
    P(15, 7 + oy, 18, 16, cab);
    P(14, 16 + oy, 2, 4, v.peleSombra); // orelha
    if (v.estilo === "raspado") {
      P(16, 15 + oy, 16, 7, v.pele);
      P(16, 15 + oy, 3, 7, v.peleSombra);
      P(15, 7 + oy, 18, 3, cab);
      P(15, 10 + oy, 18, 5, cab);
    }
    if (v.estilo === "longo") P(15, 22 + oy, 18, 9, cab);
    if (v.estilo === "cacheado") {
      P(12, 5 + oy, 24, 20, cab);
      P(20, 4 + oy, 6, 1, cab);
    }
    if (v.estilo === "coque") {
      P(19, 2 + oy, 9, 6, cab);
      P(20, 1 + oy, 7, 1, cab);
    }
    if (v.estilo === "topete") P(17, 4 + oy, 11, 4, cab);
  }

  // contorno: silhueta escura deslocada 1px em volta do desenho
  const silhueta = document.createElement("canvas");
  silhueta.width = SPRITE_L;
  silhueta.height = SPRITE_A;
  const s = silhueta.getContext("2d");
  s.drawImage(base, 0, 0);
  s.globalCompositeOperation = "source-in";
  s.fillStyle = CONTORNO;
  s.fillRect(0, 0, SPRITE_L, SPRITE_A);

  const final = document.createElement("canvas");
  final.width = SPRITE_L;
  final.height = SPRITE_A;
  const f = final.getContext("2d");
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) f.drawImage(silhueta, dx, dy);
  f.drawImage(base, 0, 0);

  sprites.set(chave, final);
  return final;
}

function humorDe(estadoP) {
  return estadoP === "concluiu" ? "feliz" : estadoP === "travou" || estadoP === "desistiu" ? "travado" : "normal";
}

/** Desenha um boneco com os pés em (x, y) no contexto c. */
function desenharBoneco(c, x, y, v, { pose, vista, espelhar, quadro, estadoP }) {
  const img = sprite(v, pose, vista, quadro, humorDe(estadoP));
  c.save();
  if (estadoP === "desistiu") c.filter = "grayscale(1) brightness(.85)";
  c.translate(Math.round(x), Math.round(y) - PE_Y);
  if (espelhar) c.scale(-1, 1);
  c.drawImage(img, -SPRITE_L / 2, 0);
  c.restore();
}

// ---------------------------------------------------------------------------
// Geometria isométrica
// ---------------------------------------------------------------------------
const W = 320;
const H = 258;
const OX = 152;
const OY = 102;
const LARGURA = 9; // tiles em x
const PROFUNDIDADE = 8; // tiles em y
const ALTURA_PAREDE = 76;
const ESPESSURA_PISO = 9;
const MESA = { x1: 3, x2: 8, y1: 3, y2: 5, h: 15 };
const ASSENTO = 9;
const PORTA = { tx: 0.35, ty: 6.95 };
const CORREDOR = 1.7;

const iso = (tx, ty, h = 0) => [OX + (tx - ty) * 16, OY + (tx + ty) * 8 - h];

function poligono(pontos, cor, borda = null) {
  ctx.beginPath();
  pontos.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = cor;
  ctx.fill();
  if (borda) {
    ctx.strokeStyle = borda;
    ctx.lineWidth = 1;
    ctx.lineJoin = "round";
    ctx.stroke();
  }
}

function px(x, y, w, h, cor, c = ctx) {
  c.fillStyle = cor;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}

const quadrado = (x1, y1, x2, y2, h = 0) => [iso(x1, y1, h), iso(x2, y1, h), iso(x2, y2, h), iso(x1, y2, h)];
const paredeDireita = (x1, x2, h1, h2) => [iso(x1, 0, h1), iso(x2, 0, h1), iso(x2, 0, h2), iso(x1, 0, h2)];
const paredeEsquerda = (y1, y2, h1, h2) => [iso(0, y1, h1), iso(0, y2, h1), iso(0, y2, h2), iso(0, y1, h2)];

/** Caixa isométrica com as 3 faces visíveis e contorno: a base de todos os móveis. */
function caixa(x1, y1, x2, y2, h0, h1, [topo, esquerda, direita], borda = CONTORNO) {
  poligono([iso(x1, y2, h1), iso(x2, y2, h1), iso(x2, y2, h0), iso(x1, y2, h0)], esquerda, borda);
  poligono([iso(x2, y1, h1), iso(x2, y2, h1), iso(x2, y2, h0), iso(x2, y1, h0)], direita, borda);
  poligono(quadrado(x1, y1, x2, y2, h1), topo, borda);
}

// Lugares à mesa, intercalando fileira de trás e da frente, do centro para as pontas.
const LUGARES = [5.5, 4.5, 6.5, 3.5, 7.5].flatMap((tx) => [
  { tx, ty: 2.3, fila: "tras" },
  { tx, ty: 5.7, fila: "frente" },
]);

// ---------------------------------------------------------------------------
// Cenário fixo (piso, paredes e decoração presa às paredes)
// ---------------------------------------------------------------------------
function desenharCenario() {
  ctx.clearRect(0, 0, W, H);

  // laje do piso flutuando
  poligono(
    [iso(0, PROFUNDIDADE), iso(LARGURA, PROFUNDIDADE), iso(LARGURA, PROFUNDIDADE, -ESPESSURA_PISO), iso(0, PROFUNDIDADE, -ESPESSURA_PISO)],
    "#7b5a3f",
    CONTORNO,
  );
  poligono(
    [iso(LARGURA, 0), iso(LARGURA, PROFUNDIDADE), iso(LARGURA, PROFUNDIDADE, -ESPESSURA_PISO), iso(LARGURA, 0, -ESPESSURA_PISO)],
    "#5f4430",
    CONTORNO,
  );

  // piso de tacos
  for (let tx = 0; tx < LARGURA; tx++) {
    for (let ty = 0; ty < PROFUNDIDADE; ty++) {
      poligono(quadrado(tx, ty, tx + 1, ty + 1), (tx + ty) % 2 ? "#c8975f" : "#d4a46b", "rgba(110,70,35,.35)");
    }
  }
  poligono(quadrado(0, 0, LARGURA, PROFUNDIDADE), "rgba(0,0,0,0)", CONTORNO);

  // paredes com espessura
  const topoParede = "#c7cdf5";
  poligono(paredeEsquerda(0, PROFUNDIDADE, 0, ALTURA_PAREDE), "#9aa4e6", CONTORNO);
  poligono(paredeDireita(0, LARGURA, 0, ALTURA_PAREDE), "#7f8bd6", CONTORNO);
  poligono(paredeEsquerda(0, PROFUNDIDADE, 0, 6), "#636db8", CONTORNO);
  poligono(paredeDireita(0, LARGURA, 0, 6), "#525ca3", CONTORNO);
  poligono(
    [iso(0, PROFUNDIDADE, ALTURA_PAREDE), iso(0, 0, ALTURA_PAREDE), iso(-0.35, -0.35, ALTURA_PAREDE), iso(-0.35, PROFUNDIDADE, ALTURA_PAREDE)],
    topoParede,
    CONTORNO,
  );
  poligono(
    [iso(0, 0, ALTURA_PAREDE), iso(LARGURA, 0, ALTURA_PAREDE), iso(LARGURA, -0.35, ALTURA_PAREDE), iso(-0.35, -0.35, ALTURA_PAREDE)],
    topoParede,
    CONTORNO,
  );
  poligono(
    [iso(0, PROFUNDIDADE, 0), iso(0, PROFUNDIDADE, ALTURA_PAREDE), iso(-0.35, PROFUNDIDADE, ALTURA_PAREDE), iso(-0.35, PROFUNDIDADE, 0)],
    "#6f7ac4",
    CONTORNO,
  );
  poligono(
    [iso(LARGURA, 0, 0), iso(LARGURA, 0, ALTURA_PAREDE), iso(LARGURA, -0.35, ALTURA_PAREDE), iso(LARGURA, -0.35, 0)],
    "#5a65b0",
    CONTORNO,
  );

  // janela grande (parede direita)
  poligono(paredeDireita(4.9, 7.6, 22, 60), "#eef1ff", CONTORNO);
  poligono(paredeDireita(5.1, 6.15, 25, 57), "#8fd3ff", CONTORNO);
  poligono(paredeDireita(6.35, 7.4, 25, 57), "#8fd3ff", CONTORNO);
  poligono(paredeDireita(5.3, 5.6, 38, 55), "rgba(255,255,255,.6)");
  poligono(paredeDireita(6.55, 6.85, 38, 55), "rgba(255,255,255,.6)");
  poligono(paredeDireita(4.8, 7.7, 20, 23), "#d9def7", CONTORNO);

  // quadro branco com post-its (parede direita)
  poligono(paredeDireita(1.1, 4.1, 20, 54), "#fbfcff", CONTORNO);
  poligono(paredeDireita(1.1, 4.1, 18, 21), "#9aa3c7", CONTORNO);
  [
    [1.4, 42, "#ffd84d"], [1.95, 44, "#ff8fab"], [2.5, 41, "#7ee0a8"], [3.1, 43, "#7cc4ff"],
    [1.6, 29, "#7cc4ff"], [2.2, 27, "#ffd84d"], [2.8, 29, "#ff8fab"], [3.4, 28, "#ffd84d"],
  ].forEach(([x, h, cor]) => poligono(paredeDireita(x, x + 0.42, h, h + 7), cor, "rgba(0,0,0,.25)"));

  // relógio (parede direita)
  const [rx, ry] = iso(8.3, 0, 58);
  px(rx - 4, ry - 4, 8, 8, CONTORNO);
  px(rx - 3, ry - 3, 6, 6, "#ffffff");
  px(rx, ry - 2, 1, 3, CONTORNO);
  px(rx, ry, 2, 1, CONTORNO);

  // quadro colorido (parede esquerda)
  poligono(paredeEsquerda(3.3, 5.1, 26, 54), "#2a2f5c", CONTORNO);
  poligono(paredeEsquerda(3.5, 4.15, 30, 50), "#ffcc4d");
  poligono(paredeEsquerda(4.25, 4.9, 30, 50), "#ff6b6b");
  poligono(paredeEsquerda(3.5, 4.9, 30, 36), "#4fa3ff");

  // porta (parede esquerda)
  poligono(paredeEsquerda(6.25, 7.65, 0, 48), "#5d3d22", CONTORNO);
  poligono(paredeEsquerda(6.4, 7.5, 2, 45), "#8a5a32", CONTORNO);
  poligono(paredeEsquerda(6.55, 7.35, 26, 42), "#9c6a3e");
  poligono(paredeEsquerda(6.55, 7.35, 6, 22), "#9c6a3e");
  const [mx, my] = iso(0, 7.3, 22);
  px(mx - 1, my, 3, 3, "#ffcc4d");

  // tapete
  poligono(quadrado(2.2, 1.5, 8.8, 6.5), "#4a3f9c", CONTORNO);
  poligono(quadrado(2.45, 1.75, 8.55, 6.25), "#5d52b6");
  poligono(quadrado(2.75, 2.05, 8.25, 5.95), "#4a3f9c");
}

// ---------------------------------------------------------------------------
// Móveis (entram na ordenação de profundidade junto com os bonecos)
// ---------------------------------------------------------------------------
function moveisFixos() {
  return [
    { ty: 1.0, desenhar: estante },
    { ty: 0.6, desenhar: () => planta(0.55, 0.45) },
    { ty: 0.7, desenhar: bebedouro },
    { ty: 3.2, desenhar: luminaria },
    { ty: 5.75, desenhar: () => planta(0.45, 5.75) },
    { ty: 4.4, desenhar: sofa },
    { ty: 4.0, desenhar: mesa },
  ];
}

function estante() {
  caixa(0, 0.9, 0.55, 2.7, 0, 46, ["#a8693a", "#8a5530", "#b97a46"]);
  const livros = ["#e4572e", "#4f7cff", "#ffb400", "#20b2a4", "#9b5de5", "#f15bb5", "#00a86b"];
  [10, 25, 39].forEach((h, prateleira) => {
    let y = 1.0;
    let i = prateleira * 2;
    while (y < 2.55) {
      const largura = 0.14 + ((i * 7) % 3) * 0.04;
      const altura = 9 + ((i * 5) % 3);
      poligono(
        [iso(0.56, y, h), iso(0.56, y + largura, h), iso(0.56, y + largura, h + altura), iso(0.56, y, h + altura)],
        livros[i % livros.length],
        "rgba(0,0,0,.35)",
      );
      y += largura + 0.03;
      i++;
    }
    poligono([iso(0.56, 0.9, h - 2), iso(0.56, 2.7, h - 2), iso(0.56, 2.7, h), iso(0.56, 0.9, h)], "#6f4325");
  });
}

function planta(tx, ty) {
  caixa(tx - 0.28, ty - 0.28, tx + 0.28, ty + 0.28, 0, 11, ["#d9784e", "#b85c36", "#c96a42"]);
  const [x, y] = iso(tx, ty, 11);
  const folhas = [
    [-9, -10, 7, 9, "#3dbb6d"], [2, -14, 7, 12, "#2f9e5b"], [-4, -22, 7, 12, "#3dbb6d"],
    [-12, -4, 6, 5, "#2f9e5b"], [6, -6, 6, 6, "#3dbb6d"], [-1, -28, 4, 7, "#55d184"],
  ];
  folhas.forEach(([dx, dy, w, h]) => px(x + dx - 1, y + dy - 1, w + 2, h + 2, CONTORNO));
  folhas.forEach(([dx, dy, w, h, cor]) => px(x + dx, y + dy, w, h, cor));
}

function bebedouro() {
  caixa(8.15, 0.15, 8.75, 0.75, 0, 24, ["#e8ecf7", "#bfc6dd", "#d4daec"]);
  caixa(8.25, 0.25, 8.65, 0.65, 24, 40, ["#bfe6ff", "#6fb8f0", "#8fcbf5"]);
  const [x, y] = iso(8.45, 0.75, 14);
  px(x - 2, y, 3, 2, "#4f7cff");
}

function luminaria() {
  const [x, y] = iso(8.55, 3.2);
  px(x - 4, y - 2, 9, 3, CONTORNO);
  px(x - 1, y - 40, 3, 39, CONTORNO);
  px(x, y - 40, 1, 39, "#8a8fa8");
  px(x - 7, y - 50, 15, 11, CONTORNO);
  px(x - 6, y - 49, 13, 9, "#ffe39a");
  ctx.fillStyle = "rgba(255,230,150,.12)";
  ctx.beginPath();
  ctx.ellipse(x, y - 4, 22, 9, 0, 0, Math.PI * 2);
  ctx.fill();
}

function sofa() {
  // encostado na parede da esquerda, virado para a mesa
  const cores = ["#f06a40", "#b8401d", "#cc4b24"];
  caixa(0, 3.2, 0.3, 5.4, 0, 22, cores);
  caixa(0.3, 3.2, 0.85, 5.4, 0, 9, ["#e4572e", "#b8401d", "#cc4b24"]);
  caixa(0.3, 3.2, 0.85, 3.45, 9, 15, cores);
  caixa(0.3, 5.15, 0.85, 5.4, 9, 15, cores);
}

function mesa() {
  const { x1, x2, y1, y2, h } = MESA;
  const pe = ["#7a4a2a", "#5e3820", "#6b3f22"];
  for (const [tx, ty] of [[x1 + 0.1, y1 + 0.1], [x2 - 0.25, y1 + 0.1], [x1 + 0.1, y2 - 0.25], [x2 - 0.25, y2 - 0.25]]) {
    caixa(tx, ty, tx + 0.15, ty + 0.15, 0, h - 3, pe);
  }
  caixa(x1, y1, x2, y2, h - 3, h, ["#dc9a5e", "#a8653a", "#8f532e"]);
  poligono(quadrado(x1 + 0.2, y1 + 0.2, x2 - 0.2, y2 - 0.2, h), "#e5a76c");
}

function cadeiraAssento(l) {
  const o = 0.3;
  const pe = ["#2b3373", "#20275c", "#252c66"];
  for (const [dx, dy] of [[-o + 0.05, o - 0.12], [o - 0.12, o - 0.12], [o - 0.12, -o + 0.05]]) {
    caixa(l.tx + dx, l.ty + dy, l.tx + dx + 0.07, l.ty + dy + 0.07, 0, ASSENTO - 2, pe);
  }
  caixa(l.tx - o, l.ty - o, l.tx + o, l.ty + o, ASSENTO - 2, ASSENTO, ["#5b77e6", "#3a52b8", "#4562cc"]);
}

function cadeiraEncosto(l) {
  const o = 0.3;
  const [y1, y2] = l.fila === "tras" ? [l.ty - o, l.ty - o + 0.09] : [l.ty + o - 0.09, l.ty + o];
  const altura = l.fila === "tras" ? 17 : 9; // encosto baixo na frente, para não esconder ninguém
  caixa(l.tx - o, y1, l.tx + o, y2, ASSENTO, ASSENTO + altura, ["#6a86f0", "#3a52b8", "#4562cc"]);
}

function notebook(l, estadoP) {
  const cor = COR_ESTADO[estadoP] ?? COR_ESTADO.aguardando;
  const h = MESA.h;
  const ly = l.fila === "tras" ? 3.45 : 4.55;
  caixa(l.tx - 0.27, ly - 0.18, l.tx + 0.27, ly + 0.18, h, h + 1, ["#4a4f63", "#2f3342", "#383d50"]);
  if (l.fila === "frente") {
    // tela virada para quem olha a sala
    caixa(l.tx - 0.27, ly - 0.2, l.tx + 0.27, ly - 0.15, h + 1, h + 11, ["#2f3342", cor, "#2f3342"]);
    poligono(
      [iso(l.tx - 0.2, ly - 0.15, h + 3), iso(l.tx + 0.2, ly - 0.15, h + 3), iso(l.tx + 0.2, ly - 0.15, h + 9), iso(l.tx - 0.2, ly - 0.15, h + 9)],
      "rgba(255,255,255,.18)",
    );
  } else {
    // vemos a tampa; a luz da tela escapa por cima
    ctx.globalAlpha = 0.35;
    poligono(
      [iso(l.tx - 0.34, ly + 0.15, h + 1), iso(l.tx + 0.34, ly + 0.15, h + 1), iso(l.tx + 0.34, ly + 0.15, h + 14), iso(l.tx - 0.34, ly + 0.15, h + 14)],
      cor,
    );
    ctx.globalAlpha = 1;
    caixa(l.tx - 0.27, ly + 0.15, l.tx + 0.27, ly + 0.2, h + 1, h + 11, ["#c3c9d9", "#a3abbf", "#b3bacb"]);
    const [x, y] = iso(l.tx, ly + 0.2, h + 6);
    px(x - 1, y - 1, 3, 3, cor);
  }
}

// ---------------------------------------------------------------------------
// Personas em cena: posição, caminhada da porta até a cadeira e de volta
// ---------------------------------------------------------------------------
const entidades = new Map(); // id -> { tx, ty, caminho, alvo, saindo, vista, espelhar }
const VELOCIDADE = 2.6; // tiles por segundo

function participanteDe(id) {
  return estado.teste?.participantes.find((p) => p.id === id);
}

function distribuir() {
  const ordem = [...new Set([...(estado.teste?.participantes.map((p) => p.id) ?? []), ...estado.selecao])].filter((id) =>
    porId.has(id),
  );
  const alvos = new Map();
  ordem.slice(0, LUGARES.length).forEach((id, i) => alvos.set(id, { tx: LUGARES[i].tx, ty: LUGARES[i].ty, lugar: LUGARES[i] }));
  const resto = ordem.slice(LUGARES.length);
  const passo = 0.7;
  const inicio = 2.6;
  resto.forEach((id, i) => alvos.set(id, { tx: inicio + i * passo, ty: 6.9 + (i % 2) * 0.35, lugar: null }));
  return alvos;
}

function rota(de, para) {
  const pontos = [];
  if (Math.abs(de.tx - CORREDOR) > 0.05) pontos.push({ tx: CORREDOR, ty: de.ty });
  if (Math.abs(de.ty - para.ty) > 0.05) pontos.push({ tx: CORREDOR, ty: para.ty });
  pontos.push({ tx: para.tx, ty: para.ty });
  return pontos;
}

function sincronizarEntidades(instantaneo) {
  const alvos = distribuir();
  for (const [id, alvo] of alvos) {
    const e = entidades.get(id);
    if (!e) {
      entidades.set(
        id,
        instantaneo
          ? { tx: alvo.tx, ty: alvo.ty, caminho: [], alvo, saindo: false }
          : { tx: PORTA.tx, ty: PORTA.ty, caminho: rota(PORTA, alvo), alvo, saindo: false },
      );
    } else if (e.saindo || e.alvo?.tx !== alvo.tx || e.alvo?.ty !== alvo.ty) {
      e.saindo = false;
      e.alvo = alvo;
      e.caminho = rota(e, alvo);
    }
  }
  for (const [id, e] of entidades) {
    if (!alvos.has(id) && !e.saindo) {
      e.saindo = true;
      e.alvo = null;
      e.caminho = [...rota(e, { tx: CORREDOR, ty: PORTA.ty }), { tx: PORTA.tx, ty: PORTA.ty }];
    }
  }
}

function moverEntidades(dt) {
  for (const [id, e] of entidades) {
    let restante = VELOCIDADE * dt;
    while (restante > 0 && e.caminho.length) {
      const alvo = e.caminho[0];
      const dx = alvo.tx - e.tx;
      const dy = alvo.ty - e.ty;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.001) {
        if (Math.abs(dy) >= Math.abs(dx)) {
          e.vista = dy > 0 ? "frente" : "costas";
          e.espelhar = false;
        } else {
          e.vista = dx > 0 ? "frente" : "costas";
          e.espelhar = true;
        }
      }
      if (dist <= restante) {
        e.tx = alvo.tx;
        e.ty = alvo.ty;
        e.caminho.shift();
        restante -= dist;
      } else {
        e.tx += (dx / dist) * restante;
        e.ty += (dy / dist) * restante;
        restante = 0;
      }
    }
    if (!e.caminho.length) {
      if (e.saindo) entidades.delete(id);
      else if (e.alvo?.lugar) {
        e.vista = e.alvo.lugar.fila === "tras" ? "frente" : "costas";
        e.espelhar = false;
      } else {
        e.vista = "frente";
        e.espelhar = false;
      }
    }
  }
}

function movimento(id, estadoP, t) {
  const fase = visual(porId.get(id)).fase * 1000;
  const desde = t - (ultimaMudanca.get(id) ?? -1e9);
  switch (estadoP) {
    case "navegando":
      return { dx: 0, dy: 0, quadro: Math.floor((t + fase) / 160) % 2 };
    case "travou":
      return { dx: desde < 1500 || Math.floor(t / 2200) % 3 === 0 ? (Math.floor(t / 70) % 2 ? 1 : -1) : 0, dy: 0, quadro: 0 };
    case "concluiu":
      return { dx: 0, dy: desde < 2600 ? -Math.round(Math.abs(Math.sin(t / 140)) * 6) : 0, quadro: 0 };
    case "desistiu":
      return { dx: 0, dy: 1, quadro: 0 };
    case "pensando":
      return { dx: 0, dy: Math.floor((t + fase) / 700) % 2 ? -1 : 0, quadro: 0 };
    default:
      return { dx: 0, dy: Math.floor((t + fase) / 1100) % 2 ? -1 : 0, quadro: 0 };
  }
}

// ---------------------------------------------------------------------------
// Composição da cena, ordenada por profundidade
// ---------------------------------------------------------------------------
let caixasClique = [];
let ancoras = [];

function desenharSala(t) {
  desenharCenario();
  caixasClique = [];
  ancoras = [];
  const itens = moveisFixos();
  const comTeste = Boolean(estado.teste);
  const ocupantes = new Map();
  for (const [id, e] of entidades) if (!e.caminho.length && e.alvo?.lugar) ocupantes.set(e.alvo.lugar, id);

  for (const l of LUGARES) {
    const encostoAtras = l.fila === "tras";
    itens.push({ ty: encostoAtras ? l.ty - 0.31 : l.ty + 0.31, desenhar: () => cadeiraEncosto(l) });
    itens.push({ ty: l.ty - 0.02, desenhar: () => cadeiraAssento(l) });
    const id = ocupantes.get(l);
    if (comTeste && id) itens.push({ ty: 4.01, desenhar: () => notebook(l, participanteDe(id)?.estado ?? "aguardando") });
  }

  for (const [id, e] of entidades) {
    const sentado = !e.caminho.length && Boolean(e.alvo?.lugar);
    const andando = e.caminho.length > 0;
    itens.push({
      ty: e.ty + 0.001,
      tx: e.tx,
      desenhar: () => {
        const estadoP = participanteDe(id)?.estado ?? "aguardando";
        const m = andando ? { dx: 0, dy: 0, quadro: Math.floor(t / 140) % 2 } : movimento(id, estadoP, t);
        const [x, y] = iso(e.tx, e.ty);
        const pe = sentado ? y + m.dy : y;
        desenharBoneco(ctx, x + m.dx, pe, visual(porId.get(id)), {
          pose: sentado ? "sentado" : "em_pe",
          vista: e.vista ?? "frente",
          espelhar: e.espelhar,
          quadro: m.quadro,
          estadoP,
        });
        const topo = pe - (sentado ? 47 : 53);
        caixasClique.push({ id, x: x - 14, y: topo, w: 28, h: pe - topo });
        ancoras.push({ id, x: x + m.dx, y: topo });
        if (id === ativa) setaDestaque(x, topo, t);
      },
    });
  }

  itens.sort((a, b) => a.ty - b.ty || (a.tx ?? 0) - (b.tx ?? 0));
  itens.forEach((item) => item.desenhar());
  $("#vazio").hidden = entidades.size > 0;
}

function setaDestaque(x, topo, t) {
  const y = Math.round(topo - 9 + Math.sin(t / 160) * 2);
  const linhas = [[-4, 9], [-3, 7], [-2, 5], [-1, 3], [0, 1]];
  linhas.forEach(([dx, w], i) => px(x + dx - 1, y + i - 1, w + 2, 3, CONTORNO));
  linhas.forEach(([dx, w], i) => px(x + dx, y + i, w, 1, "#ffcc4d"));
}

// ---------------------------------------------------------------------------
// Etiquetas e balões (HTML por cima do canvas, para o texto ficar nítido)
// ---------------------------------------------------------------------------
const elementos = new Map(); // id -> { etiqueta, balao }
let escalaAtual = 1;

function atualizarSobreposicao(t) {
  const ox = cena.offsetLeft;
  const oy = cena.offsetTop;
  const vistos = new Set();

  for (const { id, x, y } of ancoras) {
    vistos.add(id);
    let el = elementos.get(id);
    if (!el) {
      el = { etiqueta: document.createElement("div"), balao: document.createElement("div") };
      el.etiqueta.className = "etiqueta";
      el.balao.className = "balao";
      sobreposicao.append(el.etiqueta, el.balao);
      elementos.set(id, el);
    }
    const p = porId.get(id);
    const part = participanteDe(id);
    const sx = ox + x * escalaAtual;
    const sy = oy + y * escalaAtual;

    const mostrarNome = id === ativa || id === sobMouse;
    el.etiqueta.hidden = !mostrarNome;
    if (mostrarNome) {
      const nome = p.apelido ?? p.nome.split(" ")[0];
      if (el.etiqueta.textContent !== nome) el.etiqueta.textContent = nome;
      el.etiqueta.classList.toggle("ativa", id === ativa);
      el.etiqueta.style.left = `${sx}px`;
      el.etiqueta.style.top = `${sy - (id === ativa ? 12 : 3) * escalaAtual}px`;
    }

    const recente = t - (ultimaMudanca.get(id) ?? -1e9) < 7000;
    const temFala = part && part.estado !== "aguardando" && (part.fala || part.estado === "pensando");
    const mostrarBalao = Boolean(temFala && (recente || id === ativa || id === sobMouse));
    el.balao.hidden = !mostrarBalao;
    if (mostrarBalao) {
      const texto = part.fala || "…";
      const chave = `${part.estado}|${texto}`;
      if (el.balao.dataset.chave !== chave) {
        el.balao.dataset.chave = chave;
        el.balao.dataset.estado = part.estado;
        el.balao.innerHTML = `<span class="icone">${ICONES[part.estado]}</span>${esc(texto)}`;
      }
      el.balao.style.left = `${sx}px`;
      el.balao.style.top = `${sy - (mostrarNome ? 26 : 4) * escalaAtual}px`;
    }
  }

  for (const [id, el] of elementos) {
    if (!vistos.has(id)) {
      el.etiqueta.remove();
      el.balao.remove();
      elementos.delete(id);
    }
  }
}

// ---------------------------------------------------------------------------
// Laço de animação e escala
// ---------------------------------------------------------------------------
function ajustarEscala() {
  escalaAtual = Math.max(0.6, Math.min((palco.clientWidth - 24) / W, (palco.clientHeight - 24) / H));
  const k = Math.max(1, Math.ceil(escalaAtual * (window.devicePixelRatio || 1)));
  cena.width = W * k;
  cena.height = H * k;
  cena.style.width = `${Math.round(W * escalaAtual)}px`;
  cena.style.height = `${Math.round(H * escalaAtual)}px`;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.imageSmoothingEnabled = false;
}
new ResizeObserver(ajustarEscala).observe(palco);

let ultimoQuadro = 0;
function quadro(t) {
  const dt = Math.min(0.1, (t - (ultimoQuadro || t)) / 1000);
  ultimoQuadro = t;
  moverEntidades(dt);
  desenharSala(t);
  atualizarSobreposicao(t);
  requestAnimationFrame(quadro);
}

function alvoNoPonto(evento) {
  const r = cena.getBoundingClientRect();
  const x = ((evento.clientX - r.left) / r.width) * W;
  const y = ((evento.clientY - r.top) / r.height) * H;
  for (let i = caixasClique.length - 1; i >= 0; i--) {
    const c = caixasClique[i];
    if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return c.id;
  }
  return null;
}

cena.addEventListener("mousemove", (e) => {
  sobMouse = alvoNoPonto(e);
  cena.style.cursor = sobMouse ? "pointer" : "default";
});
cena.addEventListener("mouseleave", () => (sobMouse = null));
cena.addEventListener("click", (e) => {
  const id = alvoNoPonto(e);
  if (id) abrirFicha(id);
});

// ---------------------------------------------------------------------------
// Retratos (lista: cabeça e ombros; ficha: corpo inteiro)
// ---------------------------------------------------------------------------
function retrato(p, estadoP, corpoInteiro = false) {
  const img = sprite(visual(p), "em_pe", "frente", 0, humorDe(estadoP));
  const c = document.createElement("canvas");
  const cx = c.getContext("2d");
  if (corpoInteiro) {
    c.width = SPRITE_L;
    c.height = SPRITE_A;
    if (estadoP === "desistiu") cx.filter = "grayscale(1)";
    cx.drawImage(img, 0, 0);
  } else {
    c.width = 28;
    c.height = 28;
    if (estadoP === "desistiu") cx.filter = "grayscale(1)";
    cx.drawImage(img, 10, 0, 28, 28, 0, 0, 28, 28);
  }
  return c;
}

// ---------------------------------------------------------------------------
// Lista de personas (esquerda)
// ---------------------------------------------------------------------------
const emTeste = () => estado.teste?.status === "em_andamento";

function renderLista() {
  const termo = normalizar($("#busca").value);
  const lista = $("#lista-personas");
  lista.replaceChildren();
  const travado = emTeste();
  $("#contagem").textContent = `${estado.selecao.length} na sala`;
  $("#todas").disabled = travado || estado.selecao.length === personas.length;
  $("#limpar").disabled = travado || estado.selecao.length === 0;

  for (const p of personas) {
    const texto = normalizar([p.nome, p.apelido, p.profissao, p.localizacao.cidade, p.localizacao.uf, p.localizacao.regiao, ...(p.metadados.tags ?? [])].join(" "));
    if (termo && !texto.includes(termo)) continue;
    const naSala = estado.selecao.includes(p.id);
    const part = participanteDe(p.id);

    const li = document.createElement("li");
    li.className = "item" + (p.id === ativa ? " ativo" : "");
    li.tabIndex = 0;
    li.append(retrato(p, part?.estado));
    const info = document.createElement("div");
    info.innerHTML = `<div class="nome">${esc(p.apelido ?? p.nome.split(" ")[0])} <span class="sub">· ${p.idade}</span></div>
      <div class="meta">${part ? `<span class="ponto" style="background:${COR_ESTADO[part.estado]}"></span>` : ""}${esc(p.localizacao.cidade)}/${esc(p.localizacao.uf)} · ${esc(p.profissao)}</div>`;
    li.append(info);

    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "chamar";
    botao.setAttribute("aria-pressed", String(naSala));
    botao.textContent = naSala ? "Na sala ✓" : "Chamar";
    botao.disabled = travado;
    botao.title = travado ? "A sala não muda durante o teste" : naSala ? "Tirar da sala" : "Chamar para a sala";
    botao.addEventListener("click", (e) => {
      e.stopPropagation();
      alternar(p.id);
    });
    li.append(botao);

    li.addEventListener("click", () => abrirFicha(p.id));
    li.addEventListener("keydown", (e) => {
      if (e.key === "Enter") abrirFicha(p.id);
    });
    lista.append(li);
  }
}

function normalizar(t) {
  return String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

async function enviarSelecao(ids) {
  try {
    const r = await fetch("api/selecao", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ids }),
    });
    const dados = await r.json();
    if (!r.ok) throw new Error(dados.erro ?? "Não foi possível mudar a sala");
    aplicarEstado(dados);
  } catch (e) {
    aviso(e.message);
  }
}

function alternar(id) {
  const ids = estado.selecao.includes(id) ? estado.selecao.filter((i) => i !== id) : [...estado.selecao, id];
  enviarSelecao(ids);
}

$("#todas").addEventListener("click", () => enviarSelecao(personas.map((p) => p.id)));
$("#limpar").addEventListener("click", () => enviarSelecao([]));
$("#busca").addEventListener("input", renderLista);

function aviso(msg) {
  const el = document.createElement("div");
  el.className = "vazio";
  el.style.top = "14px";
  el.style.bottom = "auto";
  el.style.color = "#ffd0d0";
  el.textContent = msg;
  palco.append(el);
  setTimeout(() => el.remove(), 3500);
}

// ---------------------------------------------------------------------------
// Ficha (direita)
// ---------------------------------------------------------------------------
function abrirFicha(id) {
  ativa = id;
  renderFicha();
  renderLista();
}

const lista = (itens) => (itens?.length ? `<ul>${itens.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : "<p class=\"sub\">—</p>");
const chips = (itens, classe = "") =>
  itens?.length ? `<div class="chips">${itens.map((i) => `<span class="chip ${classe}">${esc(i)}</span>`).join("")}</div>` : "<p class=\"sub\">Nenhuma informada</p>";
const campo = (rotulo, valor) => `<div class="campo"><span>${rotulo}</span><span>${valor}</span></div>`;
const hora = (iso) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const chipEstado = (e) => `<span class="estado-chip" data-estado="${e}">${ICONES[e]} ${ROTULOS[e]}</span>`;

function renderFicha() {
  const ficha = $("#ficha");
  const p = ativa && porId.get(ativa);
  if (!p) return renderPainelTeste(ficha);

  const part = participanteDe(p.id);
  const t = p.tecnologia;
  const c = p.comportamento;
  ficha.innerHTML = `
    <div class="ficha-topo">
      <div id="retrato-ficha"></div>
      <div>
        <h2>${esc(p.nome)}</h2>
        <div class="sub">${p.apelido ? `“${esc(p.apelido)}” · ` : ""}${p.idade} anos · ${esc(p.localizacao.cidade)}/${esc(p.localizacao.uf)}</div>
        <div class="sub">${esc(p.profissao)}</div>
      </div>
      <button type="button" class="fechar" id="fechar-ficha" aria-label="Fechar ficha">✕</button>
    </div>
    <blockquote class="citacao">“${esc(p.citacao)}”</blockquote>

    ${
      part
        ? `<h3>No teste</h3>
      <p>${chipEstado(part.estado)}</p>
      <ul class="linha-tempo">${[...part.historico]
        .reverse()
        .map((ev) => `<li data-estado="${ev.estado}"><b>${ROTULOS[ev.estado]}</b><time>${hora(ev.em)}</time>${ev.fala ? `<q>${esc(ev.fala)}</q>` : ""}</li>`)
        .join("")}</ul>`
        : ""
    }

    <h3>Sobre</h3>
    ${campo("Região", `${esc(p.localizacao.regiao)} · zona ${esc(p.localizacao.zona)}`)}
    ${p.localizacao.bairro ? campo("Bairro", esc(p.localizacao.bairro)) : ""}
    ${campo("Escolaridade", esc(p.escolaridade))}
    ${campo("Renda", `${esc(p.renda_mensal.faixa)} · classe ${esc(p.renda_mensal.classe_social)}`)}
    ${campo("Família", esc(p.familia))}
    <p>${esc(p.rotina)}</p>

    <h3>Tecnologia</h3>
    ${campo("Aparelho", esc(t.dispositivo_principal))}
    ${campo("Sistema", esc(t.sistema))}
    ${campo("Conexão", esc(t.conexao))}
    ${campo("Letramento", `<span class="nivel">${esc(t.letramento_digital)}</span>`)}
    <p class="sub">Apps mais usados</p>${chips(t.apps_mais_usados)}
    ${t.meios_de_pagamento ? `<p class="sub">Pagamento</p>${chips(t.meios_de_pagamento)}` : ""}

    <h3>Acessibilidade</h3>
    ${chips(t.acessibilidade, "alerta")}

    <h3>Comportamento</h3>
    ${campo("Paciência", `<span class="nivel">${esc(c.paciencia)}</span>`)}
    ${campo("Confiança", `<span class="nivel">${esc(c.confianca_em_tecnologia)}</span>`)}
    <p class="sub">Objetivos</p>${lista(c.objetivos)}
    <p class="sub">Frustrações</p>${lista(c.frustracoes)}
    <p class="sub">Desiste quando…</p>${lista(c.gatilhos_de_abandono)}
    <p class="sub">Como decide</p><p>${esc(c.como_decide)}</p>

    <h3>Voz</h3>
    <p>${esc(p.voz.estilo)}</p>
    ${chips(p.voz.expressoes.map((e) => `“${e}”`))}

    <p class="aviso">Persona fictícia · CPF ${esc(p.cpf)} (inválido de propósito)</p>`;

  const r = retrato(p, part?.estado, true);
  r.style.width = "96px";
  r.style.height = "120px";
  $("#retrato-ficha").replaceWith(r);
  $("#fechar-ficha").addEventListener("click", () => abrirFicha(null));
}

function renderPainelTeste(ficha) {
  const teste = estado.teste;
  if (!teste) {
    ficha.innerHTML = `
      <h2>Como funciona</h2>
      <ol class="passos">
        <li><b>Chame as personas</b> na lista da esquerda. Elas se sentam à mesa.</li>
        <li><b>Clique numa persona</b>, na lista ou na sala, para ver a ficha dela aqui.</li>
        <li>Volte ao Claude e diga que a sala está pronta, por exemplo: <i>“pode começar o teste”</i>.</li>
        <li>Acompanhe ao vivo: cada persona mostra o que está fazendo e falando.</li>
      </ol>
      <h3>Na sala agora</h3>
      <p>${estado.selecao.length ? estado.selecao.map((id) => esc(porId.get(id)?.apelido ?? porId.get(id)?.nome)).join(", ") : '<span class="sub">Ninguém ainda.</span>'}</p>
      <p class="aviso">Todas as personas são fictícias. Usuários sintéticos ajudam numa triagem rápida, mas não substituem testes com pessoas reais.</p>`;
    return;
  }
  const contagem = Object.fromEntries(Object.keys(ROTULOS).map((e) => [e, 0]));
  teste.participantes.forEach((p) => contagem[p.estado]++);
  ficha.innerHTML = `
    <h2>${teste.status === "finalizado" ? "Teste finalizado" : "Teste em andamento"}</h2>
    ${campo("Tarefa", esc(teste.tarefa))}
    ${campo("Solução", esc(teste.alvo))}
    ${campo("Início", hora(teste.iniciado_em))}
    <div class="contadores">${Object.keys(ROTULOS)
      .map((e) => `<div data-estado="${e}"><b>${contagem[e]}</b><span>${ROTULOS[e]}</span></div>`)
      .join("")}</div>
    <h3>Participantes</h3>
    <ul class="participantes">${teste.participantes
      .map((pt) => {
        const p = porId.get(pt.id);
        return `<li data-id="${esc(pt.id)}"><span>${esc(p?.apelido ?? p?.nome ?? pt.id)}</span>${chipEstado(pt.estado)}</li>`;
      })
      .join("")}</ul>
    ${teste.resumo ? `<h3>Resumo</h3><div class="resumo">${esc(teste.resumo)}</div>` : ""}`;
  ficha.querySelectorAll(".participantes li").forEach((li) => li.addEventListener("click", () => abrirFicha(li.dataset.id)));
}

// ---------------------------------------------------------------------------
// Topo
// ---------------------------------------------------------------------------
function renderTopo() {
  const status = $("#status");
  const teste = estado.teste;
  const s = !conectado ? "desconectado" : teste ? teste.status : "sem_teste";
  status.dataset.status = s;
  status.textContent = { desconectado: "Sala desconectada", sem_teste: "Sem teste", em_andamento: "Teste em andamento", finalizado: "Teste finalizado" }[s];
  $("#teste-info").innerHTML = teste
    ? `<div class="linha"><b>Tarefa:</b> ${esc(teste.tarefa)}</div><div class="linha"><b>Solução:</b> ${esc(teste.alvo)}</div>`
    : `<div class="linha">Chame as personas e peça ao Claude para começar o teste.</div>`;
}

// ---------------------------------------------------------------------------
// Sincronização com o servidor
// ---------------------------------------------------------------------------
function aplicarEstado(novo) {
  const agora = performance.now();
  const antigos = new Map((estado.teste?.participantes ?? []).map((p) => [p.id, p.historico.length]));
  for (const p of novo.teste?.participantes ?? []) {
    if (p.historico.length !== antigos.get(p.id)) ultimaMudanca.set(p.id, agora);
  }
  estado = novo;
  sincronizarEntidades(!sincronizado);
  sincronizado = true;
  renderTopo();
  renderLista();
  renderFicha();
}

function conectar() {
  const fonte = new EventSource("eventos");
  fonte.onopen = () => {
    conectado = true;
    renderTopo();
  };
  fonte.onmessage = (e) => {
    conectado = true;
    aplicarEstado(JSON.parse(e.data));
  };
  fonte.onerror = () => {
    conectado = false;
    renderTopo();
  };
}

async function iniciar() {
  personas = await (await fetch("api/personas")).json();
  porId = new Map(personas.map((p) => [p.id, p]));
  ajustarEscala();
  renderTopo();
  renderLista();
  renderFicha();
  conectar();
  requestAnimationFrame(quadro);
}

iniciar().catch((e) => {
  conectado = false;
  renderTopo();
  aviso(`Não foi possível carregar as personas: ${e.message}`);
});
