# -*- coding: utf-8 -*-
"""
Genera el Manual de usuario de Atlas (PDF editorial A4 + Markdown editable) a partir de
scripts/docs/manual_content.py y de las capturas reales de docs/atlas-documentation/screenshots.

    python3 scripts/docs/build_manual_pdf.py

Requiere: ReportLab y Pillow (Python 3). Fuentes: Avenir Next y Menlo del sistema (macOS).
Salida: docs/atlas-documentation/ATLAS_MANUAL_DE_USUARIO.pdf y .md, capturas anotadas
(screenshots/*/anotadas/) y diagramas (diagrams/*.svg).
"""
import json
import os
import re
import sys
from datetime import date

from PIL import Image as PILImage, ImageDraw, ImageFont
from reportlab.graphics import renderSVG
from reportlab.graphics.shapes import Drawing, Line, Polygon, Rect, String
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.pdfmetrics import registerFontFamily
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas as rl_canvas
from reportlab.platypus import (BaseDocTemplate, CondPageBreak, Flowable, Frame, Image, KeepTogether, NextPageTemplate,
                                PageBreak, PageTemplate, Paragraph, Spacer, Table, TableStyle)
from reportlab.platypus.tableofcontents import TableOfContents

sys.path.insert(0, os.path.dirname(__file__))
from manual_content import CHAPTERS, MANUAL  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUTDIR = os.path.join(ROOT, 'docs', 'atlas-documentation')
SHOTS = os.path.join(OUTDIR, 'screenshots')
CACHE = os.environ.get('ATLAS_DOC_CACHE', os.path.join(ROOT, 'node_modules', '.cache', 'atlas-manual'))
os.makedirs(CACHE, exist_ok=True)
os.makedirs(os.path.join(OUTDIR, 'diagrams'), exist_ok=True)

# ----------------------------------------------------------------------------- estilo
NAVY = colors.HexColor('#0b1020')
INK = colors.HexColor('#0f172a')
TEXT = colors.HexColor('#1e293b')
MUTED = colors.HexColor('#64748b')
LINE = colors.HexColor('#e2e8f0')
SOFT = colors.HexColor('#f1f5f9')
ACCENT = colors.HexColor('#1d4ed8')
ACCENT2 = colors.HexColor('#7c3aed')
CYAN = colors.HexColor('#22d3ee')
VIOLET = colors.HexColor('#a855f7')
TIP_BG, TIP_BD = colors.HexColor('#eff6ff'), colors.HexColor('#3b82f6')
WARN_BG, WARN_BD = colors.HexColor('#fff7ed'), colors.HexColor('#ea580c')
NOTE_BG, NOTE_BD = colors.HexColor('#f8fafc'), colors.HexColor('#94a3b8')
AVAIL_BG, AVAIL_BD = colors.HexColor('#f5f3ff'), colors.HexColor('#7c3aed')

AV = '/System/Library/Fonts/Avenir Next.ttc'
pdfmetrics.registerFont(TTFont('Av', AV, subfontIndex=7))
pdfmetrics.registerFont(TTFont('Av-Med', AV, subfontIndex=5))
pdfmetrics.registerFont(TTFont('Av-Demi', AV, subfontIndex=2))
pdfmetrics.registerFont(TTFont('Av-Bold', AV, subfontIndex=0))
pdfmetrics.registerFont(TTFont('Av-It', AV, subfontIndex=4))
pdfmetrics.registerFont(TTFont('Av-Heavy', AV, subfontIndex=8))
registerFontFamily('Av', normal='Av', bold='Av-Demi', italic='Av-It', boldItalic='Av-Demi')
pdfmetrics.registerFont(TTFont('Sym', '/System/Library/Fonts/Supplemental/Arial Unicode.ttf'))
_AV_CMAP = set(pdfmetrics.getFont('Av').face.charToGlyph.keys())
_SYM_CMAP = set(pdfmetrics.getFont('Sym').face.charToGlyph.keys())


def missing_in_avenir(ch):
    return ord(ch) > 127 and ord(ch) not in _AV_CMAP and ord(ch) in _SYM_CMAP

PAGE_W, PAGE_H = A4
M_L = M_R = 20 * mm
M_T, M_B = 24 * mm, 20 * mm
CW = PAGE_W - M_L - M_R

st = {
    'body': ParagraphStyle('body', fontName='Av', fontSize=10.2, leading=15.2, textColor=TEXT, spaceAfter=6),
    'h2': ParagraphStyle('h2', fontName='Av-Demi', fontSize=13.5, leading=18, textColor=INK, spaceBefore=10, spaceAfter=5),
    'cap': ParagraphStyle('cap', fontName='Av-It', fontSize=8.4, leading=11, textColor=MUTED, alignment=TA_CENTER, spaceBefore=3, spaceAfter=10),
    'legend': ParagraphStyle('legend', fontName='Av', fontSize=8.2, leading=11.5, textColor=TEXT, alignment=TA_CENTER, spaceAfter=10),
    'cell': ParagraphStyle('cell', fontName='Av', fontSize=8.9, leading=12.2, textColor=TEXT),
    'cellh': ParagraphStyle('cellh', fontName='Av-Demi', fontSize=8.9, leading=12.2, textColor=colors.white),
    'boxt': ParagraphStyle('boxt', fontName='Av-Demi', fontSize=9.6, leading=13, textColor=INK, spaceAfter=2),
    'boxb': ParagraphStyle('boxb', fontName='Av', fontSize=9.3, leading=13.4, textColor=TEXT),
    'step': ParagraphStyle('step', fontName='Av', fontSize=10.2, leading=14.8, textColor=TEXT),
    'q': ParagraphStyle('q', fontName='Av-Demi', fontSize=10.4, leading=14.5, textColor=INK, spaceBefore=6, spaceAfter=2),
    'toc0': ParagraphStyle('toc0', fontName='Av-Med', fontSize=11, leading=19, textColor=TEXT, leftIndent=0),
}


