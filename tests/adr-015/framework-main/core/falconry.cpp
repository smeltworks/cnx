// Mews's constructor is explicit on a condition that calls a member of Lure by
// the name hood, and Mews declares its own hood(), which Mews::fly() calls,
// not the program's, beside an entry that calls hood() and then stoop() again
// and again
void hood(void);
void stoop(void);

struct Lure {
    static constexpr bool hood(int) { return true; }
};

struct Mews {
    explicit(Lure::hood(1)) Mews(int) {}
    void hood(void);
    void fly(void) { hood(); }
};

int falconryEntry(void)
{
    hood();
    for (;;) {
        stoop();
    }
    return 0;
}
