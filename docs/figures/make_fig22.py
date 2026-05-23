#!/usr/bin/env python3
"""Собирает рисунок 22 — композит из 6 скриншотов в сетке 2×3 с подписями."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

BASE = Path(__file__).parent
SHOTS = BASE / "ui-shots"
OUT = BASE / "fig22-ui-screenshots.png"

PANELS = [
    ("fig22a-tracks-list.png", "а) Список учебных треков"),
    ("fig22b-track-detail.png", "б) Карта трека с графом предусловий"),
    ("fig22c-topic-editor.png", "в) Страница темы с коллаборативным редактором"),
    ("fig22d-question-detail.png", "г) Вопрос с принятым и проверенным ответом"),
    ("fig22e-moderation.png", "д) Очередь модерации и журнал действий"),
    ("fig22f-search.png", "е) Гибридный семантический поиск"),
]

COLS, ROWS = 2, 3
CELL_W, CELL_H = 1200, 780
CAPTION_H = 60
PAD = 24
BG = (245, 247, 250)
CAPTION_BG = (15, 23, 42)
CAPTION_FG = (255, 255, 255)

canvas_w = COLS * CELL_W + (COLS + 1) * PAD
canvas_h = ROWS * (CELL_H + CAPTION_H) + (ROWS + 1) * PAD
canvas = Image.new("RGB", (canvas_w, canvas_h), BG)
draw = ImageDraw.Draw(canvas)

font = None
for cand in [
    "/System/Library/Fonts/Supplemental/Arial.ttf",
    "/Library/Fonts/Arial.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
]:
    if Path(cand).exists():
        try:
            font = ImageFont.truetype(cand, 26)
            break
        except Exception:
            continue
if font is None:
    font = ImageFont.load_default()

for idx, (fname, caption) in enumerate(PANELS):
    col = idx % COLS
    row = idx // COLS
    x = PAD + col * (CELL_W + PAD)
    y = PAD + row * (CELL_H + CAPTION_H + PAD)
    img = Image.open(SHOTS / fname).convert("RGB")
    img.thumbnail((CELL_W, CELL_H), Image.LANCZOS)
    ox = x + (CELL_W - img.width) // 2
    oy = y + (CELL_H - img.height) // 2
    canvas.paste(img, (ox, oy))
    draw.rectangle([x, y, x + CELL_W, y + CELL_H], outline=(210, 215, 225), width=2)
    cap_y = y + CELL_H
    draw.rectangle([x, cap_y, x + CELL_W, cap_y + CAPTION_H], fill=CAPTION_BG)
    bbox = draw.textbbox((0, 0), caption, font=font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    draw.text(
        (x + (CELL_W - tw) // 2, cap_y + (CAPTION_H - th) // 2 - 2),
        caption,
        fill=CAPTION_FG,
        font=font,
    )

canvas.save(OUT, "PNG", optimize=True)
print(f"Saved: {OUT} ({canvas.size[0]}x{canvas.size[1]})")