def md_inline(t):
    """**negrita** → <b>; escapa lo demás; símbolos sin glifo en Avenir → fuente de respaldo."""
    t = t.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
    t = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', t)
    return ''.join(f'<font name="Sym">{ch}</font>' if missing_in_avenir(ch) else ch for ch in t)


# ----------------------------------------------------------------------------- imágenes
MANIFEST = json.load(open(os.path.join(SHOTS, 'manifest.json')))


def annotated(rel):
    """Crea (una vez) la versión con números sobre los controles y la devuelve."""
    key = os.path.relpath(rel, 'docs/atlas-documentation/screenshots')
    info = MANIFEST.get(key)
    if not info or not info['marks']:
        return rel, []
    cat, name = os.path.split(key)
    out_rel = f'docs/atlas-documentation/screenshots/{cat}/anotadas/{name.rsplit(".", 1)[0]}.webp'
    out = os.path.join(ROOT, out_rel)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im = PILImage.open(os.path.join(ROOT, rel)).convert('RGB')
    d = ImageDraw.Draw(im)
    s, ox, oy = info['dpr'], info['offset']['x'], info['offset']['y']
    accent = (29, 78, 216)
    k = s / 2  # marcadores proporcionales a la resolución de la captura
    font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', max(14, round(30 * k)))
    for m in info['marks']:
        b = m['box']
        x0, y0 = (b['x'] - ox) * s, (b['y'] - oy) * s
        x1, y1 = x0 + b['width'] * s, y0 + b['height'] * s
        d.rounded_rectangle([x0 - 4 * k, y0 - 4 * k, x1 + 4 * k, y1 + 4 * k], radius=10 * k, outline=accent, width=max(2, round(5 * k)))
        r = 24 * k
        cx = min(max(x0 - 6, r + 2), im.width - r - 2)
        cy = min(max(y0 - 6, r + 2), im.height - r - 2)
        d.ellipse([cx - r - 3 * k, cy - r - 3 * k, cx + r + 3 * k, cy + r + 3 * k], fill=(255, 255, 255))
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=accent)
        txt = str(m['n'])
        w = d.textlength(txt, font=font)
        d.text((cx - w / 2, cy - 18 * k), txt, fill=(255, 255, 255), font=font)
    im.save(out, 'WEBP', quality=86, method=6)
    return out_rel, [(m['n'], m['label']) for m in info['marks']]


def jpeg(rel, max_w=1400, crop=None):
    """Copia ligera para el PDF (JPEG de calidad 86), sin deformar. `crop` = (arriba, abajo) en fracción."""
    src = os.path.join(ROOT, rel)
    tag = f'-c{int(crop[0]*100)}-{int(crop[1]*100)}' if crop else ''
    out = os.path.join(CACHE, rel.replace('/', '__').rsplit('.', 1)[0] + tag + '.jpg')
    if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(src):
        im = PILImage.open(src).convert('RGB')
        if crop:
            im = im.crop((0, round(im.height * crop[0]), im.width, round(im.height * crop[1])))
        if im.width > max_w:
            im = im.resize((max_w, round(im.height * max_w / im.width)), PILImage.LANCZOS)
        im.save(out, 'JPEG', quality=82, optimize=True, progressive=True)
    w, h = PILImage.open(out).size
    return out, w, h


class Framed(Flowable):
    """Imagen con borde fino y esquinas redondeadas."""

    def __init__(self, path, w, h):
        super().__init__()
        self.path, self.w, self.h = path, w, h
        self.width, self.height = w, h

    def draw(self):
        c = self.canv
        c.saveState()
        p = c.beginPath()
        p.roundRect(0, 0, self.w, self.h, 6)
        c.clipPath(p, stroke=0)
        c.drawImage(self.path, 0, 0, self.w, self.h)
        c.restoreState()
        c.setStrokeColor(LINE)
        c.setLineWidth(0.8)
        c.roundRect(0, 0, self.w, self.h, 6, stroke=1, fill=0)


