// Belfry's constructor is explicit on a condition that calls a member of Rope
// by the name clang. Belfry declares no member by that name, so
// Belfry::chorus()'s call of clang() is the program's, beside an entry that
// calls clang() and then knell() again and again
void clang(void);
void knell(void);

struct Rope {
    static constexpr bool clang(int) { return true; }
};

struct Belfry {
    explicit(Rope::clang(1)) Belfry(int) {}
    void chorus(void) { clang(); }
};

int ringingEntry(void)
{
    clang();
    for (;;) {
        knell();
    }
    return 0;
}
