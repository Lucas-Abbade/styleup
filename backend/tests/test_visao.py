import base64
import io

import numpy as np
from PIL import Image

from app.services import visao


def test_preparar_recorte_recorta_margens_e_gera_webp_rgba():
    img = Image.new("RGBA", (400, 400), (0, 0, 0, 0))
    # peça opaca 100x200 no centro
    for x in range(150, 250):
        for y in range(100, 300):
            img.putpixel((x, y), (40, 80, 120, 255))

    data_url = visao.preparar_recorte(img)
    assert data_url.startswith("data:image/webp;base64,")

    bruto = base64.b64decode(data_url.split(",", 1)[1])
    saida = Image.open(io.BytesIO(bruto))
    assert saida.format == "WEBP"
    assert saida.mode == "RGBA"
    # recortado bem próximo do bloco 100x200 (+ margem ~6px cada lado)
    assert 100 <= saida.width <= 120
    assert 200 <= saida.height <= 220


def test_analisar_mantem_recorte_quando_clip_ausente(monkeypatch):
    # gera imagem com contraste suficiente para passar na validação de nitidez
    arr = np.zeros((200, 200, 3), dtype=np.uint8)
    arr[40:160, 40:160] = [30, 90, 160]
    arr[::4, ::4] = 255
    buf = io.BytesIO()
    Image.fromarray(arr).save(buf, format="PNG")

    recortada = Image.new("RGBA", (200, 200), (0, 0, 0, 0))
    for x in range(50, 150):
        for y in range(50, 150):
            recortada.putpixel((x, y), (30, 90, 160, 255))
    mascara = np.asarray(recortada)[:, :, 3] > 128

    monkeypatch.setattr(visao, "segmentar", lambda _img: (recortada, mascara))

    def _sem_clip(_img):
        raise ModuleNotFoundError("No module named 'transformers'")

    monkeypatch.setattr(visao, "classificar", _sem_clip)

    resultado = visao.analisar(buf.getvalue())
    assert resultado["imagem_recortada"] is not None
    assert resultado["imagem_recortada"].startswith("data:image/webp;base64,")
    assert resultado["categoria"] == "camiseta"
