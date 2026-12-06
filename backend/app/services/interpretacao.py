"""Interpretação do pedido em texto livre da tela "Gerador de Looks".

"Look para a faculdade, all black, dia frio" vira evento, estilo e clima. É um
léxico determinístico, não um modelo de linguagem: o RNF14 proíbe dependência
paga obrigatória, e uma regra que se lê em uma tela é mais fácil de defender
diante da banca do que um prompt. O que não for reconhecido é ignorado, e a
resposta sempre diz o que foi entendido — o usuário confere em vez de adivinhar.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, field

from .cor import concordar
from .taxonomia import DRESS_CODE, ESTILOS, POR_CHAVE, categorias_do_papel

# Ordem importa: expressões mais específicas primeiro ("home office" antes de
# "office"). Os termos já estão sem acento e em minúsculas.
_EVENTOS: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("casa", ("home office", "ficar em casa", "em casa", "de casa", "casa")),
    ("academia", ("academia", "treino", "treinar", "malhar", "corrida", "correr",
                  "futebol", "esporte", "gym", "caminhada")),
    ("praia", ("praia", "piscina", "clube", "cachoeira")),
    ("formal", ("casamento", "formatura", "gala", "black tie", "evento formal",
                "cerimonia", "colacao")),
    ("reuniao", ("reuniao", "entrevista", "apresentacao", "banca", "tcc", "defesa",
                 "seminario")),
    ("jantar", ("jantar", "encontro", "date", "restaurante", "aniversario")),
    ("balada", ("balada", "role", "festa", "bar", "show", "barzinho", "noite", "happy hour")),
    ("faculdade", ("faculdade", "aula", "universidade", "escola", "curso", "campus")),
    ("trabalho", ("trabalho", "trabalhar", "escritorio", "estagio", "servico",
                  "expediente", "office")),
    ("casual", ("passeio", "shopping", "cinema", "casual", "dia a dia", "passear",
                "almoco")),
)

_ESTILOS: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("all-black", ("all black", "total black", "todo preto", "tudo preto",
                   "todo de preto", "so preto", "look preto")),
    ("minimalista", ("minimalista", "minimal", "clean", "basico", "discreto")),
    ("esportivo", ("esportivo", "esportiva", "sport", "atletico", "athleisure")),
    ("urbano", ("urbano", "street", "streetwear", "despojado")),
    ("classico", ("classico", "elegante", "arrumado", "alinhado", "sofisticado")),
    ("colorido", ("colorido", "vibrante", "cor viva", "alegre")),
    ("terroso", ("terroso", "terrosos", "tons terrosos", "earth")),
    ("monocromatico", ("monocromatico", "tonal", "tom sobre tom")),
    ("claro", ("tons claros", "claro", "clarinho")),
    ("escuro", ("tons escuros", "escuro", "dark")),
)

_CLIMA: tuple[tuple[float, str, tuple[str, ...]], ...] = (
    (12.0, "dia frio", ("frio", "gelado", "inverno", "friozinho", "dias frios")),
    (19.0, "clima ameno", ("fresco", "ameno", "outono", "meia estacao")),
    (32.0, "dia quente", ("calor", "quente", "verao", "ensolarado", "sol", "calorao")),
)
_CHUVA = ("chuva", "chuvoso", "chovendo", "garoa", "temporal")

_PECAS: tuple[tuple[str, tuple[str, ...], tuple[str, ...]], ...] = (
    ("jaqueta jeans", ("jaqueta jeans",), ("jaqueta-jeans",)),
    ("calça jeans", ("calca jeans", "calcas jeans", "jeans"), ("calca-jeans",)),
    ("calça de sarja", ("calca de sarja", "calca sarja", "calcas de sarja", "sarja", "chino"),
     ("calca-sarja",)),
    ("calça social", ("calca social", "calcas sociais"), ("calca-social",)),
    ("calça de moletom", ("calca de moletom", "calca moletom", "jogger"),
     ("calca-moletom",)),
    ("calça", ("calca", "calcas"),
     ("calca-jeans", "calca-sarja", "calca-social", "calca-moletom")),
    ("bermuda", ("bermuda", "bermudas", "short", "shorts"), ("bermuda",)),
    ("camisa social", ("camisa social", "camisas sociais"), ("camisa-social",)),
    ("camisa casual", ("camisa casual", "camisas casuais"), ("camisa-casual",)),
    ("camisa polo", ("camisa polo", "polo", "polos"), ("polo",)),
    ("camisa", ("camisa", "camisas"), ("camisa-casual", "camisa-social", "polo")),
    ("camiseta", ("camiseta", "camisetas", "t shirt", "tshirt"), ("camiseta",)),
    ("regata", ("regata", "regatas"), ("regata",)),
    ("moletom", ("moletom", "moletons", "blusa de frio", "blusao", "hoodie"), ("moletom",)),
    ("suéter", ("sueter", "sueteres", "pulover"), ("sueter",)),
    ("tênis casual", ("tenis casual",), ("tenis-casual",)),
    ("tênis", ("tenis",), ("tenis", "tenis-casual")),
    ("sapato social", ("sapato social", "sapatos sociais"), ("sapato-social",)),
    ("mocassim", ("mocassim", "mocassins"), ("mocassim",)),
    ("sapato", ("sapato", "sapatos"), ("sapato-social", "mocassim")),
    ("bota", ("bota", "botas", "coturno"), ("bota",)),
    ("chinelo", ("chinelo", "chinelos", "havaiana", "havaianas"), ("chinelo",)),
    ("sandália", ("sandalia", "sandalias"), ("sandalia",)),
    ("jaqueta de couro", ("jaqueta de couro", "jaqueta couro"), ("jaqueta-couro",)),
    ("corta-vento", ("corta vento", "corta ventos", "anorak"), ("corta-vento",)),
    ("blazer", ("blazer", "blazers", "paleto"), ("blazer",)),
    ("casaco", ("casaco", "casacos", "sobretudo"), ("casaco",)),
    ("jaqueta", ("jaqueta", "jaquetas"), ("jaqueta-jeans", "jaqueta-couro")),
    ("óculos de sol", ("oculos de sol", "oculos escuro", "oculos escuros", "oculos"), ("oculos",)),
    ("boné", ("bone", "bones"), ("bone",)),
    ("gorro", ("gorro", "gorros", "touca", "toucas"), ("gorro",)),
    ("cinto", ("cinto", "cintos"), ("cinto",)),
    ("relógio", ("relogio", "relogios"), ("relogio",)),
    ("cachecol", ("cachecol", "cachecois"), ("cachecol",)),
    ("mochila", ("mochila", "mochilas"), ("mochila",)),
    ("bolsa", ("bolsa", "bolsas", "shoulder bag", "pochete", "ecobag"), ("bolsa",)),
    ("terceira peça", ("terceira peca", "terceiras pecas"),
     tuple(c.chave for c in categorias_do_papel("sobreposicao"))),
    ("acessório", ("acessorio", "acessorios"),
     tuple(c.chave for c in categorias_do_papel("acessorio"))),
)

# Sem "claro"/"escuro" para não colidir com _ESTILOS ("tons claros", "tons escuros").
_CORES_PECA: dict[str, str] = {
    "azul marinho": "marinho", "azul escuro": "marinho",
    "azul claro": "azul-claro", "azul clara": "azul-claro", "azul bebe": "azul-claro",
    "verde oliva": "verde-oliva", "verde militar": "verde-oliva",
    "off white": "branco",
    "preto": "preto", "preta": "preto", "pretos": "preto", "pretas": "preto",
    "grafite": "grafite", "chumbo": "grafite",
    "cinza": "cinza", "cinzas": "cinza", "prata": "cinza",
    "branco": "branco", "branca": "branco", "brancos": "branco", "brancas": "branco",
    "bege": "bege", "beges": "bege", "creme": "bege", "areia": "bege", "nude": "bege",
    "caqui": "cáqui", "khaki": "cáqui",
    "marrom": "marrom", "marrons": "marrom", "castanho": "marrom", "castanha": "marrom",
    "chocolate": "marrom",
    "caramelo": "caramelo",
    "marinho": "marinho",
    "azul": "azul", "azuis": "azul",
    "ciano": "ciano", "turquesa": "ciano",
    "verde": "verde", "verdes": "verde", "oliva": "verde-oliva",
    "amarelo": "amarelo", "amarela": "amarelo", "amarelos": "amarelo", "amarelas": "amarelo",
    "mostarda": "mostarda",
    "laranja": "laranja", "laranjas": "laranja",
    "vermelho": "vermelho", "vermelha": "vermelho", "vermelhos": "vermelho", "vermelhas": "vermelho",
    "vinho": "vinho", "bordo": "vinho", "borgonha": "vinho",
    "rosa": "rosa", "rosas": "rosa", "pink": "rosa",
    "roxo": "roxo", "roxa": "roxo", "roxos": "roxo", "roxas": "roxo",
    "lilas": "roxo", "violeta": "roxo",
}
_COR_RE = "|".join(re.escape(k) for k in sorted(_CORES_PECA, key=len, reverse=True))

_NEGACAO = (r"(?:sem|nao|nem|evite|evitar)"
            r"(?: (?:quero|use|usar|precisa|de)){0,2}"
            r"(?: (?:a|as|o|os|um|uma))?")

_TEMPERATURA = re.compile(r"(-?\d{1,2})(?:[.,]\d)?\s*(?:°|º|graus|grau|c\b)")


@dataclass
class Interpretacao:
    evento: str | None = None
    estilo: str | None = None
    temperatura: float | None = None
    chuva: bool = False
    pecas: dict[str, tuple[str, ...]] = field(default_factory=dict)
    excluidas: dict[str, tuple[str, ...]] = field(default_factory=dict)
    cores_pecas: dict[str, tuple[str, ...]] = field(default_factory=dict)
    entendido: list[str] = field(default_factory=list)   # rótulos para a interface


def _sem_acento(texto: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", texto.lower())
                   if unicodedata.category(c) != "Mn")


def normalizar(texto: str) -> str:
    """Minúsculas, sem acento e com pontuação trocada por espaço."""
    return " " + re.sub(r"[^a-z0-9]+", " ", _sem_acento(texto)).strip() + " "


def _contem(texto: str, termo: str) -> bool:
    return f" {termo} " in texto


def _adicionar(mapa: dict[str, tuple[str, ...]], papel: str, valor: str) -> None:
    atuais = mapa.get(papel, ())
    if valor not in atuais:
        mapa[papel] = (*atuais, valor)


def _extrair_pecas(texto: str, resultado: Interpretacao) -> str:
    rotulos_com: list[str] = []
    rotulos_sem: list[str] = []
    for rotulo, termos, categorias in _PECAS:
        pedida = False
        negada = False
        cores: list[str] = []
        for termo in termos:
            padrao = re.compile(
                rf" (?P<neg>{_NEGACAO} )?{re.escape(termo)}(?: (?P<cor>{_COR_RE}))? "
            )
            while True:
                achado = padrao.search(texto)
                if not achado:
                    break
                if achado.group("neg") is None:
                    pedida = True
                    cor_bruta = achado.group("cor")
                    if cor_bruta:
                        cor = _CORES_PECA[cor_bruta]
                        if cor not in cores:
                            cores.append(cor)
                else:
                    negada = True
                texto = texto[:achado.start()] + " " + texto[achado.end():]
        if pedida:
            genero = POR_CHAVE[categorias[0]].genero
            sufixo = f" {concordar(cores[0], genero)}" if len(cores) == 1 else ""
            rotulos_com.append(f"Com {rotulo}{sufixo}")
            for chave in categorias:
                papel = POR_CHAVE[chave].papel
                _adicionar(resultado.pecas, papel, chave)
                for cor in cores:
                    _adicionar(resultado.cores_pecas, papel, cor)
        elif negada:
            adicionou = False
            for chave in categorias:
                papel = POR_CHAVE[chave].papel
                if chave not in resultado.pecas.get(papel, ()):
                    _adicionar(resultado.excluidas, papel, chave)
                    adicionou = True
            if adicionou:
                rotulos_sem.append(f"Sem {rotulo}")
    resultado.entendido.extend(rotulos_com + rotulos_sem)
    return texto


def interpretar(texto: str | None) -> Interpretacao:
    resultado = Interpretacao()
    if not texto or not texto.strip():
        return resultado
    limpo = normalizar(texto[:300])
    bruto = _sem_acento(texto[:300])      # mantém "°" e a vírgula decimal
    limpo = _extrair_pecas(limpo, resultado)

    # estilo antes de evento: "all black" não deve acionar "black tie", e
    # "tons claros" não deve virar outra coisa
    for chave, termos in _ESTILOS:
        if any(_contem(limpo, t) for t in termos):
            resultado.estilo = chave
            resultado.entendido.append(ESTILOS[chave]["rotulo"])
            break

    for chave, termos in _EVENTOS:
        if any(_contem(limpo, t) for t in termos):
            resultado.evento = chave
            resultado.entendido.insert(0, DRESS_CODE[chave]["rotulo"])
            break

    explicita = _TEMPERATURA.search(bruto)
    if explicita:
        valor = float(explicita.group(1))
        if -20 <= valor <= 50:
            resultado.temperatura = valor
            resultado.entendido.append(f"{valor:.0f} °C")
    if resultado.temperatura is None:
        for valor, rotulo, termos in _CLIMA:
            if any(_contem(limpo, t) for t in termos):
                resultado.temperatura = valor
                resultado.entendido.append(f"{rotulo} (~{valor:.0f} °C)")
                break

    if any(_contem(limpo, t) for t in _CHUVA):
        resultado.chuva = True
        resultado.entendido.append("chuva")

    # um pedido esportivo sem evento é, na prática, um look de treino
    if resultado.estilo == "esportivo" and resultado.evento is None:
        resultado.evento = "academia"
    return resultado
