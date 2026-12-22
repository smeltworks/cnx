// Declares the program's tin() as its generated header does, the parameter
// cnx reads only const, and again without the const, which C++ reads as one
// function's declarations: the namespace abi is not inline, though its
// definition is reopened, so the uint32_t a use at file scope finds is
// <stdint.h>'s, not the array abi names alike. Then calls tin(1), and then
// flux() again and again
#include <stdint.h>

namespace abi {
}

namespace abi {
using uint32_t = unsigned int[4];
}

void tin(const uint32_t coats);
void tin(uint32_t coats);
void flux(void);

int tinningEntry(void)
{
    tin(1);
    for (;;) {
        flux();
    }
    return 0;
}
