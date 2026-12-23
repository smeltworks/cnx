// Conservatory::nurture()'s definition comes right after propagate()'s, whose
// body ends with a statement, and calls Conservatory's own mist(), not the
// program's, beside an entry that calls mist() and then transplant() again
// and again
void mist(void);
void transplant(void);

struct Conservatory {
    void mist(void) {}
    void nurture(void);
};

static int cuttings;

static void propagate(void)
{
    cuttings = 0;
}

void Conservatory::nurture(void)
{
    mist();
}

int conservatoryEntry(void)
{
    propagate();
    mist();
    for (;;) {
        transplant();
    }
    return 0;
}
