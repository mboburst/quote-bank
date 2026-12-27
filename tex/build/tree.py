# Lists the TeX files for the website: tree.json {path in /t: path on this disk}
import os,json,re,sys
D='/usr/share/texlive/texmf-dist';R=[(D,''),('/usr/share/texmf','')]
KEEP=('tex/latex/','tex/generic/','tex/plain/','fonts/tfm/','fonts/vf/','fonts/type1/','fonts/enc/','fonts/map/','bibtex/bst/','bibtex/bib/','makeindex/')
BIG=set('utfsym uantwerpendocs worldflags nwejm hwemoji twemojis ghsystem rutitlepage powerdot-tuliplab uowthesis lwarp fithesis pgf-periodictable mwe tex4ht cbfonts tikzlings tikzducks coffeestains simpleicons tikzpingus bithesis hu-berlin-bundle novel fontawesome5 sduthesis thuthesis cbfonts-fd dtk njuthesis unizgklasa se2thesis skak chessboard hvextern latex-dev xepersian beebe biblatex-ms realhats figchild njuvisual tudscr xymtex stellenbosch stellenbosch-2 xduthesis beamertheme-npbt ifmslide montex kerkis borceux pgf-spectra nwafuthesis hitszthesis buctthesis bjfuthesis ustcthesis seuthesisx shtthesis hustthesis pkuthss scutthesis bangorexam cascadilla'.split())
TX=re.compile(r'\.(sty|cls|def|cfg|clo|tex|fd|ldf|bbx|cbx|lbx|dbx|sto|lua|code|dat|ini|enc|map|pfb|pfm|tfm|vf|bst|bib|mkii|ist|pro|pat|dic|lbs|trsl|opt|ltx|tcx|cnf|mld|rtx|fmt|str|clr|eps|pdf|png|xmpdata|txt|mul|1st|gls|data|cut|ptx|dfu|sfd|tsf|pt1|loa|ibycus|enc|hyp|cbs|bcf|xdy|csf|kvoptions|spec|bug|ldg|dict|ntheorem|std|thm|cpt|rcs|mdf|lco|mbs|mlo|tdf|idf|lang|jpg|jpeg|cmap|dcl|sth|afr|eng|lng|hak|csv)$|^[^.]+$',re.I)
out={};sizes={}
for root,_ in R:
    for k in KEEP:
        for dp,dn,fn in os.walk(f'{root}/{k}',followlinks=True):
            rel=os.path.relpath(dp,root);seg=rel.split('/')
            if BIG&set(seg): dn[:]=[];continue
            for f in fn:
                if TX.search(f) and not f.endswith(('.lua','.pfm','.pro','.dvi','.log','ls-R')): 
                    if '/cm-super' in rel:
                        if k=='fonts/type1/' and not re.match(r'sf(rm|bx|ti|tt|cc|ss|sx|sl|si|bi)(05|06|07|08|09|10|12|14|17|20|24|29|35)\d\d\.pfb$',f): continue
                    out.setdefault(f'{rel}/{f}',f'{dp}/{f}')
import glob
for q in glob.glob(os.path.expanduser('~')+'/.texlive2023/texmf-var/fonts/tfm/lh/**/la*.tfm',recursive=True): out['fonts/tfm/cyr/'+os.path.basename(q)]=q
have={os.path.basename(p) for p in out}
nm=open('w/pdftex.map','w')
for l in open('/var/lib/texmf/fonts/map/pdftex/updmap/pdftex.map'):
    if l[0]!='%' and all(re.sub(r'^[\[<]+','',x) in have for x in re.findall(r'<\[?\S+',l)): nm.write(l)
nm.close()
json.dump(out,open('tree.json','w'))
for p,q in out.items():
    s=p.split('/');k='/'.join(s[:4] if s[0]=='fonts' else s[:3]);sizes[k]=sizes.get(k,0)+os.path.getsize(q)
print(len(out),sum(sizes.values())//2**20,'MB');print(sorted(((v//2**10,k) for k,v in sizes.items()),reverse=True)[:45])
