// Lookout::scan()'s definition puts its name in parentheses, as
// `void (Lookout::scan)(void)`, which C++ reads as `void Lookout::scan(void)`:
// its call of hail() is Lookout's own hail(), not the program's, beside an
// entry that calls hail() and then beckon() again and again
void hail(void);
void beckon(void);

struct Lookout {
    void hail(void) {}
    void scan(void);
};

void (Lookout::scan)(void)
{
    hail();
}

int lookoutEntry(void)
{
    hail();
    for (;;) {
        beckon();
    }
    return 0;
}
