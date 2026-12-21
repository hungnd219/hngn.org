#!/usr/bin/env python3
"""Builds an article page for hngn.org from a Markdown file.

    python3 _writing/build.py <slug> [bundle-folder] [--date YYYY-MM-DD] [--card N]

Reads  _writing/<slug>.md
Writes <slug>/index.html   (the page, shown inside the board's frame by assets/board.js)

With a bundle folder (an unzipped draft: <slug>.md plus the pictures it refers to), the Markdown is
first copied to _writing/<slug>.md and each picture is converted to WebP beside the page.

The date under the standfirst is, in this order: a date line in the Markdown, --date, the date the
page already shows, today.

--card N makes exhibit N the picture that messaging apps and social sites show beside a link to the
page (<slug>/card.jpg). A rebuild keeps the choice; --card 0 drops it.

Needs Python 3.9+ and Pillow (pip install pillow). See _writing/README.md for what the Markdown may hold.
"""
import datetime
import hashlib
import html
import re
import shutil
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
SITE = HERE.parent
ORIGIN = 'https://hngn.org'
EMAIL = 'hung@hngn.org'   # shown at the end of every page
# the screens on the home board a page can belong to: its icon there, where Back leads, and what kind of
# page it is to sites that show link previews. The Markdown picks one with "section:" (see README).
SECTIONS = {
    'Writing': ('pen', '../#writing', 'article'),
    'Projects': ('box', '../#projects', 'website'),
}
WEBP_QUALITY = 82
SMALLER = (800, 1200)   # widths of the smaller copies of each picture, for phones and small windows
CARD = (1200, 630)          # the link-preview picture: the size and shape most apps show without cropping
CARD_GROUND = '#1f1a15'     # the board's frame colour
SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'

esc = lambda s: html.escape(s, quote=False)
attr = lambda s: html.escape(s, quote=True)


class Unsupported(Exception):
    pass


# ---------------------------------------------------------------- inline text
def smart_quotes(s):
    """Straight quotes and apostrophes become typographic ones."""
    out = []
    for i, c in enumerate(s):
        prev = s[i - 1] if i else ' '
        nxt = s[i + 1] if i + 1 < len(s) else ' '
        if c == '"':
            c = '“' if (prev.isspace() or prev in '([{—–-/“‘') else '”'
        elif c == "'":
            c = '‘' if (prev.isspace() or prev in '([{—–-/“') and not nxt.isspace() else '’'
        out.append(c)
    return ''.join(out)


class Inline:
    """Markdown inside a block: code, links, bold, italic; plus note numbers and quotes."""

    def __init__(self):
        self.refs = {}       # note number -> how many times the text points to it
        self.kept = []

    def keep(self, markup):
        self.kept.append(markup)
        return f'\x00{len(self.kept) - 1}\x00'

    def link(self, m):
        url = m.group(2)
        text = self.pieces(m.group(1), notes=False)
        ext = ' target="_blank" rel="noopener"' if re.match(r'https?://', url) else ''
        return self.keep(f'<a href="{attr(url)}"{ext}>{text}</a>')

    def ref(self, m):
        n = int(m.group(0).translate(str.maketrans(SUP, '0123456789')))
        k = self.refs[n] = self.refs.get(n, 0) + 1
        rid = f'r{n}' if k == 1 else f'r{n}-{k}'
        # ordinary digits, raised by the stylesheet: the superscript characters themselves come from
        # different parts of a font (¹²³ apart from ⁴⁵⁶…), sometimes different fonts, and sit unevenly
        return self.keep(f'<a class="ref" id="{rid}" href="#n{n}" aria-label="Note {n}">{n}</a>')

    def pieces(self, s, notes):
        s = re.sub(r'`([^`]+)`', lambda m: self.keep(f'<code>{esc(m.group(1))}</code>'), s)
        s = re.sub(r'\\([!-/:-@\[-`{-~])', lambda m: self.keep(esc(m.group(1))), s)   # \~ is a plain ~
        s = re.sub(r'(?<!!)\[([^\]]+)\]\(([^()\s]+)\)', self.link, s)
        s = smart_quotes(esc(s))
        if notes:
            s = re.sub(f'[{SUP}]+', self.ref, s)
        s = re.sub(r'\*\*(?=\S)(.+?)(?<=\S)\*\*', r'<strong>\1</strong>', s)
        s = re.sub(r'\*(?=\S)(.+?)(?<=\S)\*', r'<em>\1</em>', s)
        return s

    def render(self, s, notes=True):
        s = self.pieces(' '.join(s.split()), notes)
        while '\x00' in s:
            s = re.sub('\x00(\\d+)\x00', lambda m: self.kept[int(m.group(1))], s)
        left = re.sub(r'<[^>]+>', '', s)
        if re.search(r'[*`]|\]\(', left):
            raise Unsupported(f'Markdown left over in: {left[:90]}')
        return s