def image_block(rel, caption, opts):
    use, marks = annotated(rel) if opts.get('annotate') else (rel, [])
    path, pw, ph = jpeg(use, crop=opts.get('crop'))
    w = CW * opts.get('width', 0.85)
    h = w * ph / pw
    max_h = 128 * mm
    if h > max_h:
        h = max_h
        w = h * pw / ph
    flow = [Table([[Framed(path, w, h)]], colWidths=[CW], style=[('ALIGN', (0, 0), (-1, -1), 'CENTER'), ('LEFTPADDING', (0, 0), (-1, -1), 0), ('RIGHTPADDING', (0, 0), (-1, -1), 0)]),
            Paragraph(md_inline(caption), st['cap'])]
    if marks and opts.get('legend', True):
        flow[-1] = Paragraph(md_inline(caption), ParagraphStyle('c2', parent=st['cap'], spaceAfter=2))
        flow.append(Paragraph('  ·  '.join(f'<font color="#1d4ed8"><b>{n}</b></font> {lbl}' for n, lbl in marks), st['legend']))
    return [KeepTogether(flow)]


def image_row(items):
    n = len(items)
    gap = 5 * mm
    cw = (CW - gap * (n - 1)) / n
    cells, caps, maxh = [], [], 0
    prepared = []
    for item in items:
        rel, cap = item[0], item[1]
        path, pw, ph = jpeg(rel, 1200, crop=item[2] if len(item) > 2 else None)
        h = cw * ph / pw
        lim = 100 * mm if n == 2 else 62 * mm
        w = cw
        if h > lim:
            h = lim
            w = h * pw / ph
        prepared.append((path, w, h, cap))
    for path, w, h, cap in prepared:
        cells.append(Framed(path, w, h))
        caps.append(Paragraph(md_inline(cap), ParagraphStyle('rc', parent=st['cap'], spaceAfter=0)))
    colw = []
    for i in range(n):
        colw += [cw] + ([gap] if i < n - 1 else [])
    row1, row2 = [], []
    for i in range(n):
        row1 += [cells[i]] + ([''] if i < n - 1 else [])
        row2 += [caps[i]] + ([''] if i < n - 1 else [])
    t = Table([row1, row2], colWidths=colw, style=[('ALIGN', (0, 0), (-1, -1), 'CENTER'), ('VALIGN', (0, 0), (-1, 0), 'BOTTOM'),
                                                   ('LEFTPADDING', (0, 0), (-1, -1), 0), ('RIGHTPADDING', (0, 0), (-1, -1), 0),
                                                   ('TOPPADDING', (0, 0), (-1, -1), 0), ('BOTTOMPADDING', (0, 0), (-1, 0), 2)])
    return [KeepTogether([t, Spacer(1, 9)])]


# ----------------------------------------------------------------------------- bloques
def callout(kind, title, text):
    bg, bd, label = {'tip': (TIP_BG, TIP_BD, 'Consejo'), 'warn': (WARN_BG, WARN_BD, 'Importante'),
                     'note': (NOTE_BG, NOTE_BD, 'Nota'), 'avail': (AVAIL_BG, AVAIL_BD, 'Disponibilidad')}[kind]
    icon = Icon(kind, bd)
    body = [Paragraph(f'<font color="{bd.hexval().replace("0x", "#")}">{label.upper()}</font> · {md_inline(title)}', st['boxt']),
            Paragraph(md_inline(text), st['boxb'])]
    t = Table([[icon, body]], colWidths=[12 * mm, CW - 12 * mm])
    t.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, -1), bg), ('LINEBEFORE', (0, 0), (0, -1), 3, bd),
                           ('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (0, 0), 7), ('LEFTPADDING', (1, 0), (1, 0), 2),
                           ('RIGHTPADDING', (0, 0), (-1, -1), 9), ('TOPPADDING', (0, 0), (-1, -1), 8), ('BOTTOMPADDING', (0, 0), (-1, -1), 8)]))
    return [Spacer(1, 3), KeepTogether([t]), Spacer(1, 8)]


class Icon(Flowable):
    """Iconos dibujados (sin dependencias): bombilla, aviso, i, estrella."""

    def __init__(self, kind, color):
        super().__init__()
        self.kind, self.color = kind, color
        self.width = self.height = 7 * mm

    def draw(self):
        c = self.canv
        s = self.width
        c.setFillColor(self.color)
        c.setStrokeColor(colors.white)
        if self.kind == 'warn':
            c.setLineJoin(1)
            p = c.beginPath()
            p.moveTo(s / 2, s)
            p.lineTo(s, 0.08 * s)
            p.lineTo(0, 0.08 * s)
            p.close()
            c.drawPath(p, fill=1, stroke=0)
            c.setFillColor(colors.white)
            c.rect(s / 2 - 0.6, 0.38 * s, 1.2, 0.3 * s, fill=1, stroke=0)
            c.circle(s / 2, 0.25 * s, 0.75, fill=1, stroke=0)
        else:
            c.circle(s / 2, s / 2, s / 2, fill=1, stroke=0)
            c.setFillColor(colors.white)
            c.setFont('Av-Bold', 11)
            ch = {'tip': '✓', 'note': 'i', 'avail': '★'}[self.kind]
            if self.kind == 'tip':
                c.setStrokeColor(colors.white)
                c.setLineWidth(1.6)
                c.line(s * 0.28, s * 0.5, s * 0.44, s * 0.33)
                c.line(s * 0.44, s * 0.33, s * 0.74, s * 0.68)
            elif self.kind == 'avail':
                pts = []
                import math
                for i in range(10):
                    r = s * (0.36 if i % 2 == 0 else 0.16)
                    a = math.pi / 2 + i * math.pi / 5
                    pts += [s / 2 + r * math.cos(a), s / 2 + r * math.sin(a)]
                p = c.beginPath()
                p.moveTo(pts[0], pts[1])
                for i in range(2, len(pts), 2):
                    p.lineTo(pts[i], pts[i + 1])
                p.close()
                c.drawPath(p, fill=1, stroke=0)
            else:
                c.drawCentredString(s / 2, s / 2 - 4, ch)


