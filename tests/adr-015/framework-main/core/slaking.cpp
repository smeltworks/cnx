// Declares the program's slake() as its generated header does, the
// parameter cnx reads only const, and again without the const, which C++
// reads as one function's declarations: the uint32_t a use at file scope
// finds is <stdint.h>'s, not the array the namespace foundry names alike.
// Then calls slake(1), and then cool() again and again
#include <stdint.h>

namespace foundry {
using uint32_t = unsigned int[4];
}

void slake(const uint32_t heat);
void slake(uint32_t heat);
void cool(void);

int slakingEntry(void)
{
    slake(1);
    for (;;) {
        cool();
    }
    return 0;
}
