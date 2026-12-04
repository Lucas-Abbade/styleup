from dataclasses import replace
import time

import jwt
import pytest
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials

from app import auth


def _token(monkeypatch, *, iat: int, exp: int, sub: str = "u-1") -> HTTPAuthorizationCredentials:
    segredo = "segredo-de-teste-com-tamanho-seguro-32b"
    monkeypatch.setattr(auth, "config", replace(auth.config, supabase_jwt_secret=segredo))
    bruto = jwt.encode(
        {"sub": sub, "email": "u@test.com", "aud": "authenticated", "iat": iat, "exp": exp},
        segredo,
        algorithm="HS256",
    )
    return HTTPAuthorizationCredentials(scheme="Bearer", credentials=bruto)


def test_aceita_token_com_pequeno_desvio_de_relogio_no_iat(monkeypatch):
    agora = int(time.time())
    usuario = auth.usuario_atual(_token(monkeypatch, iat=agora + 15, exp=agora + 3600))
    assert usuario.id == "u-1"


def test_rejeita_token_com_iat_muito_no_futuro(monkeypatch):
    agora = int(time.time())
    with pytest.raises(HTTPException) as exc:
        auth.usuario_atual(_token(monkeypatch, iat=agora + 300, exp=agora + 3600))
    assert exc.value.status_code == 401
    assert "iat" in exc.value.detail


def test_rejeita_token_expirado(monkeypatch):
    agora = int(time.time())
    with pytest.raises(HTTPException) as exc:
        auth.usuario_atual(_token(monkeypatch, iat=agora - 3600, exp=agora - 120))
    assert exc.value.status_code == 401
    assert "expirada" in exc.value.detail.lower()
