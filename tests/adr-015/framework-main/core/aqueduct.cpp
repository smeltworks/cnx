// Culvert's member function calls surge() after `&&`, past a value a
// namespace's name qualifies, `Spillway::swollen`. Culvert declares no member
// by the name surge, so its call is the program's, beside an entry that calls
// surge() and then ebb() again and again
namespace Spillway {
extern bool swollen;
}

bool surge(void);
void ebb(void);

class Culvert {
public:
    bool clear(void) { return Spillway::swollen && surge(); }
};

int aqueductEntry(void)
{
    surge();
    for (;;) {
        ebb();
    }
    return 0;
}
