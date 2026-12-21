---
name: hngn-article
description: Lay out a long-form article on hngn.org from a Markdown file and its exhibits, in the site's essay style (flip-tile title inside the departures-board frame, Source Serif 4 text, numbered exhibits, linked notes). Use when asked to add, update, preview or publish an essay or article on hngn.org, or to list one in the board's Writing section.
---

# Laying out an article on hngn.org

hngn.org is a static site drawn as a split-flap departures board. An article is an ordinary HTML page at
`/<slug>/`, generated from Markdown by a script in the repo and shown inside the same board frame as the
home page. There is no build step at deploy time: the generated page and its pictures are committed.

Do not hand-write or hand-edit an article page, and do not restyle per article. The look lives in three shared
files, and every article gets it by being built the same way. If the look itself is to change, change those
files and rebuild every article.

## Where things are

| Path | What it is |
|---|---|
| `_writing/<slug>.md` | The article's Markdown, as last received. The source of truth for the text. |
| `_writing/build.py` | Turns it into the page. Python 3.9+ and Pillow. |
| `_writing/README.md` | Short operating notes for the same script. |
| `<slug>/index.html` | The generated page. Never edit; rebuild. |
| `<slug>/exhibits/*.webp` | The pictures, converted by the build. |
| `<slug>/card.jpg` | The link-preview picture, if one was asked for with `--card`. |
| `assets/reader.css` | All article typography. Loaded after `assets/board.css`. |
| `assets/board.js` | The board. In article mode (`<body data-page="article">`) it builds the frame, the title tiles and the chapter-number tiles around the page's own HTML. |
| `index.html`, `404.html` | The home board. The Writing section and the `WRT` departures row are here. |

`_writing/` starts with an underscore so GitHub Pages does not publish it.

## The steps

1. **Get the bundle into a scratch folder**, never into the repo: a folder holding `<slug>.md` and the pictures
   it refers to (normally `exhibits/exhibit-01.png` and so on). The slug is the file name, lower case with
   hyphens, and becomes the address: `hngn.org/<slug>/`.
2. **Read the Markdown through once** against "What the Markdown may hold" below. The build stops with a
   message on anything it cannot set (tables, code blocks, raw HTML, stray `*` or backticks); fix the Markdown,
   not the output.
3. **Build**:

   ```bash
   python3 _writing/build.py <slug> path/to/bundle --date 2026-12-11
   ```

   This copies the Markdown to `_writing/<slug>.md`, converts each picture to WebP in `<slug>/exhibits/`, and
   writes `<slug>/index.html`. Leave the folder out to rebuild from the Markdown already in the repo. Read the
   summary line it prints (words, pictures, notes, draft or not) and any `!` warnings: a note never pointed
   to, a reference with no note, a picture no longer used.
   To give the link a preview picture in messaging apps and on social sites, add `--card N` (an exhibit
   number). The build writes `<slug>/card.jpg`: 1200×630, the whole exhibit scaled to fit on the frame colour
   `#1f1a15` with an 8px white mat and 30px margins, JPEG quality 86. The page gets `og:image` (an absolute
   `https://hngn.org/…` address), its width, height and alt text, and `twitter:card`. Later rebuilds keep the
   choice; `--card 0` removes it. Pick a landscape exhibit that reads at thumbnail size, and look at the card
   before committing it. Apps cache previews for days, so a link already sent may keep its old picture.
4. **Check it in a browser** at desktop (1440 wide) and phone (390 wide) sizes. Serve the repo root
   (`python3 -m http.server`) and open `/<slug>/`. See "What to check".
5. **Show the author before anything goes to `main`.** `main` is the live site. Work on a branch and share a
   preview; merge only when the author says so.
6. **List it on the board** if it is to be listed (see "Listing it in Writing"). A draft is built and deployed
   but not linked.

## What the Markdown may hold

- `# Title` on the first line.
- Then, in any order, each as its own paragraph:
  - `**DRAFT — NOT FOR DISTRIBUTION**`: a bold line beginning DRAFT marks a draft (see "Draft and published").
  - `*A standfirst in italics.*`
  - `By Author Name`: goes into the page's author tag; not shown.
  - A date: `11 Dec 2026`, `December 11, 2026` or `2026-12-11`.
- `## I. Chapter title`: the Roman numeral and period are split off and shown as tiles above the title.
  `## Notes` starts the notes. `###` is a sub-heading.
