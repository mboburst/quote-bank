# LaTeX inside the page

`tex.worker.js` runs a real pdfTeX on the reader's own device. Nothing you write is sent anywhere.

- `pdftex.js`, `pdftex.wasm`: pdfTeX 1.40.25 from TeX Live 2023, with Xpdf code, libpng 1.6.43 and zlib 1.3. `bibtex.js`, `bibtex.wasm`: BibTeX from the same source. Compiled to WebAssembly with Emscripten 3.1.6, nothing in the program changed.
- `bbl.js`: does the work of biber for biblatex. `engine.js`: runs a program once and says which file is missing.
- `p/` and `index.json`: styles, fonts and other files of TeX Live 2023 in small packs. The first pack holds what a usual draft needs, the others are loaded when a draft asks for them. File names are made from the content, so a new version gets a new name.

## Licences and source

pdfTeX is free software under the GNU General Public License, version 2 or later. There is no warranty. Its complete source is the Ubuntu package `texlive-bin 2023.20230311.66589-9build3` (https://launchpad.net/ubuntu/+source/texlive-bin), with `libpng1.6 1.6.43` and `zlib 1.3`. The scripts that turn this source into the files here are in `build/`. BibTeX, zlib and libpng have their own free licences, which stand in the same source packages.

The files in `p/` come unchanged from TeX Live (https://tug.org/texlive/), which holds only free software. Each package keeps its own licence, mostly the LaTeX Project Public License; the terms are written in the files and on https://ctan.org.

## Building again

`build/build.sh` compiles the parts (it needs an ordinary build of the source in `nat/` first), `link.sh` makes the programs, `tree.py` lists the files of an installed TeX Live, `nd.js` runs the program in Node and makes the format, `core.js` finds what a usual draft reads, and `mkpacks.js <folder>` writes the packs. `bad.js` tries common mistakes and `pop.js` tries popular packages.
