# Writing

Articles are written in Markdown and built into ordinary HTML pages, so the site still deploys as plain files.
This folder's name starts with an underscore so that GitHub Pages leaves it out of the published site.

- `<slug>.md`: an article's text, as last received.
- `build.py`: turns it into `/<slug>/index.html`, which `assets/board.js` shows inside the board's frame
  (styles in `assets/reader.css`).

## Updating an article

With a new draft bundle (a folder holding `<slug>.md` and the pictures it refers to):

    python3 _writing/build.py just-rigid-enough path/to/unzipped-bundle

This copies the Markdown here, converts every picture to WebP beside the page (with smaller copies for
phones, which the page chooses between by itself), and rewrites the page.
To rebuild from the Markdown already here, leave the folder out. It needs Python 3 and Pillow.

A new bundle replaces the Markdown here outright, so edits made only in this copy are lost unless the source
has them too.

The page's date comes from a date line in the Markdown if there is one, else from `--date 2026-12-11`, else
from the page as last built (so a rebuild keeps it), else today.

## Pages that are not articles

A page for a project is built the same way and looks the same. Its Markdown starts with a comment that says
where it belongs:

    <!--
    section: Projects
    card: play/share.png
    pictures: bare
    -->
    # Between Houses

- `section`: `Writing` (the default) or `Projects`. It sets the icon and label above the title and where Back
  leads.
- `date: none`: no date under the standfirst. (A date line may also be just a month: `Nov 2026`.)
- `card`: a picture already in the page's folder to show with a link, in place of `--card N`.
- `pictures: bare`: pictures are shown as they are, without the white card (for screenshots and photographs).
- `contact: none`: no email address at the end. Every page otherwise ends with hung@hngn.org (set like the date),
  above the notes if it has any.

Pictures on consecutive lines, with no blank line between them, sit side by side; rows of pictures that
follow one another are a small gap apart, like a grid.

A link in bold on a line of its own, `**[Play](play/)**`, is drawn as a button.

`/between-houses/` is such a page; the game itself is in `between-houses/play/` and is not touched by the build.

## The picture shown with a link

    python3 _writing/build.py just-rigid-enough --card 2

makes Exhibit 2 the picture that messaging apps and social sites show beside a link to the page. It is written
to `<slug>/card.jpg` (1200 x 630, the whole exhibit on the board's dark ground) and named in the page's
`og:image` tag. A rebuild keeps the choice; `--card 0` drops it. Apps keep their own copy of a preview for
days, so a changed card may not show at once in a chat where the link was already sent.

## Publishing a draft

1. Take the `**DRAFT ...**` line out of the Markdown and rebuild, with `--date` set to the day it goes out.
   While the line is there, the page shows it under the date and tells search engines to stay away.
2. In `index.html`, in the Writing section, wrap the title in `<a href="/just-rigid-enough/">` and set
   `data-status="ON TIME" data-hover="OPEN"`.

## What the Markdown may hold

- `# Title` first. Then, in any order: a notice in bold (`**DRAFT ...**`), a standfirst in italics, a
  `By ...` line and a date on its own line (`11 Dec 2026`, `December 11, 2026` or `2026-12-11`). The page
  shows the title, the standfirst, the date and a draft's notice; the byline goes into the page's author
  tag only.
- `## I. Chapter` headings (the number becomes tiles), `###` sub-headings, paragraphs, lists, `>` quotes,
  and `**bold**`, `*italic*`, `` `code` `` and `[links](https://...)`.
- A picture on its own line: `![description](exhibits/exhibit-01.jpg)`. An italic paragraph directly above
  it is its caption (`*Exhibit 1. ...*`). Pictures are shown at the width of the text, which is at
  most about 740px: the frame grows with the window like the home board's, but the article inside it is held
  to a laptop's width and centred, so lines stay readable on a big monitor. Each picture's address carries a mark of its contents (`?v=…`), so a
  replaced picture is fetched afresh. A PNG of 256 colours or fewer (pixel art, flat diagrams) is kept exact;
  other pictures are compressed at quality 82.
- A paragraph holding only `◆` is a break inside a chapter.
- `**[Label](address)**` alone on a line is a button.
- Note numbers are Unicode superscripts in the text (¹ ² ³); they link to the numbered list under `## Notes`.
- A backslash keeps the next character as it is (`\~`, `\*`).

Tables, code blocks and raw HTML are not handled: the build stops and says so.
