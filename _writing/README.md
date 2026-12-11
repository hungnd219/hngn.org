# Writing

Articles are written in Markdown and built into ordinary HTML pages, so the site still deploys as plain files.
This folder's name starts with an underscore so that GitHub Pages leaves it out of the published site.

- `<slug>.md`: an article's text, as last received.
- `build.py`: turns it into `/<slug>/index.html`, which `assets/board.js` shows inside the board's frame
  (styles in `assets/reader.css`).

## Updating an article

With a new draft bundle (a folder holding `<slug>.md` and the pictures it refers to):

    python3 _writing/build.py just-rigid-enough path/to/unzipped-bundle

This copies the Markdown here, converts every picture to WebP beside the page, and rewrites the page.
To rebuild from the Markdown already here, leave the folder out. It needs Python 3 and Pillow.

## Publishing a draft

1. Take the `**DRAFT ...**` line out of the Markdown and rebuild. The page then also stops telling search
   engines to stay away.
2. In `index.html`, in the Writing section, wrap the title in `<a href="/just-rigid-enough/">` and set
   `data-status="ON TIME" data-hover="OPEN"`.

## What the Markdown may hold

- `# Title` first. Then, in any order: a notice in bold (`**DRAFT ...**`), a standfirst in italics, and a
  `By ...` line.
- `## I. Chapter` headings (the number becomes tiles), `###` sub-headings, paragraphs, lists, `>` quotes,
  and `**bold**`, `*italic*`, `` `code` `` and `[links](https://...)`.
- A picture on its own line: `![description](exhibits/exhibit-01.jpg)`. An italic paragraph directly above
  it is its caption (`*Exhibit 1. ...*`).
- A paragraph holding only `◆` is a break inside a chapter.
- Note numbers are Unicode superscripts in the text (¹ ² ³); they link to the numbered list under `## Notes`.

Tables, code blocks and raw HTML are not handled: the build stops and says so.