- Paragraphs, `-` lists, numbered lists, `>` quotes, `**bold**`, `*italic*`, `` `code` ``,
  `[links](https://…)` (external links open in a new tab).
- A picture on a line of its own: `![What it shows](exhibits/exhibit-01.png)`. An italic paragraph directly
  above it is its caption: `*Exhibit 1. The fire notice in my building.*`
- A paragraph holding only `◆` is a break inside a chapter.
- Note references are Unicode superscript digits in the text (`¹`, `³⁴`). The notes are a numbered list under
  `## Notes`.
- A backslash keeps the next character literal (`\~`, `\*`).

Not handled: tables, fenced code blocks, raw HTML, nested lists, footnote syntax (`[^1]`).

### House rules for the text

- Font names as they appear in a font menu or file are set as code: `` `.VnHelvetIns` ``, `` `UTM HelvetIns` ``.
  Typeface names (Helvetica Inserat, Arial) are not. A name inside quotation marks stays as plain text.
  Punctuation after a name stays outside the backticks.
- Straight quotes are curled by the build. Do not curl them by hand.
- Do not change the author's wording. If a change is asked for during layout, make it in `_writing/<slug>.md`,
  rebuild, and tell the author exactly what changed so their own copy can follow: a new bundle replaces the
  repo's Markdown outright.

## Type and colour

Fonts come from Google Fonts in one request; both have full Vietnamese:

- **Source Serif 4** (variable: optical size 8–60, weight 400–700, roman and italic) for everything the reader
  reads.
- **Geist Mono** (300, 400, 500, 500 italic) for tiles and labels.

Colours (CSS variables; the first four are defined in `reader.css`, the rest in `board.css`):

| Variable | Value | Used for |
|---|---|---|
| `--ink` | `#e8dec4` | Text, headings |
| `--ink-dim` | `#b3a78a` | Captions, notes |
| `--rule` | `rgba(235,223,191,.16)` | The line above the notes |
| `--serif` | Source Serif 4, then Iowan Old Style, Georgia | |
| `--glyph` | `#ebdfbf` | Tile letters, the date ("white") |
| `--amber` | `#f0b03c` | Title tiles, chapter numerals, exhibit labels, note numbers, the section label, breaks |
| `--amber-dim` | `#9a7a45` | Link underlines, note markers, quote rule |
| `--rust` | `#e8764a` | The draft notice |
| `--well` | `rgba(0,0,0,.3)` | The reading panel, over the frame `#1f1a15` |

Sizes are in em of the article's base size, which is **19px on desktop and 18px below 640px**. Tile sizes are in
`--tw`, the board's tile pitch, which the board works out from the window (12px on a phone, up to 30px on a
big monitor). Inside the article `--tw` is capped at 18px (`--dtw`, set by `board.js`), so the title and
chapter numerals keep step with the text and not with the frame. A tile is 0.86 wide and 1.42 tall in its own size, with a 0.14 gap.

| Element | Setting |
|---|---|
| Reading panel | The frame and the panel inside it are the home board's, at any window size (up to 30px a tile), as on a photo gallery. The section bar spans the panel at the board's scale. The article itself (title, standfirst, date, headings, text, exhibits) is held to `max-width: 46.125rem` (738px, some 90 characters a line, about 15cm on a 14-inch laptop) and centred. Below that width it fills the panel, from the section icon's left edge to the Back button's right edge. A browser cannot tell a screen's physical size, so the limit is in CSS pixels. |
| Section bar | Pencil icon, `WRITING` in Geist Mono 500 italic at 0.95tw, tracking .14em, amber; a Back pill at the right |
| Title | Flip tiles at **1.5tw**, amber, left-aligned, wrapping at word breaks (26 tiles a line on desktop, 18 on phones); 1.5tw above, 1.2tw below |
| Standfirst | Serif italic 400, 1em/1.5 (the same size as the text), left-aligned, balanced wrap |
| Date | Geist Mono 500, .66em, capitals, tracking .16em, `--glyph`; 1.5em below the standfirst. Format `11 DEC 2026` |
| Draft notice | Same as the date but `--rust`, on its own line 1em below the date |
| Header to first chapter | 3em |
| Text | Serif 400, 1em/1.62, old-style figures, optical sizing on; paragraphs 1.15em apart, no indents, ragged right |
| Bold | 650 |
| Links | Text colour, 1px `--amber-dim` underline offset .18em; amber on hover |
| Code | Geist Mono 400 at .86em, tracking -.01em, padding .12em .32em, radius .25em, background `rgba(235,223,191,.09)`, never broken across lines |
| Chapter heading | Centred. Numeral as tiles at **1tw** in amber (they flip in when scrolled to), .75em gap, then the title in serif 600 at 1.62em/1.18. 3.4em above, 1.1em below; none above the first |
| Sub-heading | Serif 600, 1.2em/1.25; 2.2em above, .6em below |
| Break (`◆`) | An amber diamond about .4em across, centred, 2.3em above and below |
| Quote | Italic, 2px `--amber-dim` rule on the left, 1.1em indent |
| Email line | `HUNG@HNGN.ORG` as a mailto link, set like the date (Geist Mono 500, .66em, capitals, tracking .16em, `--glyph`, amber on hover, no underline); 3em below the last paragraph, above the notes. On every built page; `contact: none` in the settings comment leaves it out. The address is `EMAIL` in `build.py` |
| Foot of page | Back and Top pills, centred, 2tw above |

