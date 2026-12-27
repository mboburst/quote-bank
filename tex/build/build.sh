#!/bin/bash
# Builds pdfTeX 1.40.25 (TeX Live 2023 source, as in Ubuntu) for the browser. Needs a finished ordinary build in nat/
set -e
T=$(cd "$(dirname "$0")"; pwd); S=$(ls -d $T/src/texlive*/ | head -1); S=${S%/}; N=$T/w/n; O=$T/w/o; mkdir -p $O $N
(cd $T/nat; find texk/web2c texk/kpathsea libs/xpdf \( -name '*.h' -o -name '*.c' \) | tar chf - -T - | tar xf - -C $N)
sed -i 's/#define SIZEOF_LONG 8/#define SIZEOF_LONG 4/; s/#define SIZEOF_VOID_P 8/#define SIZEOF_VOID_P 4/' $(grep -rl "SIZEOF_LONG 8\|SIZEOF_VOID_P 8" $N) 2>/dev/null || true
W=$S/texk/web2c; X=$S/libs/xpdf/xpdf-src
[ -f $T/src/p/pnglibconf.h ] || cp $T/src/p/scripts/pnglibconf.h.prebuilt $T/src/p/pnglibconf.h
OPT="-O2 -w -fno-strict-aliasing"
IW="-DHAVE_CONFIG_H -I$N/texk/web2c -I$W -I$N/texk/web2c/w2c -I$N/texk -I$S/texk -I$T/src/p -I$T/src/z -DPDF_PARSER_ONLY -I$S/libs/xpdf -I$N/libs/xpdf -I$X -I$X/goo -I$X/fofi -I$X/xpdf -I$W/libmd5 -I$W/pdftexdir -I$W/synctexdir"
IX="-DHAVE_CONFIG_H -I$N/libs/xpdf -I$S/libs/xpdf -I$X -I$X/goo -I$X/fofi -I$X/splash -I$X/xpdf -DPDF_PARSER_ONLY"
IK="-DHAVE_CONFIG_H -I$N/texk/kpathsea -I$S/texk/kpathsea -I$N/texk -I$S/texk -DMAKE_KPSE_DLL"
j=(); c(){ echo "[ -f $O/$2 ] || $1 -c $3 -o $O/$2"; }
{ for f in $T/src/z/{gzlib,gzread,gzwrite,gzclose,adler32,compress,crc32,deflate,infback,inffast,inflate,inftrees,trees,uncompr,zutil}.c; do c "emcc $OPT -DHAVE_UNISTD_H -I$T/src/z" z-$(basename $f .c).o $f; done
for f in $T/src/p/{png,pngerror,pngget,pngmem,pngpread,pngread,pngrio,pngrtran,pngrutil,pngset,pngtrans,pngwio,pngwrite,pngwtran,pngwutil}.c; do c "emcc $OPT -I$T/src/z -I$T/src/p" p-$(basename $f .c).o $f; done
for o in $(ls $T/nat/texk/kpathsea/libkpathsea_la-*.o); do b=$(basename $o .o); b=${b#libkpathsea_la-}; c "emcc $OPT $IK" k-$b.o $S/texk/kpathsea/$b.c; done
for o in $(cd $T/nat/libs/xpdf/xpdf-src; ls goo/*.o fofi/*.o xpdf/*.o); do f=$X/${o%.o}.cc; g=em++; [ -f $f ] || { f=$X/${o%.o}.c; g=emcc; }; c "$g $OPT $IX" x-$(basename $o) $f; done
for o in $(ls $T/nat/texk/web2c/lib/*.o); do b=$(basename $o .o); c "emcc $OPT $IW" l-$b.o $W/lib/$b.c; done
for o in $(ls $T/nat/texk/web2c/pdftexdir/libpdftex_a-*.o); do b=$(basename $o .o); b=${b#libpdftex_a-}; g=emcc; f=$W/pdftexdir/$b.c; [ -f $f ] || { g=em++; f=$W/pdftexdir/$b.cc; }; c "$g $OPT $IW" t-$b.o $f; done
c "emcc $OPT $IW" l-md5.o $W/libmd5/md5.c
c "emcc $OPT $IW -Dmain=tex_main -D__SyncTeX__" m-extra.o $W/pdftexdir/pdftexextra.c
Y="-D__SyncTeX__ -DSYNCTEX_ENGINE_H='\"synctex-pdftex.h\"'"
c "emcc $OPT $IW $Y" m-synctex.o $W/synctexdir/synctex.c
c "emcc $OPT" m-start.o $T/start.c
for b in pdftexini pdftex0 pdftex-pool; do c "emcc $OPT $IW $Y" m-$b.o $N/texk/web2c/$b.c; done; } > $T/w/jobs
xargs -P 4 -d '\n' -I{} bash -c '{} || echo FAIL "{}" | tail -c 90' < $T/w/jobs 2>&1
# BibTeX, for journal templates that use .bst files
[ -f $T/w/b-bibtex.o ] || emcc $OPT $IW -c $N/texk/web2c/bibtex.c -o $T/w/b-bibtex.o
[ -f $T/w/b-main.o ] || emcc $OPT $IW -Dmain=tex_main -c $W/lib/main.c -o $T/w/b-main.o
