// Cantor's member lead() returns `Tiers<(2 > 1)>`, whose template arguments
// hold a comparison in parentheses and close at the `>` after it.
// Cantor::lead()'s definition calls the program's chant(), as Cantor declares
// no member by its name, beside an entry that calls chant() and then intone()
// again and again
void chant(void);
void intone(void);

template <bool High> struct Tiers {};

struct Cantor {
    Tiers<(2 > 1)> lead(void);
};

Tiers<(2 > 1)> Cantor::lead(void)
{
    chant();
    return {};
}

int chantingEntry(void)
{
    chant();
    for (;;) {
        intone();
    }
    return 0;
}
