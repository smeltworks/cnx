// The file declares an object named burnish, its name in parentheses, which a
// value initializes; the entry calls it and then buff() again and again
void buff(void);

struct Leaf {
    explicit Leaf(int) {}
    void operator()() {}
};

int sheets = 3;
Leaf (burnish)(sheets);

int gildingEntry(void)
{
    burnish();
    for (;;) {
        buff();
    }
    return 0;
}
