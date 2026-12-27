#!/bin/bash
T=$(cd "$(dirname "$0")"; pwd); cd $T/w
emcc -O2 $(ls o/*.o | grep -v l-main) -o pdftex.js -s MODULARIZE=1 -s EXPORT_NAME=PDFTEX -s ENVIRONMENT=worker,node -s INVOKE_RUN=0 -s EXIT_RUNTIME=0 -s ALLOW_MEMORY_GROWTH=1 -s INITIAL_MEMORY=134217728 -s MAXIMUM_MEMORY=1073741824 -s FORCE_FILESYSTEM=1 -s EXPORTED_RUNTIME_METHODS=FS,ccall,ENV -s ERROR_ON_UNDEFINED_SYMBOLS=1 2>&1 | grep -v "^cache:" | cut -c1-300 | head -${1:-30}
ls -la pdftex.*; gzip -9 -c pdftex.wasm | wc -c
emcc -O2 b-bibtex.o b-main.o o/m-start.o $(ls o/k-*.o o/l-*.o | grep -v "l-main\|l-md5") -o bibtex.js -s MODULARIZE=1 -s EXPORT_NAME=BIBTEX -s ENVIRONMENT=worker,node -s INVOKE_RUN=0 -s ALLOW_MEMORY_GROWTH=1 -s INITIAL_MEMORY=33554432 -s FORCE_FILESYSTEM=1 -s EXPORTED_RUNTIME_METHODS=FS,ccall,ENV 2>&1 | grep -v "^cache:" | cut -c1-200 | head
ls -la bibtex.*