def plain(markup):
    return html.unescape(re.sub(r'<[^>]+>', '', markup))


def slug_of(text):
    import unicodedata
    t = unicodedata.normalize('NFD', text.replace('Đ', 'D').replace('đ', 'd'))
    t = ''.join(c for c in t if not unicodedata.combining(c)).lower()
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')


# ---------------------------------------------------------------- blocks
MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']


def month_of(text):
    """A line that is only a month and a year (Nov 2026, November 2026): (2026, 11)."""
    m = re.fullmatch(r'([A-Za-z]{3,9})\.? (\d{4})', text.strip())
    names = [n.lower() for n in MONTHS]
    if m and m.group(1)[:3].lower() in names:
        return int(m.group(2)), names.index(m.group(1)[:3].lower()) + 1
    return None


def date_of(text):
    """A line that is only a date: 11 Dec 2026, December 11, 2026 or 2026-12-11."""
    t = text.strip().replace('.', '')
    m = re.fullmatch(r'(\d{4})-(\d\d)-(\d\d)', t)
    if m:
        return datetime.date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
    m = re.fullmatch(r'(\d{1,2}) ([A-Za-z]{3,9}),? (\d{4})', t) or re.fullmatch(r'()([A-Za-z]{3,9}) (\d{1,2}), (\d{4})', t)
    if not m:
        return None
    g = [x for x in m.groups() if x]
    d, mon, y = (g[0], g[1], g[2]) if g[0].isdigit() else (g[1], g[0], g[2])
    if mon[:3].title() not in MONTHS:
        return None
    return datetime.date(int(y), MONTHS.index(mon[:3].title()) + 1, int(d))


