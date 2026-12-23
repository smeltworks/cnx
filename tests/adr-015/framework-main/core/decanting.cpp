// The entry takes the size of `(carafe<int>(0))`, a template's call in
// parentheses, then calls decant() and then swirl() again and again
void decant(void);
void swirl(void);

template <class T> T carafe(int drams);

static unsigned long carafeSize;

int decantingEntry(void)
{
    carafeSize = sizeof (carafe<int>(0));
    decant();
    for (;;) {
        swirl();
    }
    return 0;
}
