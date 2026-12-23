// Wheelwright's body defines an explicit specialization of its member
// function template spoke(), `template <> void spoke<int>(int) {}`, as C++17
// allows in a class (CWG 727); past it, Wheelwright declares its own
// hubcap(), which Wheelwright::assemble()'s definition calls, not the
// program's, beside an entry that calls hubcap() and then trundle() again and
// again
void hubcap(void);
void trundle(void);

struct Wheelwright {
    template <class T> void spoke(T) {}
    template <> void spoke<int>(int) {}
    void hubcap(void) {}
    void assemble(void);
};

void Wheelwright::assemble(void)
{
    hubcap();
}

int wheelwrightEntry(void)
{
    hubcap();
    for (;;) {
        trundle();
    }
    return 0;
}
