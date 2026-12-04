"""Rotas de feedback e personalização (seção 6.6)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from ..auth import Usuario, usuario_atual
from ..db import como_usuario
from ..schemas import FeedbackEntrada, FeedbackSaida, LookFavoritoSaida
from ..services.recomendador import PESOS_PADRAO, ajustar_pesos
from ..services.taxonomia import DRESS_CODE, POR_CHAVE

router = APIRouter(tags=["feedback"])


@router.post("/feedback", response_model=FeedbackSaida)
def registrar(entrada: FeedbackEntrada, usuario: Usuario = Depends(usuario_atual)):
    """6.6.2 — registra a aprovação ou rejeição e reajusta os pesos do usuário.

    O ajuste acontece na mesma transação lógica do registro: se o feedback foi
    aceito, os pesos já mudaram para a próxima consulta. É o laço de
    realimentação da Figura 3.
    """
    cliente = como_usuario(usuario)

    look = (cliente.table("looks").select("parcelas")
            .eq("id", entrada.look_id).execute().data)
    if not look:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Look não encontrado.")

    cliente.table("feedback").upsert({
        "usuario_id": usuario.id,
        "look_id": entrada.look_id,
        "aprovado": entrada.aprovado,
    }, on_conflict="usuario_id,look_id").execute()

    atuais = (cliente.table("preferencias").select("pesos")
              .eq("usuario_id", usuario.id).execute().data)
    pesos = atuais[0]["pesos"] if atuais else dict(PESOS_PADRAO)

    novos = ajustar_pesos(pesos, look[0]["parcelas"] or {}, entrada.aprovado)
    cliente.table("preferencias").upsert({
        "usuario_id": usuario.id, "pesos": novos,
    }, on_conflict="usuario_id").execute()

    return {"registrado": True, "pesos": novos}


@router.get("/metricas")
def metricas(usuario: Usuario = Depends(usuario_atual)):
    """Hit Rate@3 e Precision@3 do RNF04, calculados no banco.

    Deixar isto exposto desde o início evita a correria de montar a avaliação na
    véspera da entrega.
    """
    dados = como_usuario(usuario).table("metricas_recomendacao").select("*").execute().data
    return dados[0] if dados else {
        "consultas": 0, "looks_aprovados": 0, "hit_rate_3": None, "precision_3": None,
    }


ORDEM_PAPEL = {"superior": 0, "sobreposicao": 1, "inferior": 2, "calcado": 3}


def montar_favoritos(
    favs: list[dict],
    looks_linhas: list[dict],
    contextos_linhas: list[dict],
    vinculos: list[dict],
) -> list[dict]:
    looks_por_id = {l["id"]: l for l in looks_linhas}
    ctx_por_id = {c["id"]: c for c in contextos_linhas}
    pecas_por_look: dict[str, list[dict]] = {}

    for v in vinculos:
        peca = v.get("pecas")
        if not peca:
            continue
        cat = peca["categoria"]
        pecas_por_look.setdefault(v["look_id"], []).append({
            "id": peca["id"],
            "codigo": peca["codigo"],
            "papel": v["papel"],
            "categoria": cat,
            "rotulo": POR_CHAVE[cat].rotulo if cat in POR_CHAVE else cat,
            "cor_nome": peca["cor_nome"],
            "cor_hex": peca["cor_hex"],
            "imagem_path": peca.get("imagem_path"),
        })

    saida = []
    for fav in favs:
        look = looks_por_id.get(fav["look_id"])
        if not look:
            continue
        ctx = ctx_por_id.get(look.get("contexto_id"), {})
        evento = ctx.get("evento", "casual")
        pecas = sorted(
            pecas_por_look.get(look["id"], []),
            key=lambda p: ORDEM_PAPEL.get(p["papel"], 99),
        )
        saida.append({
            "id": look["id"],
            "evento": evento,
            "evento_rotulo": DRESS_CODE.get(evento, {}).get("rotulo", evento),
            "formalidade_alvo": ctx.get("formalidade_alvo", 2),
            "temperatura": ctx.get("temperatura"),
            "explicacao": look.get("explicacao") or "",
            "favoritado_em": fav["criado_em"],
            "pecas": pecas,
        })
    return saida


@router.get("/favoritos", response_model=list[LookFavoritoSaida])
def listar_favoritos(usuario: Usuario = Depends(usuario_atual)):
    cliente = como_usuario(usuario)
    favs = (
        cliente.table("feedback")
        .select("look_id, criado_em")
        .eq("usuario_id", usuario.id)
        .eq("aprovado", True)
        .order("criado_em", desc=True)
        .execute()
        .data
    )
    if not favs:
        return []

    look_ids = [f["look_id"] for f in favs]
    looks_linhas = (
        cliente.table("looks")
        .select("id, contexto_id, explicacao")
        .in_("id", look_ids)
        .execute()
        .data
    )
    if not looks_linhas:
        return []

    ctx_ids = list({l["contexto_id"] for l in looks_linhas if l.get("contexto_id")})
    contextos_linhas = (
        cliente.table("contextos")
        .select("id, evento, formalidade_alvo, temperatura")
        .in_("id", ctx_ids)
        .execute()
        .data
        if ctx_ids else []
    )
    vinculos = (
        cliente.table("look_pecas")
        .select("look_id, papel, pecas(id, codigo, categoria, cor_nome, cor_hex, imagem_path)")
        .in_("look_id", look_ids)
        .execute()
        .data
    )
    return montar_favoritos(favs, looks_linhas, contextos_linhas, vinculos)


@router.delete("/favoritos/{look_id}", status_code=status.HTTP_204_NO_CONTENT)
def remover_favorito(look_id: str, usuario: Usuario = Depends(usuario_atual)):
    (
        como_usuario(usuario)
        .table("feedback")
        .delete()
        .eq("usuario_id", usuario.id)
        .eq("look_id", look_id)
        .execute()
    )
