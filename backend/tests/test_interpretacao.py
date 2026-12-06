"""Interpretação do pedido em texto livre."""

from __future__ import annotations

import pytest

from app.services.interpretacao import interpretar


@pytest.mark.parametrize("texto, evento, estilo, temperatura", [
    ("Look para a faculdade, casual, all black", "faculdade", "all-black", None),
    ("quero algo minimalista pro trabalho", "trabalho", "minimalista", None),
    ("ENTREVISTA de estágio amanhã", "reuniao", None, None),
    ("rolê à noite, 18°C", "balada", None, 18),
    ("treino na academia", "academia", None, None),
    ("praia no verão", "praia", None, 32),
    ("dia frio, tons terrosos", None, "terroso", 12),
    ("casamento da minha prima", "formal", None, None),
    ("algo esportivo", "academia", "esportivo", None),
    ("streetwear pra dar um passeio no shopping", "casual", "urbano", None),
    ("jantar, 22 graus", "jantar", None, 22),
    ("faz -3 graus aqui", None, None, -3),
    ("", None, None, None),
    ("asdf qwer", None, None, None),
])
def test_interpretacao(texto, evento, estilo, temperatura):
    r = interpretar(texto)
    assert (r.evento, r.estilo, r.temperatura) == (evento, estilo, temperatura)


def test_chuva_e_rotulos_do_que_foi_entendido():
    r = interpretar("Reunião no escritório, dia chuvoso, 19 graus, visual clássico")
    assert r.chuva is True
    assert r.entendido == ["Reunião ou entrevista", "Clássico", "19 °C", "chuva"]


def test_palavra_dentro_de_outra_nao_dispara():
    assert interpretar("barbante").evento is None          # "bar"
    assert interpretar("solteiro").temperatura is None     # "sol"
    assert interpretar("all black").evento is None         # não é "black tie"


def test_temperatura_absurda_e_texto_gigante_sao_ignorados():
    assert interpretar("99 graus").temperatura is None
    assert interpretar("x" * 5000 + " faculdade").evento is None      # corta em 300


def test_extracao_de_pecas_e_negacao():
    r = interpretar("look com calça jeans e tênis")
    assert r.pecas == {"inferior": ("calca-jeans",), "calcado": ("tenis", "tenis-casual")}
    assert r.entendido == ["Com calça jeans", "Com tênis"]

    neg = interpretar("de bermuda, sem calça")
    assert neg.pecas == {"inferior": ("bermuda",)}
    assert neg.excluidas == {
        "inferior": ("calca-jeans", "calca-sarja", "calca-social", "calca-moletom")
    }
    assert neg.entendido == ["Com bermuda", "Sem calça"]

    isolada = interpretar("quero um look sem bermuda")
    assert isolada.pecas == {} and isolada.excluidas == {"inferior": ("bermuda",)}
    assert isolada.entendido == ["Sem bermuda"]

    dois_verbos = interpretar("não quero usar calça")
    assert dois_verbos.pecas == {}
    assert "calca-jeans" in dois_verbos.excluidas["inferior"]

    parcial = interpretar("quero um look com calça, sem calça jeans")
    assert "calca-social" in parcial.pecas["inferior"]
    assert parcial.excluidas == {"inferior": ("calca-jeans",)}

    jaq = interpretar("jaqueta jeans")
    assert jaq.pecas == {"sobreposicao": ("jaqueta-jeans",)}

    blusa = interpretar("com blusa de frio")
    assert blusa.pecas == {"sobreposicao": ("moletom",)}
    assert blusa.temperatura is None

    camadas = interpretar("com camiseta branca e moletom cinza")
    assert camadas.pecas == {"superior": ("camiseta",), "sobreposicao": ("moletom",)}
    assert camadas.cores_pecas == {"superior": ("branco",), "sobreposicao": ("cinza",)}

    terceira = interpretar("com terceira peça preta, sem acessórios")
    assert {"moletom", "sueter", "jaqueta-jeans"} <= set(terceira.pecas["sobreposicao"])
    assert "Com terceira peça preta" in terceira.entendido
    assert "bolsa" in terceira.excluidas["acessorio"]
    assert "Sem acessório" in terceira.entendido


def test_cor_da_peca_acessorios_e_sem_colisao_com_estilos():
    r = interpretar("quero um look com camiseta azul e calça jeans preta")
    assert r.pecas == {"superior": ("camiseta",), "inferior": ("calca-jeans",)}
    assert r.cores_pecas == {"superior": ("azul",), "inferior": ("preto",)}
    assert "Com camiseta azul" in r.entendido and "Com calça jeans preta" in r.entendido

    est = interpretar("look all black com calça, tons claros")
    assert est.estilo == "all-black" and est.cores_pecas == {}

    clara = interpretar("camisa clara")
    assert clara.cores_pecas == {} and clara.pecas["superior"]

    ac = interpretar("com boné, bolsa e óculos de sol")
    assert ac.pecas == {"acessorio": ("oculos", "bone", "bolsa")}
    assert ac.temperatura is None  # "sol" em "óculos de sol" não vira 32 °C
