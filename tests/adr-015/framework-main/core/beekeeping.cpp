// Hive declares its member function template fumigate() after a requires-
// clause in parentheses, and defines its member function template tend()
// outside the class after a requires-clause whose parentheses call a member of
// Gauge. Hive::tend()'s call of fumigate() is Hive's own, not the program's,
// beside an entry that calls fumigate() and then harvest() again and again
void fumigate(void);
void harvest(void);

struct Gauge {
    static constexpr bool fits(int) { return true; }
};

struct Hive {
    template <class T> requires (sizeof(T) > 1) void fumigate(T);
    template <class T> requires (Gauge::fits(1)) void tend(T);
};

template <class T> requires (Gauge::fits(1)) void Hive::tend(T)
{
    fumigate(1);
}

int beekeepingEntry(void)
{
    fumigate();
    for (;;) {
        harvest();
    }
    return 0;
}
