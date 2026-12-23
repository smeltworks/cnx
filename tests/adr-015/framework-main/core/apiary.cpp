// Skep::rob()'s definition puts its name in parentheses after a GNU
// attribute, as `void (__attribute__((cold)) Skep::rob)(void)`, which GCC
// reads as `void Skep::rob(void)` with the attribute: its call of soothe() is
// Skep's own soothe(), not the program's, beside an entry that calls soothe()
// and then extract() again and again
void soothe(void);
void extract(void);

struct Skep {
    void soothe(void) {}
    void rob(void);
};

void (__attribute__((cold)) Skep::rob)(void)
{
    soothe();
}

int apiaryEntry(void)
{
    soothe();
    for (;;) {
        extract();
    }
    return 0;
}
