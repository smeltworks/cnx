// A comparison at file scope, which no `>` closes, comes before
// Skiff::scull()'s definition, which calls the program's feather(), as Skiff
// declares no member by its name, beside an entry that calls feather() and
// then pull() again and again
void feather(void);
void pull(void);

constexpr int oars = 2;
constexpr bool paired = oars < 2;

struct Skiff {
    void scull(void);
};

void Skiff::scull(void)
{
    feather();
}

int scullingEntry(void)
{
    feather();
    for (;;) {
        pull();
    }
    return 0;
}
