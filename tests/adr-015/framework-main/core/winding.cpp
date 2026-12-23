// Declares the program's spring() by its callback's typedef, as its
// generated header does, and again with that typedef const, which C++
// reads as one function's declarations: the const is the pointer's own,
// which a function's type leaves out. Then calls spring(), and then
// unwind() again and again
#include <stdint.h>

typedef void (*click_fp)(const uint32_t);

void spring(click_fp ratchet);
void spring(const click_fp ratchet);
void unwind(void);

static void pawl(const uint32_t turns)
{
    (void)turns;
}

int windingEntry(void)
{
    spring(&pawl);
    for (;;) {
        unwind();
    }
    return 0;
}
