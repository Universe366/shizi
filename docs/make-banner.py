from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICON = os.path.join(ROOT, 'desktop/resources/extension/icons/icon128.png')
SHOT = os.path.join(ROOT, 'docs/screenshots/desktop-main.png')
BOLD = 'C:/Windows/Fonts/msyhbd.ttc'
SANS = 'C:/Windows/Fonts/msyh.ttc'

PAPER = '#f6f5f1'
INK = '#1b1c19'
MUTED = '#6f746c'
FAINT = '#9a9e95'
ACCENT = '#22637a'
PINK = '#e85d8a'
BORDER = '#ddd8ce'

def font(path, size):
    return ImageFont.truetype(path, size)

def rounded(im, radius):
    mask = Image.new('L', im.size, 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle([0, 0, im.size[0] - 1, im.size[1] - 1], radius=radius, fill=255)
    out = im.convert('RGBA')
    out.putalpha(mask)
    return out

def paste_icon(img, xy, size):
    icon = Image.open(ICON).convert('RGBA').resize((size, size), Image.LANCZOS)
    img.alpha_composite(icon, xy)

def pills(draw, labels, x, y, f):
    for label in labels:
        box = draw.textbbox((0, 0), label, font=f)
        w = box[2] - box[0] + 26
        draw.rounded_rectangle([x, y, x + w, y + 31], radius=15, outline=BORDER, width=1, fill='#fffdf9')
        draw.text((x + 13, y + 5), label, font=f, fill=ACCENT)
        x += w + 8

def banner():
    W, H = 1280, 380
    img = Image.new('RGBA', (W, H), PAPER)
    d = ImageDraw.Draw(img)
    d.ellipse([980, -260, 1420, 420], fill='#e8eff0')
    d.ellipse([1120, 170, 1440, 520], fill='#f3e4ea')
    d.rounded_rectangle([36, 28, W - 36, H - 28], radius=28, outline='#e6e0d5', width=1)
    paste_icon(img, (70, 68), 104)
    d.text((198, 70), 'S H I Z I   ·   本地优先', font=font(SANS, 17), fill=FAINT)
    d.text((194, 94), '拾字', font=font(BOLD, 104), fill=INK)
    d.text((200, 228), '视频与网页的 AI 笔记工作台', font=font(SANS, 31), fill=MUTED)
    pills(d, ['B站', 'YouTube', '网页', '播客', '本地音视频'], 200, 292, font(SANS, 19))
    d.text((1020, 70), '字幕 · 总结 · 对话', font=font(SANS, 17), fill=ACCENT)
    d.text((1020, 100), '都在这一个窗口', font=font(BOLD, 26), fill=INK)
    d.text((1020, 142), '本地 SQLite · 数据留在本机', font=font(SANS, 15), fill=MUTED)
    img.convert('RGB').save(os.path.join(ROOT, 'docs/banner.png'), quality=95)
    return img

def social():
    W, H = 1280, 640
    img = Image.new('RGBA', (W, H), PAPER)
    d = ImageDraw.Draw(img)
    d.ellipse([840, -260, 1420, 420], fill='#e8eff0')
    d.ellipse([1070, 430, 1450, 760], fill='#f3e4ea')
    paste_icon(img, (76, 82), 92)
    d.text((190, 84), 'S H I Z I   ·   本地优先', font=font(SANS, 17), fill=FAINT)
    d.text((186, 108), '拾字', font=font(BOLD, 92), fill=INK)
    d.text((190, 224), '视频与网页的', font=font(BOLD, 40), fill=INK)
    d.text((190, 274), 'AI 笔记工作台', font=font(BOLD, 40), fill=ACCENT)
    d.text((190, 346), 'B站 · YouTube · 网页 · 播客 · 本地音视频', font=font(SANS, 20), fill=MUTED)
    d.text((190, 384), '字幕、总结、对话、笔记与本地库', font=font(SANS, 18), fill=FAINT)
    shot = Image.open(SHOT).convert('RGB')
    shot = shot.resize((560, 358), Image.LANCZOS)
    shot = rounded(shot, 18)
    shadow = Image.new('RGBA', (620, 420), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle([24, 24, 596, 390], radius=24, fill=(20, 20, 18, 38))
    shadow = shadow.filter(ImageFilter.GaussianBlur(18))
    img.alpha_composite(shadow, (640, 92))
    img.alpha_composite(shot, (670, 118))
    d.rounded_rectangle([670, 118, 1230, 476], radius=18, outline='#ddd8ce', width=1)
    d.text((690, 510), '桌面端 · 侧栏字幕/总结/对话 · 本地库', font=font(SANS, 17), fill=FAINT)
    img.convert('RGB').save(os.path.join(ROOT, 'docs/social-preview.png'), quality=95)

def logo():
    size = 300
    img = Image.new('RGBA', (size, size), PAPER)
    paste_icon(img, (50, 50), 200)
    img.convert('RGB').save(os.path.join(ROOT, 'docs/store/logo-300.png'), quality=95)

def promo(w, h, small=False):
    img = Image.new('RGBA', (w, h), PAPER)
    d = ImageDraw.Draw(img)
    d.ellipse([w * 0.72, -h * 0.5, w * 1.2, h * 0.8], fill='#e8eff0')
    paste_icon(img, (int(w * 0.06), int(h * 0.16)), int(h * 0.28))
    d.text((int(w * 0.06) + int(h * 0.28) + 18, int(h * 0.17)), '拾字', font=font(BOLD, int(h * 0.16)), fill=INK)
    d.text((int(w * 0.06), int(h * 0.58)), 'AI 笔记工作台' if small else '视频与网页的 AI 笔记工作台', font=font(SANS, int(h * 0.075)), fill=MUTED)
    name = f'promo-{"small" if small else "large"}-{w}x{h}.png'
    img.convert('RGB').save(os.path.join(ROOT, 'docs/store', name), quality=95)

if __name__ == '__main__':
    os.makedirs(os.path.join(ROOT, 'docs/store'), exist_ok=True)
    banner()
    social()
    logo()
    promo(1400, 560)
    promo(440, 280, small=True)
    print('banner, social preview and store assets updated')
