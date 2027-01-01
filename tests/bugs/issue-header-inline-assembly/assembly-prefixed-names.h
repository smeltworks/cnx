/* Helper for assembly-prefixed-names.test.cnx: names that start with the
   letters `asm`, each in front of a brace. */
#pragma once
#include <stdint.h>

static inline uint32_t asmVersion(void) {
    return 3U;
}

struct AssemblyLine {
    uint32_t asmAddress;
};

static inline uint32_t asmLineCount(void) {
    return 5U;
}
