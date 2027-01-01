/* Helper for assembly-statement.test.cnx and assembly-statement-narrowing.test.cnx:
   a function whose body holds inline assembly, and what the header declares
   behind it. GNU C spells the keyword `asm`. Under -std=c99 only `__asm__` is a
   keyword, so the compiler takes that arm; cnx reads both. */
#pragma once
#include <stdint.h>

static inline void boardPause(void) {
#ifdef __STRICT_ANSI__
    __asm__("nop");
#else
    asm("nop");
#endif
}

struct BoardReading {
    uint32_t value;
};

static inline uint32_t boardTicks(void) {
    return 42U;
}
