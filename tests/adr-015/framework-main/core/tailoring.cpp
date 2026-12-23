// Tailor's member function template fit() has a requires-clause in
// parentheses, `requires (sizeof(T) > 1)`, and a body; past it, Tailor
// declares its own stitch(), which Tailor::sew()'s definition calls, not the
// program's, beside an entry that calls stitch() and then hem() again and
// again
void stitch(void);
void hem(void);

struct Tailor {
    template <class T> requires (sizeof(T) > 1) void fit(T) {}
    void stitch(void) {}
    void sew(void);
};

void Tailor::sew(void)
{
    stitch();
}

int tailoringEntry(void)
{
    stitch();
    for (;;) {
        hem();
    }
    return 0;
}