def steps(items):
    rows = []
    for i, t in enumerate(items, 1):
        num = Table([[Paragraph(f'<font color="white"><b>{i}</b></font>', ParagraphStyle('n', fontName='Av-Demi', fontSize=9, alignment=TA_CENTER, leading=11))]],
                    colWidths=[6.2 * mm], rowHeights=[6.2 * mm],
                    style=[('BACKGROUND', (0, 0), (-1, -1), ACCENT), ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'), ('ROUNDEDCORNERS', [3.1 * mm] * 4),
                           ('LEFTPADDING', (0, 0), (-1, -1), 0), ('RIGHTPADDING', (0, 0), (-1, -1), 0), ('TOPPADDING', (0, 0), (-1, -1), 0), ('BOTTOMPADDING', (0, 0), (-1, -1), 0)])
        rows.append([num, Paragraph(md_inline(t), st['step'])])
    t = Table(rows, colWidths=[10 * mm, CW - 10 * mm])
    t.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 0), ('TOPPADDING', (0, 0), (-1, -1), 2), ('BOTTOMPADDING', (0, 0), (-1, -1), 4)]))
    return [t, Spacer(1, 6)]


def bullets(items):
    rows = [[Paragraph('<font name="Sym" color="#1d4ed8">●</font>', ParagraphStyle('b', fontName='Av', fontSize=7, leading=14.8)), Paragraph(md_inline(t), st['step'])] for t in items]
    t = Table(rows, colWidths=[5 * mm, CW - 5 * mm])
    t.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 0), ('TOPPADDING', (0, 0), (-1, -1), 1), ('BOTTOMPADDING', (0, 0), (-1, -1), 2)]))
    return [t, Spacer(1, 6)]


def table(head, rows, widths):
    data = [[Paragraph(md_inline(h), st['cellh']) for h in head]] + [[Paragraph(md_inline(c), st['cell']) for c in r] for r in rows]
    t = Table(data, colWidths=[CW * w for w in widths], repeatRows=1)
    style = [('BACKGROUND', (0, 0), (-1, 0), INK), ('VALIGN', (0, 0), (-1, -1), 'TOP'),
             ('LINEBELOW', (0, 1), (-1, -1), 0.5, LINE), ('TOPPADDING', (0, 0), (-1, -1), 5), ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
             ('LEFTPADDING', (0, 0), (-1, -1), 7), ('RIGHTPADDING', (0, 0), (-1, -1), 7), ('ROUNDEDCORNERS', [4, 4, 4, 4])]
    for i in range(1, len(data)):
        if i % 2 == 0:
            style.append(('BACKGROUND', (0, i), (-1, i), SOFT))
    t.setStyle(TableStyle(style))
    return [Spacer(1, 2), t, Spacer(1, 10)]


def qa(q, a):
    return [KeepTogether([Paragraph(md_inline(q), st['q']), Paragraph(md_inline(a), st['body'])])]


def problem(title, cause, sol, support):
    head = Table([[Paragraph(f'<font color="white">{md_inline(title)}</font>', ParagraphStyle('ph', fontName='Av-Demi', fontSize=10.5, leading=14))]],
                 colWidths=[CW], style=[('BACKGROUND', (0, 0), (-1, -1), INK), ('LEFTPADDING', (0, 0), (-1, -1), 9), ('TOPPADDING', (0, 0), (-1, -1), 6), ('BOTTOMPADDING', (0, 0), (-1, -1), 6)])
    lab = ParagraphStyle('pl', fontName='Av-Demi', fontSize=8.3, leading=12, textColor=MUTED)
    sol_p = '<br/>'.join(f'<font color="#1d4ed8"><b>{i}.</b></font> {md_inline(s)}' for i, s in enumerate(sol, 1))
    body = Table([[Paragraph('POSIBLE CAUSA', lab), Paragraph(md_inline(cause), st['boxb'])],
                  [Paragraph('SOLUCIÓN', lab), Paragraph(sol_p, ParagraphStyle('ps', parent=st['boxb'], leading=14))],
                  [Paragraph('CUÁNDO PEDIR AYUDA', lab), Paragraph(md_inline(support), st['boxb'])]],
                 colWidths=[33 * mm, CW - 33 * mm],
                 style=[('VALIGN', (0, 0), (-1, -1), 'TOP'), ('BACKGROUND', (0, 0), (-1, -1), SOFT), ('LINEBELOW', (0, 0), (-1, -2), 0.5, LINE),
                        ('LEFTPADDING', (0, 0), (-1, -1), 9), ('TOPPADDING', (0, 0), (-1, -1), 5), ('BOTTOMPADDING', (0, 0), (-1, -1), 5)])
    return [KeepTogether([head, body]), Spacer(1, 10)]


