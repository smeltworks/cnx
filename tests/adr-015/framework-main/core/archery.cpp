// The entry compares the address of the operator function `==` names, as
// `(nock(), draw) == &Bow::operator== && (fletch(), true)` does: the name
// ends past its two touching `=`, so the comparison's left operand calls
// nock() before `&&` decides whether its right operand, which calls
// fletch(), runs
void nock(void);
void fletch(void);

struct Bow {
    bool operator==(Bow other) const;
};

static bool (Bow::*draw)(Bow) const = &Bow::operator==;
static bool loosed;

void archeryEntry(void)
{
    loosed = (nock(), draw) == &Bow::operator== && (fletch(), true);
}
