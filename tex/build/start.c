#include <string.h>
#include <emscripten.h>
extern int tex_main(int, char **);
/* one argument per line */
EMSCRIPTEN_KEEPALIVE int tex_run(char *s) { static char *a[64]; int n = 0; for (char *p = strtok(strdup(s), "\n"); p && n < 63; p = strtok(0, "\n")) a[n++] = p; a[n] = 0; return tex_main(n, a); }
