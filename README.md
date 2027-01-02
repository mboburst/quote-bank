# Quote bank

A quiet literature-review tool that runs in the browser: read PDFs with a pen, save passages under coded categories, search papers, and write with citations.

No build step and no server. Open the site, or serve this folder with any static file server.

## What it does

- **Reader.** PDFs in tabs, a highlighter that draws a straight line anywhere on the page, in any direction (five colours, three widths; the words under the line are kept with it, so it is listed with the other highlights and can become a passage; selected text can also be highlighted as text), handwriting, an eraser with three sizes, undo and redo. Tap with two fingers to undo, with three to redo, and tap twice to change between pen and highlighter. Tap handwriting to add it to your notes. A longer highlight over a saved passage offers to update it.
- **While you read.** Find a word in the paper, copy a table or figure as a picture with its source, listen to the text (tap a word to listen from there), underline, go to a page, and maximize the paper so that nothing else is on the screen.
- **Notes.** Pages to write on, beside your papers: squares, small squares, lines, dots, Cornell or blank. Pen, highlighter, eraser and typed text work as on a paper. Notes and papers go into folders, shown as tiles to press. They open and close in tabs. A note can be saved as a PDF. The Quick note button is also in Writing.
- **Lock the size** of the page, so that two fingers only scroll. Highlights can have round or square ends.
- **Timer.** Reading time, break, and again. It rings when it is hidden too. Choose the sound in Settings.
- **Voice recorder** (website only) for a paper or a note. Recordings stay on the device: they are not in the backup or the sync, so save the important ones as a file. When you listen again, what you wrote during the recording is faint and gets its colour back at the moment you wrote it. Tap something you wrote to hear that moment.
- **Voices.** The website has 24 voices in nine accents that run on the device, after one download of about 90 MB. Without them the voice of your device reads.
- **Handwriting to text.** In a draft, press Handwrite and write anywhere on the page with a pen. The words go in at the cursor; a tap moves it, and a finger scrolls. On the website a small model (PP-OCRv6 small, PaddlePaddle, Apache 2.0, about 25 MB with its runtime, loaded once from Hugging Face and jsDelivr) together with a word list reads it on your device. Inside Claude, Claude reads it.
- **Hold to select.** With the pen on, hold it still on a word to select it, and move on to select more.
- **Icons.** Drawn for this tool (icons.js). Point at one, or hold a finger or the pen on it, to see its name.
- **Pronunciation.** American English in IPA from the CMU Pronouncing Dictionary, and a Listen button that uses the voice of your device.
- **Speak a comment.** Press Speak beside "Your comment" and talk in English. Chrome turns speech into text with Google's service, so the sound leaves your device while you speak. If the device has no such service, the website can write it down by itself, on the device, after one download of 67 MB.
- **Passages.** Three-level categories coded like customs tariff headings: twelve chapters for the thesis and sixteen for general reading (trade theory, micro, macro, econometrics and more; `fields.js`, then `node tools/fields.js`), suggestions made on your own device that learn from what you filed before, filters, sorting, gaps, export to Excel with a sheet for each topic you choose.
- **Search.** Papers from OpenAlex with citation counts, citing papers and references.
- **Suggestions.** Papers connected with the one you read that are not in your library, ranked by shared sources. The page reads the reference lists of your own PDFs, so this also works without any service. Add them to your library and to Zotero.
- **Reading aids.** Tap a citation to see which paper it is. A contents list jumps to tables, figures and sections. A to-read list takes a DOI, a link or a title.
- **Search.** Papers from OpenAlex, with filters for year, Q level, Ministry points, type, field, language, country, citations and free full text. A warning when a paper may already be in the library.
- **Sign in with Google.** Optional, on the website (`google.js`). A new device needs only the sign-in: the connection keys wait in a hidden app folder of your own Drive, and sync brings the rest. The page also makes the daily copy in the folder “Quote bank”. It can see only files that it made. It needs a free client id from Google Cloud in `GID`; while that is empty, the sign-in is hidden.
- **Google Drive backup.** Optional, on the website: a small script in your own Google account receives the backup, the PDFs and copies of them with your notes (`drive.js`). The page sends them once a day when it is open. The address and its key stay in the browser. Or a daily job outside the page copies the synced data (`tools/drive_copy.py`) and leaves `drive.json` in the data repository.
- **OneDrive backup.** Optional, on the website in Chrome or Edge on a computer: the page saves dated copies and PDFs into a folder that you choose (`onedrive.js`).
- **Send as PDF.** From the reader, papers and notes go to any app on the tablet or laptop through the device's own list of apps (`send.js`). Editable: highlights, handwriting and comments are real PDF comments. Not editable: they are part of the page, and the file is locked against changes. Such a lock stops normal PDF programs, not a special tool.
- **PDFs with notes.** The backups hold each PDF twice: as it was, and with highlights, comments and handwriting on the pages (`stamp.js`).
- **My shelf.** Under Papers and notes, files with 60 pages or more stand on a shelf as books: author at the top, year at the bottom, as thick as their pages, with the part that was read above each one. A page counts after 15 seconds on it, and a press on the percentage sets it by hand. “Add a book” puts a book without a PDF there. The shelf opens in the order of reading and can be sorted by last reading, topic, year, author or size, both ways. The topic comes from the passages of a book or its title, or is chosen in its menu. The menu of a paper has “Send to shelf”, and the menu of a book “Take off the shelf”.
- **Colours and sizes.** Hold a colour of the pen or the highlighter to put another one in its place. The size is a slider in millimetres on the paper. The highlighter keeps its size for each paper and can fit the lines by itself.
- **Words.** A single word is said in American English: a recording from dictionaryapi.dev when there is one, otherwise a voice of the device. British can be chosen in the settings.
- **Words inside a meaning.** Every word of a meaning or an example can be pressed: its own meaning opens in the same box, with a way back and “Add to word bank”. “Google Translate” opens the word there, English to Uzbek.
- **A word everywhere.** A word that was looked up in a paper is marked on every page of it, also its plural and when it is cut at the end of a line. A press shows the meaning. “Remove” takes the marks out of that paper.
- **Stats.** How long you read and write: a calendar with one square for each day, the week, the days in a row, your best hours, and the details of a day. The time runs only while you do something and stops two minutes after the last touch or key, so it is an estimate. Laptop and tablet add up. Days from before this tab show the reading minutes that were saved then, with hours estimated from highlights and handwriting.
- **Writing.** Paper or thesis with chapters and word limits; APA 7, Harvard, Chicago, MLA, IEEE or Vancouver. Drafts with `@` for sources and saved passages, tables (merge and split cells, rows, columns, captions, sorting, paste from Excel), pictures, footnotes, find and replace, undo, a word goal, full screen, and a LaTeX formula library for trade indices, gravity and CGE models. Charts from Excel cells, from a table, or straight from an Excel, Word or PowerPoint file: they are redrawn from their numbers, so they stay sharp in the PDF and become real pgfplots code in LaTeX. Speak or write by hand, and it becomes text. While you write by hand, two fingers delete a letter, three bring it back, and two quick taps make a space. Spelling, grammar and punctuation can correct themselves while you write by hand, and a button corrects typed text. The changed words have a soft colour; tap one to see what stood there, other words that fit the ink, and the marks that can follow. Names, numbers, quotations and citations stay as they are, and a "not" is never added or removed. This runs on your device, on the website only.
- **LaTeX.** The website has its own LaTeX: the code of the draft on the left, the finished PDF on the right, and a list of problems in plain English with line numbers. A double tap in the PDF finds the place in the code. The first time it loads about 12 MB; after that it works on the device, also without internet. The code can still be downloaded for Overleaf. In the version inside Claude, only the code and the Overleaf file are available. Details: `tex/README.md`.
- **Beside the draft.** A reference list that builds itself, a structure checklist for each section, and journals that may suit the paper, with Q level, H-index and Ministry points.
- **Words.** A glossary of trade terms and a dictionary of 74,000 English words, 30,000 of them with Uzbek. Both are part of the page.
- **EBSCO.** Opens your university's EBSCO in a new tab with your words filled in. You sign in there; the page never sees your password.
- **Split screen, command bar (Ctrl K), one-letter shortcuts (press ?), cream page colour, login code.**

