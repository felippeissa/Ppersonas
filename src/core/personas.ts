import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type Regiao = "Norte" | "Nordeste" | "Centro-Oeste" | "Sudeste" | "Sul";
export type Nivel = "baixa" | "média" | "alta";
export type Letramento = "baixo" | "médio" | "alto";

export interface Persona {
  id: string;
  nome: string;
  apelido?: string;
  idade: number;
  genero: string;
  raca_cor?: string;
  cpf: string;
  localizacao: {
    cidade: string;
    bairro?: string;
    uf: string;
    regiao: Regiao;
    zona: "urbana" | "rural";
  };
  escolaridade: string;
  profissao: string;
  renda_mensal: { faixa: string; classe_social: "A" | "B" | "C" | "D" | "E" };
  familia: string;
  rotina: string;
  tecnologia: {
    dispositivo_principal: string;
    outros_dispositivos?: string[];
    sistema: string;
    conexao: string;
    letramento_digital: Letramento;
    apps_mais_usados: string[];
    meios_de_pagamento?: string[];
    acessibilidade: string[];
  };
  comportamento: {
    objetivos: string[];
    frustracoes: string[];
    paciencia: Nivel;
    confianca_em_tecnologia: Nivel;
    como_decide: string;
    gatilhos_de_abandono: string[];
  };
  voz: { estilo: string; expressoes: string[] };
  citacao: string;
  metadados: { ficticia: true; versao: string; criada_em: string; tags?: string[] };
}

/** Versão curta da persona, para listagens. */
export interface ResumoPersona {
  id: string;
  nome: string;
  idade: number;
  local: string;
  regiao: Regiao;
  zona: string;
  profissao: string;
  classe_social: string;
  letramento_digital: Letramento;
  acessibilidade: string[];
  tags: string[];
  citacao: string;
}

export interface Filtros {
  regiao?: Regiao;
  uf?: string;
  zona?: "urbana" | "rural";
  idade_min?: number;
  idade_max?: number;
  genero?: string;
  classe_social?: "A" | "B" | "C" | "D" | "E";
  letramento_digital?: Letramento;
  paciencia?: Nivel;
  confianca_em_tecnologia?: Nivel;
  com_acessibilidade?: boolean;
  tag?: string;
  texto?: string;
}

const PASTA_PADRAO = resolve(dirname(fileURLToPath(import.meta.url)), "../../personas");

/** Pasta das personas: a variável PPERSONAS_DIR substitui a pasta padrão do pacote. */
export function pastaPersonas(): string {
  return process.env.PPERSONAS_DIR ? resolve(process.env.PPERSONAS_DIR) : PASTA_PADRAO;
}

export function carregarPersonas(pasta: string = pastaPersonas()): Persona[] {
  return readdirSync(pasta)
    .filter((arquivo) => arquivo.endsWith(".json"))
    .sort()
    .map((arquivo) => JSON.parse(readFileSync(join(pasta, arquivo), "utf8")) as Persona);
}

/** Minúsculas e sem acentos, para comparar textos. */
export function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

export function resumir(p: Persona): ResumoPersona {
  return {
    id: p.id,
    nome: p.apelido ? `${p.nome} (${p.apelido})` : p.nome,
    idade: p.idade,
    local: `${p.localizacao.cidade}, ${p.localizacao.uf}`,
    regiao: p.localizacao.regiao,
    zona: p.localizacao.zona,
    profissao: p.profissao,
    classe_social: p.renda_mensal.classe_social,
    letramento_digital: p.tecnologia.letramento_digital,
    acessibilidade: p.tecnologia.acessibilidade,
    tags: p.metadados.tags ?? [],
    citacao: p.citacao,
  };
}

export function buscarPorId(personas: Persona[], id: string): Persona | undefined {
  const alvo = normalizar(id);
  return personas.find((p) => p.id === alvo);
}

export function filtrar(personas: Persona[], f: Filtros): Persona[] {
  const igual = (a: string | undefined, b: string) => a === undefined || normalizar(a) === normalizar(b);

  return personas.filter((p) => {
    if (!igual(f.regiao, p.localizacao.regiao)) return false;
    if (!igual(f.uf, p.localizacao.uf)) return false;
    if (!igual(f.zona, p.localizacao.zona)) return false;
    if (!igual(f.genero, p.genero)) return false;
    if (!igual(f.classe_social, p.renda_mensal.classe_social)) return false;
    if (!igual(f.letramento_digital, p.tecnologia.letramento_digital)) return false;
    if (!igual(f.paciencia, p.comportamento.paciencia)) return false;
    if (!igual(f.confianca_em_tecnologia, p.comportamento.confianca_em_tecnologia)) return false;
    if (f.idade_min !== undefined && p.idade < f.idade_min) return false;
    if (f.idade_max !== undefined && p.idade > f.idade_max) return false;
    if (f.com_acessibilidade !== undefined && (p.tecnologia.acessibilidade.length > 0) !== f.com_acessibilidade) {
      return false;
    }
    if (f.tag !== undefined && !(p.metadados.tags ?? []).some((t) => normalizar(t) === normalizar(f.tag!))) {
      return false;
    }
    if (f.texto !== undefined && !normalizar(JSON.stringify(p)).includes(normalizar(f.texto))) return false;
    return true;
  });
}

/** Sorteia até `quantidade` personas distintas. */
export function sortear(personas: Persona[], quantidade: number, aleatorio: () => number = Math.random): Persona[] {
  const copia = [...personas];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia.slice(0, Math.max(0, quantidade));
}