def build(slug, bundle=None, date=None, card=None):
    src = HERE / f'{slug}.md'
    out = SITE / slug
    if bundle:
        bundle = Path(bundle)
        shutil.copyfile(bundle / f'{slug}.md', src)
    text = src.read_text(encoding='utf-8').strip()
    # settings, if any: a comment at the very top holding "name: value" lines
    opts = {}
    m = re.match(r'<!--(.*?)-->\s*', text, re.S)
    if m:
        for line in m.group(1).strip().splitlines():
            k, sep, v = line.partition(':')
            if not sep or k.strip().lower() not in ('section', 'date', 'card', 'pictures', 'contact'):
                raise Unsupported(f'Setting not understood: "{line.strip()}" (known: section, date, card, pictures, contact)')
            opts[k.strip().lower()] = v.strip()
        text = text[m.end():]
    section = opts.get('section', 'Writing')
    if section not in SECTIONS:
        raise Unsupported(f'section: {section} is not one of {", ".join(SECTIONS)}')
    icon, back, kind = SECTIONS[section]
    if opts.get('pictures', 'cards') not in ('cards', 'bare'):
        raise Unsupported(f'pictures: {opts["pictures"]} is not "cards" (on white, the default) or "bare"')
    bare = opts.get('pictures') == 'bare'   # screenshots and photographs: no white card around them
    blocks = [b.strip('\n') for b in re.split(r'\n\s*\n', text)]
    if not blocks or not blocks[0].startswith('# '):
        raise Unsupported('The file must start with "# Title".')
    inl = Inline()
    title = inl.render(blocks.pop(0)[2:], notes=False)

    # what sits between the title and the first chapter: a notice in bold (a draft's), the
    # standfirst in italics, the byline and a date. The page shows title, standfirst, date
    # and, on a draft, the notice.
    flag = dek = byline = day = None
    while blocks and not blocks[0].startswith('#'):
        b = blocks[0]
        if re.fullmatch(r'\*\*\[[^\]]+\]\([^()\s]+\)\*\*', b):   # a button: the text has begun
            break
        if flag is None and re.fullmatch(r'\*\*[^*]+\*\*', b):
            flag = inl.render(b[2:-2], notes=False)
        elif dek is None and re.fullmatch(r'\*[^*]+\*', b):
            dek = inl.render(b[1:-1], notes=False)
        elif byline is None and b.startswith('By '):
            byline = inl.render(b, notes=False)
        elif day is None and date_of(b):
            day = date_of(b)
        elif day is None and month_of(b):
            day = month_of(b)
        else:
            break
        blocks.pop(0)
    draft = bool(flag and plain(flag).upper().startswith('DRAFT'))
    dated = opts.get('date', '').lower() != 'none'
    if day is None and date:
        day = datetime.date.fromisoformat(date)
    if day is None and (out / 'index.html').exists():
        m = re.search(r'<time datetime="(\d{4}-\d\d-\d\d)"', (out / 'index.html').read_text(encoding='utf-8'))
        day = m and datetime.date.fromisoformat(m.group(1))
    day = day or datetime.date.today()
    if isinstance(day, tuple):   # a month, not a day
        stamp, shown = f'{day[0]}-{day[1]:02d}', f'{MONTHS[day[1] - 1]} {day[0]}'
    else:
        stamp, shown = day.isoformat(), f'{day.day} {MONTHS[day.month - 1]} {day.year}'

    body, used = [], []
    in_notes = False
    pictures = {}   # source path -> (output name, width, height)
    exhibits = {}   # exhibit number -> (output name, description)

    def picture(path):
        if path not in pictures:
            name = Path(path).with_suffix('.webp')
            dest = out / name
            if bundle:
                dest.parent.mkdir(parents=True, exist_ok=True)
                with Image.open(bundle / path) as im:
                    if im.mode in ('RGBA', 'LA') or 'transparency' in im.info:   # pictures sit on white cards
                        im = im.convert('RGBA')
                        white = Image.new('RGBA', im.size, 'white')
                        im = Image.alpha_composite(white, im)
                    im = im.convert('RGB')
                    # pixel art and other flat pictures of a few colours stay exact (and come out smaller)
                    flat = Path(path).suffix.lower() == '.png' and im.getcolors(256) is not None
                    im.save(dest, 'WEBP', method=6, **({'lossless': True} if flat else {'quality': WEBP_QUALITY}))
            if not dest.exists():
                raise Unsupported(f'Picture not found: {dest} (pass the bundle folder to convert it)')
            with Image.open(dest) as im:
                pictures[path] = (name.as_posix(), *im.size, smaller(dest, im))
        return pictures[path]

    def smaller(dest, im):
        # Smaller copies beside the full-size one, for the page's srcset: a phone then opens a picture of the
        # size it draws. A tall exhibit at full size takes some 50 MB of memory once opened, which the browsers
        # inside apps (Instagram, Messenger) often refuse, leaving a broken picture.
        w, h = im.size
        flat = dest.read_bytes()[12:16] == b'VP8L'
        copies = []
        if flat:   # exact pictures get one exact copy, and only if they were doubled pixel art to begin with
            half = im.convert('RGB').resize((w // 2, h // 2), Image.NEAREST)
            if w % 2 == 0 and h % 2 == 0 and w // 2 >= 640 and half.resize((w, h), Image.NEAREST).tobytes() == im.convert('RGB').tobytes():
                copies.append((w // 2, half, {'lossless': True}))
        else:
            copies = [(vw, None, {'quality': WEBP_QUALITY}) for vw in SMALLER if vw <= w * .8]
        found = []
        for vw, small, how in copies:
            copy = dest.with_name(f'{dest.stem}-{vw}.webp')
            if bundle or not copy.exists():
                (small or im.convert('RGB').resize((vw, round(h * vw / w)), Image.LANCZOS)).save(copy, 'WEBP', method=6, **how)
            found.append((copy.relative_to(out).as_posix(), vw))
        return found

    def stamped(name):
        # the address with a mark of the file's contents, so a replaced picture is fetched afresh
        return f'{name}?v={hashlib.sha1((out / name).read_bytes()).hexdigest()[:8]}'

    def figure(img, caption=None, per=1):
        alt, path = img
        name, w, h, copies = picture(path)
        cap, fid = '', ''
        if caption:
            text = inl.render(caption)
            m = re.match(r'((?:Exhibit|Figure) (\d+))\.\s*(.*)', text, re.S)
            if m:
                fid = f' id="{m.group(1).lower().replace(" ", "-")}"'
                exhibits[int(m.group(2))] = (name, alt)
                text = f'<span class="exn">{m.group(1)}.</span>{m.group(3)}'
            cap = f'<figcaption>{text}</figcaption>'
        src_ = attr(stamped(name))
        # which copy to fetch: the text column is 738px wide at most, and about 88% of a narrower window
        choice = (' srcset="' + ', '.join(f'{attr(stamped(n))} {vw}w' for n, vw in copies + [(name, w)]) + '"'
                  f' sizes="(min-width: 860px) {round(738 / per)}px, {round(88 / per)}vw"') if copies else ''
        return (f'<figure class="exhibit{" bare" if bare else ""}"{fid}>{cap}'
                f'<a href="{src_}" target="_blank" rel="noopener" title="Open full size">'
                f'<img src="{src_}" alt="{attr(smart_quotes(alt))}"{choice} width="{w}" height="{h}" loading="lazy" decoding="async"></a></figure>')

    image_of = lambda b: (lambda m: (m.group(1), m.group(2)) if m else None)(re.fullmatch(r'!\[([^\]]*)\]\(([^)\s]+)\)', b))
    i = 0
    while i < len(blocks):
        b = blocks[i]
        nxt = blocks[i + 1] if i + 1 < len(blocks) else ''
        i += 1
        if re.match(r'(```|~~~|\||<|#{4,} |    )', b):
            raise Unsupported(f'Not handled (code blocks, tables, HTML, deep headings): {b[:60]}')
        if b.startswith('## ') or b.startswith('### '):
            level, text = (2, b[3:]) if b.startswith('## ') else (3, b[4:])
            text = inl.render(text, notes=False)
            hid = slug_of(plain(text))
            n = 2
            while hid in used:
                hid = f'{slug_of(plain(text))}-{n}'; n += 1
            used.append(hid)
            if in_notes:
                body.append('</section>'); in_notes = False
            if level == 2 and plain(text).lower() in ('notes', 'sources', 'references'):
                in_notes = True
                body.append(f'<section class="notes"><h2 id="{hid}">{text}</h2>')
                continue
            m = re.match(r'([IVXLC]+|\d+)\.\s+(.*)', text) if level == 2 else None
            if m:
                text = f'<span class="num">{m.group(1)}.</span> {m.group(2)}'
            body.append(f'<h{level} id="{hid}">{text}</h{level}>')
        elif b in ('◆', '***', '---', '* * *'):
            body.append('<hr>')
        elif re.fullmatch(r'\*\*\[[^\]]+\]\([^()\s]+\)\*\*', b):   # a link in bold, alone: a button
            body.append('<p class="cta">' + inl.render(b[2:-2], notes=False).replace('<a ', '<a class="btn" ', 1) + '</p>')
        elif image_of(b):
            body.append(figure(image_of(b)))
        elif '\n' in b and all(image_of(line.strip()) for line in b.split('\n')):   # pictures on consecutive lines: side by side
            lines = b.split('\n')
            row = [figure(image_of(line.strip()), per=len(lines)) for line in lines]
            body.append(f'<div class="pics" style="--n: {len(row)}">' + ''.join(row) + '</div>')
        elif image_of(nxt) and re.fullmatch(r'\*[^*].*\*', b, re.S):
            body.append(figure(image_of(nxt), b[1:-1]))   # a caption in italics, directly above its picture
            i += 1
        elif all(re.match(r'\d+\. ', line) for line in b.split('\n')):
            items = []
            for line in b.split('\n'):
                n, text = re.match(r'(\d+)\. (.*)', line).groups()
                if in_notes:
                    items.append(f'<li id="n{n}" value="{n}">{inl.render(text, notes=False)}'
                                 + (f'\u00a0<a class="up" href="#r{n}" aria-label="Back to the text">↑</a>' if int(n) in inl.refs else '') + '</li>')
                else:
                    items.append(f'<li value="{n}">{inl.render(text)}</li>')
            body.append('<ol>\n' + '\n'.join(items) + '\n</ol>')
            if in_notes:
                listed = {int(re.match(r'(\d+)', line).group(1)) for line in b.split('\n')}
                for n in sorted(set(inl.refs) - listed):
                    print(f'  ! the text points to note {n}, which is not in the list')
                for n in sorted(listed - set(inl.refs)):
                    print(f'  ! note {n} is never pointed to')
        elif all(re.match(r'[-*] ', line) for line in b.split('\n')):
            body.append('<ul>\n' + '\n'.join(f'<li>{inl.render(line[2:])}</li>' for line in b.split('\n')) + '\n</ul>')
        elif all(line.startswith('>') for line in b.split('\n')):
            body.append('<blockquote><p>' + inl.render(' '.join(line[1:].strip() for line in b.split('\n'))) + '</p></blockquote>')
        else:
            body.append(f'<p>{inl.render(b)}</p>')
    if in_notes:
        body.append('</section>')
    # the email address at the end of the text, above the notes if there are any; "contact: none" leaves it out
    if opts.get('contact', '').lower() != 'none':
        at = next((k for k, b in enumerate(body) if b.startswith('<section class="notes">')), len(body))
        body.insert(at, f'<p class="contact"><a href="mailto:{EMAIL}">{EMAIL}</a></p>')

    name = plain(title)
    desc = plain(dek) if dek else ''
    head = [f'<h1>{title}</h1>']
    if dek: head.append(f'<p class="dek">{dek}</p>')
    meta = [f'<p class="date"><time datetime="{stamp}">{shown}</time></p>'] if dated else []
    if draft: meta.append(f'<p class="flag">{flag}</p>')
    if meta: head.append('<div class="meta">' + ''.join(meta) + '</div>')
    author = plain(byline)[3:].strip() if byline else ''

    # the link-preview picture: one exhibit, whole, on the board's dark ground with the page's white mat
    old = (out / 'index.html').read_text(encoding='utf-8') if (out / 'index.html').exists() else ''
    if card is None:
        m = re.search(r'data-card="(\d+)"', old)
        card = int(m.group(1)) if m else 0
    share = ''
    if opts.get('card'):   # a picture already in the page's folder, named in the Markdown's settings
        card = 0
        with Image.open(out / opts['card']) as im:
            W, H = im.size
        share = (f'<meta property="og:image" content="{ORIGIN}/{slug}/{attr(stamped(opts["card"]))}">\n'
                 f'<meta property="og:image:width" content="{W}">\n<meta property="og:image:height" content="{H}">\n'
                 '<meta name="twitter:card" content="summary_large_image">\n')
    elif card:
        if card not in exhibits:
            raise Unsupported(f'--card {card}: there is no Exhibit {card}.')
        cname, calt = exhibits[card]
        W, H = CARD
        pad, mat = 30, 8
        with Image.open(out / cname) as im:
            im = im.convert('RGB')
            scale = min((W - 2 * pad - 2 * mat) / im.width, (H - 2 * pad - 2 * mat) / im.height)
            im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
        ground = Image.new('RGB', CARD, CARD_GROUND)
        ground.paste('white', ((W - im.width) // 2 - mat, (H - im.height) // 2 - mat, (W + im.width) // 2 + mat, (H + im.height) // 2 + mat))
        ground.paste(im, ((W - im.width) // 2, (H - im.height) // 2))
        ground.save(out / 'card.jpg', 'JPEG', quality=86, optimize=True, progressive=True)
        share = (f'<meta property="og:image" content="{ORIGIN}/{slug}/{stamped("card.jpg")}">\n'
                 f'<meta property="og:image:width" content="{W}">\n<meta property="og:image:height" content="{H}">\n'
                 f'<meta property="og:image:alt" content="{attr(smart_quotes(calt))}">\n'
                 '<meta name="twitter:card" content="summary_large_image">\n')
    elif (out / 'card.jpg').exists():
        (out / 'card.jpg').unlink()
    page = PAGE.format(
        title=esc(name), desc=attr(desc), url=f'{ORIGIN}/{slug}/', section=attr(section), back=attr(back), icon=icon, kind=kind,
        robots='<meta name="robots" content="noindex">\n' if draft else '',
        author=f'<meta name="author" content="{attr(author)}">\n' if author else '',
        share=share, card=f' data-card="{card}"' if card else '',
        head='\n      '.join(head), body='\n'.join(body))
    out.mkdir(exist_ok=True)
    (out / 'index.html').write_text(page, encoding='utf-8')

    names = {v[0] for v in pictures.values()} | {n for v in pictures.values() for n, _ in v[3]}
    folders = {(out / n).parent for n in names}   # only where this page keeps pictures: a page may have other things under it
    stale = [p for d in folders for p in d.glob('*.webp') if p.relative_to(out).as_posix() not in names]
    for p in stale:
        print(f'  ! not used by the article any more: {p.relative_to(SITE)}')
    words = len(re.findall(r'\w+', plain(' '.join(body))))
    print(f'{slug}/index.html: "{name}"{" (draft: not indexed by search engines)" if draft else ""}, '
          f'{f"dated {shown}" if dated else "undated"}, in {section}, about {words:,} words, {len(pictures)} pictures, {len(inl.refs)} notes'
          + (f', link preview: exhibit {card}' if card else ''))


PAGE = '''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{title} · Hung Nguyen</title>
<meta name="description" content="{desc}">
{author}{robots}<meta name="theme-color" content="#1f1a15">
<link rel="canonical" href="{url}">
<meta property="og:type" content="{kind}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{url}">
<meta property="og:site_name" content="Hung Nguyen">
{share}<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='1' width='24' height='30' rx='3' fill='%232f2b26'/%3E%3Crect x='4' y='15.5' width='24' height='1.2' fill='%23000'/%3E%3Ctext x='16' y='24.5' font-family='Arial Narrow,Arial,sans-serif' font-weight='700' font-size='23' text-anchor='middle' fill='%23f0b03c'%3EH%3C/text%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist+Mono:ital,wght@0,300;0,400;0,500;1,500&family=Source+Serif+4:ital,opsz,wght@0,8..60,400..700;1,8..60,400..700&display=swap">
<link rel="stylesheet" href="../assets/board.css">
<link rel="stylesheet" href="../assets/reader.css">
<script>document.documentElement.classList.add('js')</script>
<script src="../assets/board.js" defer onerror="document.documentElement.classList.remove('js')"></script>
</head>
<body data-page="article">
<!-- Built by _writing/build.py from _writing/*.md: edit the Markdown and rebuild, not this file. -->

<main id="board" class="board"></main>

<div id="source" class="source">
  <p class="site" data-name="HUNG NGUYEN" data-native="HƯNG NGUYỄN" data-variants="0,2,3,10|0,5,6,10"><a href="../">Hung Nguyen</a></p>

  <article class="essay" data-section="{section}" data-icon="{icon}" data-back="{back}"{card}>
    <header class="essay-head">
      {head}
    </header>
    <div class="prose">
{body}
    </div>
  </article>
</div>

</body>
</html>
'''

if __name__ == '__main__':
    args = sys.argv[1:]
    date = None
    if '--date' in args:
        i = args.index('--date')
        date = args[i + 1] if i + 1 < len(args) else sys.exit(__doc__)
        del args[i:i + 2]
    card = None
    if '--card' in args:
        i = args.index('--card')
        card = int(args[i + 1]) if i + 1 < len(args) and args[i + 1].isdigit() else sys.exit(__doc__)
        del args[i:i + 2]
    if len(args) not in (1, 2):
        sys.exit(__doc__)
    try:
        build(*args, date=date, card=card)
    except Unsupported as e:
        sys.exit(f'Stopped: {e}')