## Your data

Everything is saved in your own browser. Nothing you save is part of this repository.

- **Settings** has the voice, speed and tone for reading aloud, and saves and restores a backup file.
- **Zotero:** paste your own key once. References update each time you open the page, and new papers can be added to Zotero if the key allows writing.
- **OpenAlex:** paste a free key for search and suggestions. The journal finder sends the title words, a few key words and the DOIs you cite. When you open a paper, its DOI or title is sent to OpenAlex to find related papers.
- **Claude:** optional, with your own API key. The page's own methods always answer first. Claude runs only when you press a button that names it, or to read your handwriting. It can be switched off under Settings.
- **Sync:** optional, through a *private* GitHub repository of your own. The page refuses a public one.

Keys stay in the browser where you typed them. They are not in backups or sync. The login code locks the screen; it does not encrypt the data.

## Services used

OpenAlex, Zotero, Claude API, LanguageTool, dictionaryapi.dev and MyMemory (only for words that the built-in dictionary lacks), and the libraries PDF.js, KaTeX, ExcelJS, pdf-lib (MIT), fontkit (MIT), CodeMirror (MIT) and ONNX Runtime (MIT) from public CDNs, and for handwriting the model PP-OCRv6 small by PaddlePaddle (Apache 2.0, about 25 MB with its runtime, kept on the device) from Hugging Face. The punctuation model comes with the page (`punct/`, 58 MB): the English part of punctuation-restoration-small by Horizon Labs (Apache 2.0). So do the two for spelling and grammar (`fix/`, 65 MB): DistilBERT by Hugging Face (Apache 2.0) and a small T5 for grammar by Alexander Visheratin (MIT). They load when you first use them, and your text stays on the device. Each is contacted only when you use the feature that needs it. Fonts load from Google Fonts. The PDF export uses the fonts in `fonts/`: STIX Two (SIL Open Font License) and the KaTeX fonts (MIT and SIL Open Font License, see the files there).

The voices: Piper, `en_GB-vctk-medium` (MIT), trained on the VCTK corpus of the University of Edinburgh (CC BY 4.0). Speech to text: Moonshine base by Useful Sensors (MIT). The sounds of words come from phonemizer.js (Apache 2.0) with eSpeak NG (GPL 3.0). All are loaded from public CDNs and are not part of this repository.

The Q levels and H-index of journals (SCImago Journal Rank) and the points of the Polish Ministry come from the official files that you load yourself. Both lists have an Update button under Settings and in the Journals tab: download the newest official file and choose it there. When `lists.json` is in the data repository (`tools/lists.js` puts it there), the page loads both lists by itself.

The dictionary comes from Princeton WordNet and UzWordnet (CC BY-SA 4.0). See `dict/README.md`.
