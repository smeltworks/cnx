// Choir's member hum() returns `Rows<(1 < 2)>`, and its member harmonize()
// returns `Rows<(2 > 1)>`: in each, a template's arguments hold a comparison
// in parentheses, and close at the `>` after it. Choir::harmonize()'s
// definition calls Choir's own hum(), not the program's, beside an entry that
// calls hum() and then sing() again and again
void hum(void);
void sing(void);

template <bool Wide> struct Rows {};

struct Choir {
    Rows<(1 < 2)> hum(void) { return {}; }
    Rows<(2 > 1)> harmonize(void);
};

Rows<(2 > 1)> Choir::harmonize(void)
{
    hum();
    return {};
}

int hummingEntry(void)
{
    hum();
    for (;;) {
        sing();
    }
    return 0;
}
