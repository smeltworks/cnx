// A comparison at file scope, which no `>` closes, comes before Crew::row()'s
// definition, which calls Crew's own heave(), not the program's, beside an
// entry that calls heave() and then oar() again and again
void heave(void);
void oar(void);

constexpr int benches = 4;
constexpr bool crowded = benches < 2;

struct Crew {
    void heave(void) {}
    void row(void);
};

void Crew::row(void)
{
    heave();
}

int rowingEntry(void)
{
    heave();
    for (;;) {
        oar();
    }
    return 0;
}
