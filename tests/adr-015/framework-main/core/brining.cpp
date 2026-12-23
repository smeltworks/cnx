// Declares the program's brine() by heat_t, the array the namespace
// foundry names, which the using-directive brings to file scope, and
// again with heat_t const, which qualifies its elements: C++ reads the two
// as overloads, either of which a call may reach. The class the namespace
// shop names alike is no type a use at file scope finds. Then calls
// brine(), and then lathe() again and again
namespace foundry {
using heat_t = unsigned int[4];
}

namespace shop {
struct heat_t {
    unsigned int degrees;
};
}

using namespace foundry;

void brine(heat_t heats);
void brine(const heat_t heats);
void lathe(void);

int briningEntry(void)
{
    static unsigned int heats[4];
    brine(heats);
    for (;;) {
        lathe();
    }
    return 0;
}
