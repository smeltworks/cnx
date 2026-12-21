// Declares the program's harden() as the header cnx generates for it does,
// the parameter cnx reads only const, and again by a prototype written by
// hand without the const, which C++ reads as one function's declarations;
// then calls harden(1), and then cure() again and again
#include <stdint.h>

void harden(const uint32_t heat);
void harden(uint32_t heat);
void cure(void);

int temperingEntry(void)
{
    harden(1);
    for (;;) {
        cure();
    }
    return 0;
}
