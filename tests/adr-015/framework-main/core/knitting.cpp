// Knitter's member function template tension() has a requires-clause in
// parentheses, `requires (sizeof(T) > 1)`, and a body; past it, Knitter
// declares knit(), whose definition calls the program's purl(), as Knitter
// declares no member by its name, beside an entry that calls purl() and then
// cable() again and again
void purl(void);
void cable(void);

struct Knitter {
    template <class T> requires (sizeof(T) > 1) void tension(T) {}
    void knit(void);
};

void Knitter::knit(void)
{
    purl();
}

int knittingEntry(void)
{
    purl();
    for (;;) {
        cable();
    }
    return 0;
}
