// The file overloads `||` for Flame, and the entry calls bank() only as
// the right operand of a `||` whose operands are bool: the built-in
// operator, which runs it only where `hot` is false, and `hot` is true;
// then the entry calls flare() again and again
void bank(void);
void flare(void);

struct Flame {
    bool lit;
};

Flame operator||(Flame a, Flame b);

static bool hot = true;
static bool fed;

int stokingEntry(void)
{
    fed = hot || (bank(), false);
    for (;;) {
        flare();
    }
    return 0;
}