### Exhibits

- Caption **above** the picture: serif italic 400, .86em/1.45, `--ink-dim`. It opens with the label
  `EXHIBIT 1.` in Geist Mono 500 at .78em, capitals, tracking .14em, amber, period included. The build takes
  the label from a caption that starts `Exhibit N.` (or `Figure N.`) and gives the figure the id `exhibit-N`.
- The picture is a white card (most exhibits are drawn on white): white padding of about 1.2% (4–9px), 3px
  radius, soft shadow. It is always exactly as wide as the text, at every size. Clicking opens the full file.
- 2.2em above the caption, .75em between caption and card, 2.4em below.
- The build converts every picture to WebP at quality 82 and its original pixel size; transparency is flattened
  onto white. Width and height are written into the page so nothing jumps as pictures load, and all load
  lazily.
- Beside each full-size picture the build writes smaller copies, `-800` and `-1200` (pixel art that was
  doubled gets its exact half instead), and lists them in the picture's `srcset`, so a phone opens a copy of
  the size it draws; the link still opens the full file. This matters: a tall exhibit at full size takes about
  50 MB of memory once opened, and the browsers inside apps (Instagram, Messenger) then show a broken picture.
  `board.js` also asks again for a picture that failed, the last time in its smallest copy. Commit the copies
  with the page. `sizes` assumes the text column (738px at most, about 88% of a narrower window): if the
  column's width changes in `reader.css`, change it in `build.py` too.
- **Ask for exhibits at 2,000px wide or more.** The column is up to 740 CSS px on desktop, so anything under
  about 1,500px looks soft on high-density screens. Say so to the author instead of upscaling.
- A picture's address in the page ends in `?v=` and a mark of the file's contents, so a replaced exhibit is
  fetched afresh by browsers that had the old one.
- **Flag very tall exhibits.** At full width a picture taller than about 1:1 fills more than a laptop screen;
  one at 1:2.5 runs to two and a half screens. Tall collages are better re-exported in a wider format.

### Notes

- In the text a reference is an ordinary numeral, not a Unicode superscript: serif 500 at .64em, lining
  figures, raised .56em, amber, no underline, with padding that enlarges the tap target without pushing letters
  apart. (Unicode superscripts come from two different ranges, so two-digit numbers set with them sit at
  different heights. The build converts them.)
- Each reference links to its note (`#n34`) and each note ends with `↑` back to the text. A note cited more
  than once returns the reader to whichever citation they clicked (`#r34`, `#r34-2` and so on); a reader who
  scrolled to the notes without clicking goes to the first. The target of either jump is highlighted and
  stops 30% down the window.
- The notes sit under a 1px `--rule` line 3.4em below the text: serif at .82em/1.5 in `--ink-dim`, numbered in
  Geist Mono `--amber-dim`, .55em apart. The "Notes" heading is left-aligned.
- One note may be cited more than once. Numbering comes from the Markdown; the build never renumbers.

## Draft and published

A bold line beginning `DRAFT` in the Markdown makes the page a draft:

- the notice is shown under the date,
- the page carries `noindex` so search engines skip it,
- and it must not be linked from the home board. On the board it is a row with status `DELAYED` (amber) and
  no link.

To publish: delete the DRAFT line, rebuild with `--date` set to the publication day, then link it on the
board. A draft that is merged to `main` is reachable by anyone who has the address; only the lack of links and
the `noindex` tag keep it quiet. Make sure the author knows that before merging a draft.

