import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { Persona } from "../core/personas.js";

export const ESTADOS = ["aguardando", "navegando", "pensando", "travou", "desistiu", "concluiu"] as const;
export type EstadoPersona = (typeof ESTADOS)[number];
export const MAX_LUGARES = 10;

export interface Evento {
  estado: EstadoPersona;
  fala?: string;
  em: string;
}

export interface Participante {
  id: string;
  estado: EstadoPersona;
  fala?: string;
  historico: Evento[];
}

export interface Teste {
  alvo: string;
  tarefa: string;
  status: "em_andamento" | "finalizado";
  iniciado_em: string;
  participantes: Participante[];
  resumo?: string;
}

export interface EstadoSala {
  /** Personas chamadas para a sala pelo usuário (ids). */
  selecao: string[];
  teste: Teste | null;
}

const PASTA_WEB = resolve(dirname(fileURLToPath(import.meta.url)), "../../web");
const TIPOS: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

function escutar(http: Server, porta: number): Promise<number> {
  return new Promise((ok, falha) => {
    const aoFalhar = (e: Error) => {
      http.off("listening", aoEscutar);
      falha(e);
    };
    const aoEscutar = () => {
      http.off("error", aoFalhar);
      ok((http.address() as AddressInfo).port);
    };
    http.once("error", aoFalhar);
    http.once("listening", aoEscutar);
    http.listen(porta, "127.0.0.1");
  });
}

function lerCorpo(req: IncomingMessage, limite = 64 * 1024): Promise<string> {
  return new Promise((ok, falha) => {
    let corpo = "";
    req.setEncoding("utf8");
    req.on("data", (parte: string) => {
      corpo += parte;
      if (corpo.length > limite) {
        falha(new Error("corpo grande demais"));
        req.destroy();
      }
    });
    req.on("end", () => ok(corpo));
    req.on("error", falha);
  });
}

/** Abre a URL no navegador padrão do sistema. Retorna false se não conseguir. */
export function abrirNavegador(url: string): boolean {
  const [comando, args] =
    process.platform === "win32"
      ? ["cmd", ["/c", "start", "", url]]
      : process.platform === "darwin"
        ? ["open", [url]]
        : ["xdg-open", [url]];
  try {
    const filho = spawn(comando, args as string[], { detached: true, stdio: "ignore", windowsHide: true });
    filho.on("error", () => {});
    filho.unref();
    return true;
  } catch {
    return false;
  }
}

/**
 * Sala de testes: um servidor HTTP local (só 127.0.0.1) que serve a página visual
 * e transmite o estado do teste ao vivo via Server-Sent Events.
 */
export class SalaDeTestes {
  private http?: Server;
  private url?: string;
  private clientes = new Set<ServerResponse>();
  private estado: EstadoSala = { selecao: [], teste: null };
  private porId: Map<string, Persona>;

  constructor(
    private personas: Persona[],
    private portaPreferida = Number(process.env.PPERSONAS_PORTA ?? 4747),
  ) {
    this.porId = new Map(personas.map((p) => [p.id, p]));
  }

  get endereco(): string | undefined {
    return this.url;
  }

  get instantaneo(): EstadoSala {
    return structuredClone(this.estado);
  }

  async abrir(): Promise<string> {
    if (this.url) return this.url;
    const http = createServer((req, res) => {
      this.rotear(req, res).catch((e) => {
        if (!res.headersSent) res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
        res.end(String(e?.message ?? e));
      });
    });
    let porta: number;
    try {
      porta = await escutar(http, this.portaPreferida);
    } catch {
      porta = await escutar(http, 0);
    }
    const ping = setInterval(() => this.clientes.forEach((c) => c.write(": ping\n\n")), 25_000);
    ping.unref();
    http.on("close", () => clearInterval(ping));
    this.http = http;
    this.url = `http://127.0.0.1:${porta}/`;
    return this.url;
  }

  async fechar(): Promise<void> {
    this.clientes.forEach((c) => c.end());
    this.clientes.clear();
    const http = this.http;
    this.http = undefined;
    this.url = undefined;
    if (http) await new Promise<void>((ok) => http.close(() => ok()));
  }

  personasSelecionadas(): Persona[] {
    return this.estado.selecao.map((id) => this.porId.get(id)!).filter(Boolean);
  }