# ----------------------------------------------------------------------------- diagramas
def diagram_curvas():
    w, h = CW, 62 * mm
    d = Drawing(w, h)
    classes = [('Muy suave', '< 35°', '#22c55e'), ('Suave', '35–60°', '#84cc16'), ('Media', '60–90°', '#eab308'),
               ('Cerrada', '90–120°', '#f97316'), ('Muy cerrada', '120–150°', '#ef4444'), ('Horquilla', '≥ 150°', '#7c3aed')]
    n = len(classes)
    bw = (w - 10) / n
    for i, (name, rng, col) in enumerate(classes):
        x = 5 + i * bw
        d.add(Rect(x + 2, 26 * mm, bw - 4, 9 * mm, rx=4, ry=4, fillColor=colors.HexColor(col), strokeColor=None))
        d.add(String(x + bw / 2, 29 * mm, name, fontName='Av-Demi', fontSize=8.6, fillColor=colors.white, textAnchor='middle'))
        d.add(String(x + bw / 2, 21.5 * mm, rng, fontName='Av-Med', fontSize=8.6, fillColor=INK, textAnchor='middle'))
        # Arco esquemático: cuanto más cerrada, más gira la flecha.
        import math
        ang = [25, 48, 75, 105, 135, 170][i]
        cx, cy, r = x + bw / 2, 44 * mm, 7 * mm
        pts = []
        for k in range(13):
            a = math.radians(-90 + ang * k / 12)
            pts.append((cx - r + r * math.cos(math.radians(ang * k / 12)) * 1.0, cy - r + r * math.sin(math.radians(ang * k / 12)) * 1.0))
        a0 = math.radians(180)
        prev = None
        for k in range(13):
            t = math.radians(ang * k / 12)
            px = cx + r * math.cos(math.pi - t) + r
            py = cy - 5 * mm + r * math.sin(t) * 1.0
            if prev:
                d.add(Line(prev[0], prev[1], px, py, strokeColor=colors.HexColor(col), strokeWidth=3))
            prev = (px, py)
        d.add(Line(cx + 0 - r + r, cy - 5 * mm - 6 * mm, cx + 0 - r + r, cy - 5 * mm, strokeColor=colors.HexColor(col), strokeWidth=3))
    d.add(Line(5, 17 * mm, w - 5, 17 * mm, strokeColor=LINE, strokeWidth=1))
    d.add(String(5, 10 * mm, 'Ejemplos de notas:', fontName='Av-Demi', fontSize=8.6, fillColor=INK))
    d.add(String(32 * mm, 10 * mm, '«IZQUIERDA 45°  ·  Curva suave»     «DER 60 Y IZQ 90»     «HORQUILLA DER»     «≈ 30°» (aproximado)',
                 fontName='Sym', fontSize=8.2, fillColor=TEXT))
    d.add(String(5, 3 * mm, 'Menos de 20° no se canta. Los ángulos se redondean de 5 en 5 hasta 45° y de 15 en 15 a partir de ahí.',
                 fontName='Av-It', fontSize=8, fillColor=MUTED))
    return d


def diagram_offline():
    w, h = CW, 74 * mm
    d = Drawing(w, h)
    colw = (w - 8 * mm) / 2
    cols = [('Sin conexión', '#16a34a', ['Abrir Atlas (tras la primera visita)', 'Mapa y teselas ya vistos', 'Favoritos, historial, perfil y foto', 'Rutas por calles ya descargadas', 'Demo offline de Buñol', 'Historial Rally e informes', 'Ajustes y editor de mapas']),
            ('Necesita conexión', '#ea580c', ['Primera visita', 'Teselas de zonas nuevas', 'Buscar lugares nuevos', 'Descargar calles nuevas', '«¿Qué hay aquí?» (nombre de un punto)', 'Cuenta y sincronización (próximamente)', 'Pagos de Premium (próximamente)'])]
    for i, (title, col, items) in enumerate(cols):
        x = i * (colw + 8 * mm)
        d.add(Rect(x, 0, colw, h, rx=8, ry=8, fillColor=colors.HexColor('#f8fafc'), strokeColor=colors.HexColor(col), strokeWidth=1.2))
        d.add(Rect(x, h - 11 * mm, colw, 11 * mm, rx=8, ry=8, fillColor=colors.HexColor(col), strokeColor=None))
        d.add(Rect(x, h - 11 * mm, colw, 5 * mm, fillColor=colors.HexColor(col), strokeColor=None))
        d.add(String(x + colw / 2, h - 7.4 * mm, title, fontName='Av-Demi', fontSize=10.5, fillColor=colors.white, textAnchor='middle'))
        for k, it in enumerate(items):
            y = h - 19 * mm - k * 8 * mm
            d.add(String(x + 6 * mm, y, ('✓  ' if i == 0 else '•  ') + it, fontName='Sym', fontSize=8.8, fillColor=TEXT))
    return d


