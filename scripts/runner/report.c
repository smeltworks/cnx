#include "report.h"

#include <stdio.h>

void report(uint32_t result) {
    /* On a line of its own, whatever the test printed. */
    (void)printf("\n@result %lu\n", (unsigned long)result);
    /* A later test may crash, and would take what is not written with it. */
    (void)fflush(stdout);
}
