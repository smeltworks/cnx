// A member function of class Anvil, whose base is an alias of a class with
// no member anneal(), calls the program's anneal(), though a class in a
// namespace has the alias's name and such a member, beside an entry that
// calls anneal() and then buckle()
void anneal(void);
void buckle(void);

namespace smithy {
struct Base {
    void anneal(int passes) { (void)passes; }
};
} // namespace smithy

struct Bare {
};
using Base = Bare;

class Anvil : public Base {
public:
    void pound(void) { anneal(); }
};

int anvilEntry(void)
{
    anneal();
    for (;;) {
        buckle();
    }
    return 0;
}