## Listing it in Writing

In `index.html`, inside `<section id="writing">`, newest first. A published piece:

```html
<li data-code="JRE" data-place="JUST RIGID ENOUGH" data-status="ON TIME" data-hover="OPEN"><a href="/just-rigid-enough/">Just Rigid Enough</a></li>
```

A draft has no link and `data-status="DELAYED"`:

```html
<li data-code="JRE" data-place="JUST RIGID ENOUGH" data-status="DELAYED">Just Rigid Enough, an essay (coming soon)</li>
```

`data-code` is three capitals. `data-place` is the title in capitals and must fit **17 tiles**; shorten a
longer title for the board. Tiles can show only
`A–Z 0–9 . , - @ : / & ' ! ? + ( ) " # $ % *` and spaces. Accents are dropped automatically (Đ becomes D).
The same limit applies to the article's title tiles: a title with any other character falls back to plain
serif text.

## What to check

At 1440×900 and 390×844, with no console errors:

- The frame is the same size as the home page's at every window size. On a 1504×1560 window the frame is
  about 1,350px wide and the article inside it is still 738px, centred. The name tiles flip and lead home;
  Back goes to `/#writing`.
- The frame's width and left edge (`.board`'s `getBoundingClientRect()`) are identical, to the hundredth of a
  pixel, on the board, a photo collage, one photo, an article and a project page, also with scrollbars that
  take up room. `board.js` pins the measured width on the frame and the page always keeps its scrollbar
  track (`html { overflow-y: scroll }`); do not give a view a width of its own.
- The title flips in, in amber. Title, text and exhibits share one left edge; on a laptop-sized or smaller
  window that edge is the section icon's and the right edge is the Back button's. No sideways scrolling.
- Date reads `DD MON YYYY`. A draft shows its notice; a published piece does not.
- Every chapter numeral is a tile. Every exhibit has its label, is as wide as the text and opens full size.
  At phone size every picture's `currentSrc` is a smaller copy (`-1200`, or `-800` on low-density screens).
- Two-digit note numbers sit level. A note number jumps to its note and `↑` jumps back. Opening
  `/<slug>/#n40` directly lands on that note.
- Vietnamese text shows its marks in text, captions and code.
- Counts from the build's summary line match the Markdown: pictures, notes, chapters.
- With JavaScript off, the page is still a readable article.

## Project pages

A project's landing page uses the same build and look. Its Markdown opens with a settings comment:

```
<!--
section: Projects
card: play/share.png
pictures: bare
-->
# Between Houses

*One line about it.*

Nov 2026

**[Play](play/)**

![The title screen](shots/01-title.png)

![A scene](shots/02-park.png)
![Another](shots/03-battle.png)
```

- `section: Projects` gives it the Projects icon and label and sends Back to `/#projects`. `Writing` is the
  default.
- The date line may be a month (`Nov 2026`) or a day. `date: none` leaves the date out.
- `pictures: bare` shows pictures without the white card: right for screenshots and photographs.
- `contact: none` leaves out the email line at the end.
- A picture alone is full width. Pictures on consecutive lines (no blank line between) sit side by side, and
  picture blocks that follow one another are .7em apart, so one full-width picture and two rows of two read
  as one grid. Captions are optional.
- Pixel-art screenshots: enlarge them by a whole number with nearest-neighbour scaling to 1,500px wide or
  more before building, so they stay crisp on high-density screens. The build keeps PNGs of 256 colours or
  fewer exact (lossless WebP), and they come out at a few kilobytes.
- `card:` names a picture already in the page's folder as the link-preview picture.
- A bold link alone on a line is a button: an amber pill with a play triangle, Geist Mono 500 at .8em,
  capitals, tracking .2em, dark text `#1a1510`.

`/between-houses/` is built this way from `_writing/between-houses.md`. The game is in `between-houses/play/`,
which the build never touches. On the board, a project row links to the landing page with
`data-hover="OPEN"`.

## Deploying

The site is served from `main` by GitHub Pages with the `CNAME` in the repo, so merging to `main` publishes.
Commit the Markdown, the generated page and the WebP files together. Never commit the bundle's original PNGs
or JPEGs; only the WebP files belong in the repo. Paths inside the page are relative (`../assets/…`), so the
site also works from any other static host without changes.