  definirSelecao(ids: string[]): void {
    if (this.estado.teste?.status === "em_andamento") {
      throw new Error("Há um teste em andamento: a sala não pode mudar agora.");
    }
    this.estado.selecao = [...new Set(ids)].filter((id) => this.porId.has(id));
    this.transmitir();
  }

  iniciarTeste(alvo: string, tarefa: string, ids?: string[]): Teste {
    const escolhidos = [...new Set(ids && ids.length ? ids : this.estado.selecao)];
    if (escolhidos.length === 0) {
      throw new Error("Nenhuma persona na sala. Peça ao usuário para chamar personas na sala ou informe persona_ids.");
    }
    const desconhecidos = escolhidos.filter((id) => !this.porId.has(id));
    if (desconhecidos.length) throw new Error(`Personas não encontradas: ${desconhecidos.join(", ")}`);
    if (escolhidos.length > MAX_LUGARES) {
      throw new Error(`A mesa tem ${MAX_LUGARES} lugares; recebi ${escolhidos.length} personas.`);
    }
    const agora = new Date().toISOString();
    this.estado.selecao = [...new Set([...escolhidos, ...this.estado.selecao])];
    this.estado.teste = {
      alvo,
      tarefa,
      status: "em_andamento",
      iniciado_em: agora,
      participantes: escolhidos.map((id) => ({
        id,
        estado: "aguardando",
        historico: [{ estado: "aguardando", em: agora }],
      })),
    };
    this.transmitir();
    return structuredClone(this.estado.teste);
  }

  atualizar(id: string, estado: EstadoPersona, fala?: string): Participante {
    const teste = this.estado.teste;
    if (!teste) throw new Error("Nenhum teste iniciado. Chame iniciar_teste primeiro.");
    const participante = teste.participantes.find((p) => p.id === id);
    if (!participante) {
      throw new Error(
        `"${id}" não participa deste teste. Participantes: ${teste.participantes.map((p) => p.id).join(", ")}`,
      );
    }
    participante.estado = estado;
    participante.fala = fala;
    participante.historico.push({ estado, fala, em: new Date().toISOString() });
    this.transmitir();
    return structuredClone(participante);
  }

  finalizar(resumo?: string): Teste {
    const teste = this.estado.teste;
    if (!teste) throw new Error("Nenhum teste iniciado.");
    teste.status = "finalizado";
    teste.resumo = resumo;
    this.transmitir();
    return structuredClone(teste);
  }

  private transmitir(): void {
    const dados = `data: ${JSON.stringify(this.estado)}\n\n`;
    this.clientes.forEach((c) => c.write(dados));
  }

  private json(res: ServerResponse, status: number, dados: unknown): void {
    res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    res.end(JSON.stringify(dados));
  }

  private async rotear(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const caminho = new URL(req.url ?? "/", "http://127.0.0.1").pathname;

    if (req.method === "GET" && caminho === "/api/personas") return this.json(res, 200, this.personas);
    if (req.method === "GET" && caminho === "/api/estado") return this.json(res, 200, this.estado);

    if (req.method === "GET" && caminho === "/eventos") {
      res.writeHead(200, {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-store",
        connection: "keep-alive",
      });
      res.write(`data: ${JSON.stringify(this.estado)}\n\n`);
      this.clientes.add(res);
      req.on("close", () => this.clientes.delete(res));
      return;
    }

    if (req.method === "POST" && caminho === "/api/selecao") {
      try {
        const { ids } = JSON.parse(await lerCorpo(req)) as { ids?: unknown };
        if (!Array.isArray(ids) || !ids.every((i) => typeof i === "string")) {
          return this.json(res, 400, { erro: "Envie { ids: string[] }" });
        }
        this.definirSelecao(ids);
        return this.json(res, 200, this.estado);
      } catch (e) {
        return this.json(res, 409, { erro: (e as Error).message });
      }
    }

    if (req.method !== "GET") return this.json(res, 405, { erro: "Método não permitido" });

    const arquivo = resolve(PASTA_WEB, "." + (caminho === "/" ? "/index.html" : caminho));
    if (!arquivo.startsWith(PASTA_WEB + sep)) return this.json(res, 403, { erro: "Proibido" });
    try {
      const conteudo = await readFile(arquivo);
      res.writeHead(200, {
        "content-type": TIPOS[extname(arquivo)] ?? "application/octet-stream",
        "cache-control": "no-store",
      });
      res.end(conteudo);
    } catch {
      this.json(res, 404, { erro: "Não encontrado" });
    }
  }
}

