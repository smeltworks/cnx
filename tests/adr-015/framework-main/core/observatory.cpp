// The entry calls collimate() and then transit() again and again;
// starlight(), in the same file, multiplies a lens by the function
// collimate dereferences, with the lens's own operators, in a condition
// that reads as a declaration of a pointer to a pointer
void collimate(void);
void transit(void);

struct Lens {
    Lens &operator*(void (&)(void)) { return *this; }
    Lens &operator=(int) { return *this; }
    explicit operator bool() const { return true; }
};

static Lens lens;

void starlight(void)
{
    if (lens * *collimate = 1) {
        return;
    }
}

int observatoryEntry(void)
{
    collimate();
    for (;;) {
        transit();
    }
    return 0;
}
