// The entry compares the address of the operator function `&&` names, as
// `&Foil::operator&& == (parry(), guard)` does: the name ends at its own
// `&&`, so `==` compares, and its right operand, which calls parry(),
// always runs; then the entry calls riposte()
void parry(void);
void riposte(void);

struct Foil {
    bool operator&&(Foil other) const;
};

static bool (Foil::*guard)(Foil) const = &Foil::operator&&;
static bool touche;

void fencingEntry(void)
{
    touche = &Foil::operator&& == (parry(), guard);
    riposte();
}
