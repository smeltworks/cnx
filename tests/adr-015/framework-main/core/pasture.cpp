// The entry declares a local by the name fence, past a GNU attribute after
// its type, which a parenthesis initializes, and calls it: the program's
// fence() never runs before roam() again and again
struct Gate {
    Gate(int width) { (void)width; }
    void operator()() const {}
};

void fence(void);
void roam(void);

int pastureEntry(void)
{
    Gate __attribute__((unused)) fence(1);
    fence();
    for (;;) {
        roam();
    }
    return 0;
}
