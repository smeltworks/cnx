// Dyebath's static assertion calls Recipe's own steep(), and its member
// function simmer() calls the program's steep(); the entry calls simmer()
// before mordant(), and then steep() again and again
void mordant(void);
void steep(void);

struct Recipe {
    static constexpr bool steep(int dips) { return dips > 0; }
};

struct Dyebath {
    static_assert(Recipe::steep(1), "dips");
    void simmer(void) { steep(); }
};

int dyeingEntry(void)
{
    Dyebath dyebath;
    dyebath.simmer();
    mordant();
    for (;;) {
        steep();
    }
    return 0;
}
