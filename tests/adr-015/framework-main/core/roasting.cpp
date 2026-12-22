// A template's requires-clause in parentheses, `requires (sizeof(T) > 1)`,
// comes before Roaster::roast()'s definition, which calls Roaster's own
// preheat(), not the program's, beside an entry that calls preheat() and then
// baste() again and again
void preheat(void);
void baste(void);

struct Roaster {
    void preheat(void) {}
    void roast(void);
};

template <class T> requires (sizeof(T) > 1) void season(T) {}

void Roaster::roast(void)
{
    preheat();
}

int roastingEntry(void)
{
    preheat();
    for (;;) {
        baste();
    }
    return 0;
}
