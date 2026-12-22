// A template's requires-clause in parentheses, `requires (sizeof(T) > 1)`,
// comes before Lathe::shape()'s definition, which calls the program's rough(),
// as Lathe declares no member by its name, beside an entry that calls rough()
// and then sand() again and again
void rough(void);
void sand(void);

struct Lathe {
    void shape(void);
};

template <class T> requires (sizeof(T) > 1) void sharpen(T) {}

void Lathe::shape(void)
{
    rough();
}

int carvingEntry(void)
{
    rough();
    for (;;) {
        sand();
    }
    return 0;
}
