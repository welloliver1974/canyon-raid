"""Gera os assets de portal a partir do que já existe no jogo.

Uso:
    python3 scripts/portal_assets.py

Saída em `portal-assets/`:
    512x512.png       — ícone quadrado (CrazyGames)
    512x384.png       — card horizontal 4:3 (GameDistribution)
    200x120.png       — thumb pequena (GameDistribution)

Screenshots 1280x720 NÃO são geradas aqui: precisam do jogo rodando em ação,
então saem do navegador (ver SCREENSHOTS.md).
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC_ICON = ROOT / "public" / "assets" / "app-icon.png"
SRC_SPLASH = ROOT / "public" / "assets" / "splash-master.png"
OUT = ROOT / "portal-assets"


def cover(img: Image.Image, w: int, h: int) -> Image.Image:
    """Recorta no centro cobrindo o alvo, sem distorcer proporção."""
    alvo = w / h
    atual = img.width / img.height
    if atual > alvo:
        novo_w = int(img.height * alvo)
        caixa = ((img.width - novo_w) // 2, 0, (img.width + novo_w) // 2, img.height)
    else:
        novo_h = int(img.width / alvo)
        caixa = (0, (img.height - novo_h) // 2, img.width, (img.height + novo_h) // 2)
    return img.crop(caixa).resize((w, h), Image.LANCZOS)


def main() -> None:
    if not SRC_ICON.exists() or not SRC_SPLASH.exists():
        raise SystemExit("faltam app-icon.png ou splash-master.png em public/assets/")

    OUT.mkdir(exist_ok=True)
    icone = Image.open(SRC_ICON).convert("RGB")
    splash = Image.open(SRC_SPLASH).convert("RGB")

    alvos = [
        (icone, 512, 512, "512x512.png"),
        (splash, 512, 384, "512x384.png"),
        (splash, 200, 120, "200x120.png"),
    ]
    for img, w, h, nome in alvos:
        destino = OUT / nome
        cover(img, w, h).save(destino, optimize=True)
        kb = destino.stat().st_size / 1024
        print(f"{nome:14s} {w}x{h}  {kb:6.1f} KB")

    print(f"\npronto em {OUT}")


if __name__ == "__main__":
    main()
