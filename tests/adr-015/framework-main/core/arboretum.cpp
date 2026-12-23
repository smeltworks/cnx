// Arboretum::survey()'s definition comes right after plant()'s, whose body
// ends with a statement. Arboretum declares no member by the name irrigate,
// so Arboretum::survey()'s call of irrigate() is the program's, beside an
// entry that calls irrigate() and then shade() again and again
void irrigate(void);
void shade(void);

struct Arboretum {
    void survey(void);
};

static int saplings;

static void plant(void)
{
    saplings = 0;
}

void Arboretum::survey(void)
{
    irrigate();
}

int arboretumEntry(void)
{
    plant();
    irrigate();
    for (;;) {
        shade();
    }
    return 0;
}