DIAGRAMS = {'curvas': diagram_curvas, 'offline': diagram_offline}


# ----------------------------------------------------------------------------- documento
class Doc(BaseDocTemplate):
    def __init__(self, path, **kw):
        super().__init__(path, pagesize=A4, leftMargin=M_L, rightMargin=M_R, topMargin=M_T, bottomMargin=M_B, **kw)
        frame = Frame(M_L, M_B, CW, PAGE_H - M_T - M_B, id='f', leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
        self.addPageTemplates([PageTemplate('cover', [Frame(0, 0, PAGE_W, PAGE_H, id='c')], onPage=draw_cover),
                               PageTemplate('body', [frame], onPage=draw_page)])
        self.chapter = ''

    def afterFlowable(self, f):
        if getattr(f, 'toc_entry', None):
            level, text, key = f.toc_entry
            self.canv.bookmarkPage(key)
            self.canv.addOutlineEntry(text, key, level=level, closed=False)
            self.notify('TOCEntry', (level, text, self.page, key))
        if getattr(f, 'chapter_name', None):
            CHAPTER_AT[self.page] = f.chapter_name


class ChapterOpener(Flowable):
    def __init__(self, n, title, sub):
        super().__init__()
        self.n, self.title, self.sub = n, title, sub
        self.width, self.height = CW, 40 * mm
        self.toc_entry = (0, f'{n}. {title}', f'cap{n}')
        self.chapter_name = f'{n}. {title}'

    def draw(self):
        c = self.canv
        c.setFillColor(SOFT)
        c.roundRect(0, 0, CW, self.height, 10, fill=1, stroke=0)
        c.saveState()
        p = c.beginPath()
        p.roundRect(0, 0, 32 * mm, self.height, 10)
        c.clipPath(p, stroke=0)
        c.linearGradient(0, 0, 32 * mm, self.height, (ACCENT, ACCENT2), extend=False)
        c.restoreState()
        c.setFillColor(colors.white)
        c.setFont('Av-Heavy', 38)
        c.drawCentredString(16 * mm, self.height / 2 - 13, str(self.n))
        c.setFillColor(MUTED)
        c.setFont('Av-Demi', 8)
        c.drawString(40 * mm, self.height - 11 * mm, f'CAPÍTULO {self.n}')
        c.setFillColor(INK)
        c.setFont('Av-Bold', 22)
        c.drawString(40 * mm, self.height / 2 - 4, self.title)
        if self.sub:
            c.setFillColor(MUTED)
            c.setFont('Av', 10.5)
            c.drawString(40 * mm, 10 * mm, self.sub)


class Heading(Paragraph):
    pass


def logo(c, x, y, s):
    """Logo de Atlas (cuadrado redondeado oscuro con la flecha en degradado)."""
    c.setFillColor(colors.HexColor('#111827'))
    c.roundRect(x, y, s, s, s * 0.22, fill=1, stroke=0)
    c.saveState()
    p = c.beginPath()
    p.moveTo(x + s * 0.5, y + s * 0.84)
    p.lineTo(x + s * 0.78, y + s * 0.18)
    p.lineTo(x + s * 0.5, y + s * 0.34)
    p.lineTo(x + s * 0.22, y + s * 0.18)
    p.close()
    c.clipPath(p, stroke=0)
    c.linearGradient(x + s * 0.2, y + s * 0.2, x + s * 0.8, y + s * 0.85, (CYAN, colors.HexColor('#6366f1'), VIOLET), extend=False)
    c.restoreState()


def draw_cover(c, doc):
    c.saveState()
    c.setFillColor(NAVY)
    c.rect(0, 0, PAGE_W, PAGE_H, fill=1, stroke=0)
    # Halo de color
    c.linearGradient(0, PAGE_H * 0.55, PAGE_W, PAGE_H, (colors.HexColor('#0b1020'), colors.HexColor('#1e1b4b')), extend=False)
    c.setFillColor(NAVY)
    c.rect(0, 0, PAGE_W, PAGE_H * 0.55, fill=1, stroke=0)
    # Captura principal enmarcada
    path, pw, ph = jpeg('docs/atlas-documentation/screenshots/rally/13-rally-horizontal.webp')
    w = PAGE_W - 40 * mm
    h = w * ph / pw
    y0 = 52 * mm
    c.saveState()
    p = c.beginPath()
    p.roundRect(20 * mm, y0, w, h, 10)
    c.clipPath(p, stroke=0)
    c.drawImage(path, 20 * mm, y0, w, h)
    c.restoreState()
    c.setStrokeColor(colors.HexColor('#334155'))
    c.setLineWidth(1)
    c.roundRect(20 * mm, y0, w, h, 10, stroke=1, fill=0)
    path2, pw2, ph2 = jpeg('docs/atlas-documentation/screenshots/navigation/06b-mi-ubicacion.webp')
    w2 = 38 * mm
    h2 = w2 * ph2 / pw2
    x2, yy2 = PAGE_W - 20 * mm - w2 + 6 * mm, y0 + h - 14 * mm
    c.saveState()
    p = c.beginPath()
    p.roundRect(x2, yy2, w2, h2, 8)
    c.clipPath(p, stroke=0)
    c.drawImage(path2, x2, yy2, w2, h2)
    c.restoreState()
    c.setStrokeColor(colors.HexColor('#475569'))
    c.roundRect(x2, yy2, w2, h2, 8, stroke=1, fill=0)
    # Marca
    logo(c, 20 * mm, PAGE_H - 52 * mm, 20 * mm)
    c.setFillColor(colors.white)
    c.setFont('Av-Bold', 40)
    c.drawString(46 * mm, PAGE_H - 41 * mm, 'Atlas')
    c.setFillColor(colors.HexColor('#94a3b8'))
    c.setFont('Av-Demi', 10)
    c.drawString(47 * mm, PAGE_H - 49 * mm, 'N A V E G A C I Ó N')
    c.setFillColor(colors.white)
    c.setFont('Av-Bold', 30)
    c.drawString(20 * mm, PAGE_H - 80 * mm, MANUAL['title'])
    c.setFillColor(colors.HexColor('#cbd5e1'))
    c.setFont('Av', 13)
    c.drawString(20 * mm, PAGE_H - 90 * mm, MANUAL['subtitle'])
    c.setStrokeColor(CYAN)
    c.setLineWidth(3)
    c.line(20 * mm, PAGE_H - 97 * mm, 52 * mm, PAGE_H - 97 * mm)
    c.setFillColor(colors.HexColor('#94a3b8'))
    c.setFont('Av', 9)
    c.drawString(20 * mm, 30 * mm, MANUAL['version'])
    c.drawString(20 * mm, 24 * mm, 'Capturas reales de Atlas · datos © colaboradores de OpenStreetMap')
    c.setFillColor(colors.HexColor('#64748b'))
    c.drawRightString(PAGE_W - 20 * mm, 24 * mm, 'ferrerversion.github.io/Atlas')
    c.restoreState()


def draw_page(c, doc):
    c.saveState()
    # Encabezado
    logo(c, M_L, PAGE_H - 14.5 * mm, 5.2 * mm)
    c.setFont('Av-Demi', 8.2)
    c.setFillColor(INK)
    c.drawString(M_L + 7.5 * mm, PAGE_H - 13.2 * mm, 'Atlas')
    c.setFont('Av', 8.2)
    c.setFillColor(MUTED)
    c.drawString(M_L + 16 * mm, PAGE_H - 13.2 * mm, '·  Manual de usuario')
    c.setStrokeColor(LINE)
    c.setLineWidth(0.6)
    c.line(M_L, PAGE_H - 16.5 * mm, PAGE_W - M_R, PAGE_H - 16.5 * mm)
    c.restoreState()


CHAPTER_AT = {}


def chapter_for(page):
    starts = [p for p in CHAPTER_AT if p <= page]
    return CHAPTER_AT[max(starts)] if starts else ''


class NumberedCanvas(rl_canvas.Canvas):
    """Pie con «página X de Y» (dos pasadas)."""

    def __init__(self, *a, **kw):
        super().__init__(*a, **kw)
        self._saved = []

    def showPage(self):
        self._saved.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        total = len(self._saved)
        for state in self._saved:
            self.__dict__.update(state)
            if self._pageNumber > 1:
                self.setStrokeColor(LINE)
                self.setLineWidth(0.6)
                self.line(M_L, 13 * mm, PAGE_W - M_R, 13 * mm)
                self.setFont('Av', 8)
                self.setFillColor(MUTED)
                self.drawString(M_L, 8.5 * mm, 'Atlas · Navegación — Manual de usuario')
                self.drawRightString(PAGE_W - M_R, 8.5 * mm, f'Página {self._pageNumber} de {total}')
                ch = chapter_for(self._pageNumber)
                if ch:
                    self.setFont('Av', 8.2)
                    self.drawRightString(PAGE_W - M_R, PAGE_H - 13.2 * mm, ch)
            super().showPage()
        super().save()


def build_story():
    story = [NextPageTemplate('body'), PageBreak()]
    # Índice
    toc = TableOfContents()
    toc.levelStyles = [ParagraphStyle('t0', fontName='Av-Med', fontSize=11, leading=17, textColor=TEXT, leftIndent=0, rightIndent=10)]
    toc.dotsMinLevel = 0
    story += [Paragraph('Índice', ParagraphStyle('ti', fontName='Av-Bold', fontSize=24, leading=30, textColor=INK, spaceAfter=4)),
              Paragraph('Pulsa un capítulo para ir directamente a él.', ParagraphStyle('ts', parent=st['body'], textColor=MUTED, spaceAfter=10)),
              toc]
    for n, (title, sub, blocks) in enumerate(CHAPTERS, 1):
        # Página nueva solo si queda poco sitio: así no quedan páginas casi vacías al final de cada capítulo.
        story += [PageBreak() if n == 1 else CondPageBreak(150 * mm), Spacer(1, 0 if n == 1 else 6 * mm), ChapterOpener(n, title, sub), Spacer(1, 9 * mm)]
        for b in blocks:
            k = b[0]
            if k == 'p':
                story.append(Paragraph(md_inline(b[1]), st['body']))
            elif k == 'h':
                story += [CondPageBreak(45 * mm), Paragraph(md_inline(b[1]), st['h2'])]
            elif k == 'steps':
                story += steps(b[1])
            elif k == 'bullets':
                story += bullets(b[1])
            elif k in ('tip', 'warn', 'note', 'avail'):
                story += callout(k, b[1], b[2])
            elif k == 'img':
                story += image_block(b[1], b[2], b[3] if len(b) > 3 else {})
            elif k == 'imgrow':
                story += image_row(b[1])
            elif k == 'table':
                story += table(b[1], b[2], b[3])
            elif k == 'diagram':
                dr = DIAGRAMS[b[1]]()
                renderSVG.drawToFile(dr, os.path.join(OUTDIR, 'diagrams', f'manual-{b[1]}.svg'))
                story += [KeepTogether([dr, Paragraph(md_inline(b[2]), st['cap'])])]
            elif k == 'qa':
                story += qa(b[1], b[2])
            elif k == 'problem':
                story += problem(b[1], b[2], b[3], b[4])
            else:
                raise ValueError(k)
    return story


# ----------------------------------------------------------------------------- Markdown
def to_md():
    rel = lambda p: os.path.relpath(os.path.join(ROOT, p), OUTDIR)
    L = [f'# Atlas · {MANUAL["title"]}', '', f'*{MANUAL["subtitle"]}.*  ', f'*{MANUAL["version"]}.*', '',
         '> Versión editable del manual. El PDF ([ATLAS_MANUAL_DE_USUARIO.pdf](ATLAS_MANUAL_DE_USUARIO.pdf)) se genera desde el mismo contenido con `python3 scripts/docs/build_manual_pdf.py`.', '', '## Índice', '']
    for n, (t, _, _) in enumerate(CHAPTERS, 1):
        slug = re.sub(r'[^a-z0-9áéíóúñü -]', '', f'{n}. {t}'.lower()).replace(' ', '-')
        L.append(f'{n}. [{t}](#{slug})')
    for n, (title, sub, blocks) in enumerate(CHAPTERS, 1):
        L += ['', '---', '', f'## {n}. {title}', '']
        if sub:
            L += [f'*{sub}*', '']
        for b in blocks:
            k = b[0]
            if k == 'p':
                L += [b[1], '']
            elif k == 'h':
                L += [f'### {b[1]}', '']
            elif k == 'steps':
                L += [f'{i}. {s}' for i, s in enumerate(b[1], 1)] + ['']
            elif k == 'bullets':
                L += [f'- {s}' for s in b[1]] + ['']
            elif k in ('tip', 'warn', 'note', 'avail'):
                lab = {'tip': '💡 Consejo', 'warn': '⚠️ Importante', 'note': 'ℹ️ Nota', 'avail': '★ Disponibilidad'}[k]
                L += [f'> **{lab} · {b[1]}**  ', f'> {b[2]}', '']
            elif k == 'img':
                use, marks = annotated(b[1]) if (len(b) > 3 and b[3].get('annotate')) else (b[1], [])
                L += [f'![{b[2]}]({rel(use)})', '', f'*{b[2]}*' + (('  \n' + ' · '.join(f'**{n_}** {l}' for n_, l in marks)) if marks else ''), '']
            elif k == 'imgrow':
                L += ['| ' + ' | '.join(it[1] for it in b[1]) + ' |', '|' + '---|' * len(b[1]), '| ' + ' | '.join(f'![{it[1]}]({rel(it[0])})' for it in b[1]) + ' |', '']
            elif k == 'table':
                L += ['| ' + ' | '.join(b[1]) + ' |', '|' + '---|' * len(b[1])] + ['| ' + ' | '.join(r) + ' |' for r in b[2]] + ['']
            elif k == 'diagram':
                L += [f'![{b[2]}](diagrams/manual-{b[1]}.svg)', '', f'*{b[2]}*', '']
            elif k == 'qa':
                L += [f'**{b[1]}**  ', b[2], '']
            elif k == 'problem':
                L += [f'#### {b[1]}', '', f'**Posible causa:** {b[2]}', '', '**Solución:**', ''] + [f'{i}. {s}' for i, s in enumerate(b[3], 1)] + ['', f'**Cuándo pedir ayuda:** {b[4]}', '']
    return '\n'.join(L) + '\n'


def main():
    out = os.path.join(OUTDIR, 'ATLAS_MANUAL_DE_USUARIO.pdf')
    doc = Doc(out, title='Atlas · Manual de usuario', author='Atlas (FerrerVersion)', subject='Manual de usuario de Atlas · Navegación',
              creator='scripts/docs/build_manual_pdf.py (ReportLab)', keywords='Atlas, navegación, manual, Modo Rally, OpenStreetMap', lang='es-ES')
    doc.multiBuild(build_story(), canvasmaker=NumberedCanvas)
    with open(os.path.join(OUTDIR, 'ATLAS_MANUAL_DE_USUARIO.md'), 'w', encoding='utf-8') as f:
        f.write(to_md())
    print('PDF:', out)


if __name__ == '__main__':
    main()
