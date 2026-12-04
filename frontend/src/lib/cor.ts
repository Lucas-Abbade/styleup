/**
 * Nomeação de cor a partir de código hexadecimal.
 * Espelha `backend/app/services/cor.py` para atualizar o nome instantaneamente
 * no seletor de cores; o backend recalcula de forma autoritativa ao salvar.
 */

const HEX_RE = /^#[0-9a-fA-F]{6}$/
const HEX_CURTO_RE = /^#[0-9a-fA-F]{3}$/

export const CORES_SUGERIDAS = [
  'preto',
  'branco',
  'cinza',
  'bege',
  'marinho',
  'marrom',
  'vermelho',
  'vinho',
  'laranja',
  'amarelo',
  'verde',
  'ciano',
  'azul',
  'roxo',
  'rosa',
] as const

const HEX_POR_NOME: Record<string, string> = {
  // Nomes canônicos do backend (cada hex volta exatamente para o mesmo nome em descreverHex)
  preto: '#111111',
  branco: '#f5f5f5',
  cinza: '#808080',
  bege: '#d7c3a0',
  marinho: '#19234b',
  marrom: '#6e461e',
  vermelho: '#dc1e1e',
  vinho: '#5a1010',
  laranja: '#eb8c28',
  amarelo: '#f0c828',
  verde: '#28a03c',
  ciano: '#00bcd4',
  azul: '#1e5ac8',
  roxo: '#7b2cbf',
  rosa: '#ff69b4',

  // Flexões de gênero e variações comuns de vestuário
  preta: '#111111',
  branca: '#f5f5f5',
  cinzenta: '#808080',
  cinzento: '#808080',
  vermelha: '#dc1e1e',
  amarela: '#f0c828',
  roxa: '#7b2cbf',
  'azul marinho': '#19234b',
  'azul escuro': '#19234b',
  'azul claro': '#6ba8e5',
  'azul bebe': '#89c4f4',
  'azul celeste': '#6ba8e5',
  'azul royal': '#2554c7',
  jeans: '#3a5a8c',
  denim: '#3a5a8c',
  'verde escuro': '#22542d',
  'verde musgo': '#3b5e2b',
  'verde militar': '#4a5320',
  'verde oliva': '#4a5320',
  oliva: '#4a5320',
  'verde claro': '#76c893',
  'verde menta': '#76c893',
  menta: '#76c893',
  'verde agua': '#1fb8b8',
  turquesa: '#1fb8b8',
  aqua: '#00bcd4',
  'vermelho escuro': '#5a1010',
  bordo: '#5a1010',
  borgonha: '#5a1010',
  marsala: '#631d22',
  'rosa claro': '#f4a6d7',
  'rosa bebe': '#f4a6d7',
  'rosa escuro': '#d81b78',
  'rosa choque': '#e0218a',
  pink: '#e0218a',
  magenta: '#d81b78',
  fucsia: '#d81b78',
  lilas: '#9b6bcc',
  lavanda: '#9b6bcc',
  violeta: '#7b2cbf',
  purpura: '#7b2cbf',
  'cinza claro': '#c0c0c0',
  prata: '#c0c0c0',
  prateado: '#c0c0c0',
  'cinza escuro': '#4a4a4a',
  chumbo: '#4a4a4a',
  grafite: '#4a4a4a',
  creme: '#e6d8be',
  'off white': '#f2efe9',
  offwhite: '#f2efe9',
  marfim: '#eee4cf',
  areia: '#d7c3a0',
  nude: '#d7c3a0',
  caqui: '#c3b091',
  khaki: '#c3b091',
  caramelo: '#6e461e',
  castanho: '#6e461e',
  chocolate: '#523018',
  cafe: '#4b2e19',
  terracota: '#a84a2a',
  dourado: '#d4a017',
  ouro: '#d4a017',
  mostarda: '#d4a017',
  coral: '#e87a48',
  salmao: '#e87a48',
  pessego: '#f0a67a',
}

const FAIXAS_MATIZ: ReadonlyArray<readonly [number, number, string]> = [
  [0, 12, 'vermelho'],
  [12, 40, 'laranja'],
  [40, 68, 'amarelo'],
  [68, 160, 'verde'],
  [160, 200, 'ciano'],
  [200, 250, 'azul'],
  [250, 290, 'roxo'],
  [290, 335, 'rosa'],
  [335, 360, 'vermelho'],
]

const NEUTRAS = new Set(['preto', 'branco', 'cinza', 'bege', 'marinho'])

export interface CorDescrita {
  cor_hex: string
  cor_nome: string
  cor_hsv: [number, number, number]
  neutra: boolean
}

function rgbParaHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const maxc = Math.max(rn, gn, bn)
  const minc = Math.min(rn, gn, bn)
  const v = maxc
  if (minc === maxc) return [0, 0, v]

  const delta = maxc - minc
  const s = delta / maxc
  const rc = (maxc - rn) / delta
  const gc = (maxc - gn) / delta
  const bc = (maxc - bn) / delta

  let h: number
  if (rn === maxc) h = bc - gc
  else if (gn === maxc) h = 2 + rc - bc
  else h = 4 + gc - rc

  const hDeg = ((((h / 6) % 1) + 1) % 1) * 360
  return [hDeg >= 360 ? 0 : hDeg, s, v]
}

function nomear(h: number, s: number, v: number): [string, boolean] {
  if (v < 0.12) return ['preto', true]
  if (s < 0.12) return v > 0.88 ? ['branco', true] : ['cinza', true]
  if (s < 0.30 && h >= 20 && h <= 55 && v > 0.45) return ['bege', true]
  if (h >= 200 && h <= 250 && v < 0.42) return ['marinho', true]

  for (const [inicio, fim, nome] of FAIXAS_MATIZ) {
    if (h >= inicio && h < fim) {
      if (nome === 'laranja' && v < 0.45) return ['marrom', true]
      if (nome === 'vermelho' && v < 0.40) return ['vinho', false]
      return [nome, NEUTRAS.has(nome)]
    }
  }
  return ['indefinida', false]
}

function normalizarTexto(texto: string): string {
  return texto
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
}

export function hexPorTexto(texto: string): string | null {
  const bruto = texto.trim()
  if (!bruto) return null
  if (HEX_RE.test(bruto)) return bruto.toLowerCase()
  if (HEX_CURTO_RE.test(bruto)) {
    const [, r, g, b] = bruto.toLowerCase()
    return `#${r}${r}${g}${g}${b}${b}`
  }
  return HEX_POR_NOME[normalizarTexto(bruto)] ?? null
}

export function descreverHex(corHex: string): CorDescrita {
  if (!HEX_RE.test(corHex)) {
    throw new Error(`Código hexadecimal inválido: ${corHex}`)
  }
  const r = parseInt(corHex.slice(1, 3), 16)
  const g = parseInt(corHex.slice(3, 5), 16)
  const b = parseInt(corHex.slice(5, 7), 16)
  const [h, s, v] = rgbParaHsv(r, g, b)
  const [cor_nome, neutra] = nomear(h, s, v)
  return {
    cor_hex: corHex.toLowerCase(),
    cor_nome,
    cor_hsv: [Number(h.toFixed(2)), Number(s.toFixed(4)), Number(v.toFixed(4))],
    neutra,
  }
}
