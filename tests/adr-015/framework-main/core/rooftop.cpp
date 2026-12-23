// Vane's constructor is explicit on a condition, `explicit(true)`, and calls
// its parameter veer, not the program's veer(), beside an entry that calls
// veer() and then whirl() again and again
typedef void (*Gale)(void);

void veer(void);
void whirl(void);

struct Vane {
    explicit(true) Vane(Gale veer) { veer(); }
};

int rooftopEntry(void)
{
    veer();
    for (;;) {
        whirl();
    }
    return 0;
}
