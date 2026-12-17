// A namespace's sweep() may be the one an unqualified call means
namespace Tools {
void sweep(void);
}
using namespace Tools;
void mop(void);

void sweepEntry(void)
{
    sweep();
    mop();
}
