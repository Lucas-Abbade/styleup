from app.routers.feedback import montar_favoritos


def test_montar_favoritos_ordena_e_rotula():
    favs = [
        {"look_id": "look-2", "criado_em": "2026-12-03T12:00:00Z"},
        {"look_id": "look-inexistente", "criado_em": "2026-12-03T11:00:00Z"},
        {"look_id": "look-1", "criado_em": "2026-12-03T10:00:00Z"},
    ]
    looks = [
        {"id": "look-1", "contexto_id": "ctx-1", "explicacao": "Look leve."},
        {"id": "look-2", "contexto_id": "ctx-2", "explicacao": "Look alinhado."},
    ]
    contextos = [
        {"id": "ctx-1", "evento": "casual", "formalidade_alvo": 2, "temperatura": 26.0},
        {"id": "ctx-2", "evento": "trabalho", "formalidade_alvo": 3, "temperatura": None},
    ]
    vinculos = [
        {
            "look_id": "look-2",
            "papel": "calcado",
            "pecas": {
                "id": "p2",
                "codigo": "CLO-000002",
                "categoria": "tenis",
                "cor_nome": "branco",
                "cor_hex": "#FFFFFF",
                "imagem_path": "u/p2.jpg",
            },
        },
        {
            "look_id": "look-2",
            "papel": "superior",
            "pecas": {
                "id": "p1",
                "codigo": "CLO-000001",
                "categoria": "camiseta",
                "cor_nome": "preto",
                "cor_hex": "#111111",
                "imagem_path": None,
            },
        },
    ]

    resultado = montar_favoritos(favs, looks, contextos, vinculos)
    assert [r["id"] for r in resultado] == ["look-2", "look-1"]
    assert resultado[0]["evento_rotulo"] == "Trabalho"
    assert [p["papel"] for p in resultado[0]["pecas"]] == ["superior", "calcado"]
    assert resultado[0]["pecas"][0]["rotulo"] == "Camiseta"
