// The entry names pile() only in sizeof's operand, `crate<1 << 2>((pile(), 0))`,
// a template's call whose arguments shift, which goes on past the template's
// name and never runs; then it calls carry() again and again
void pile(void);
void carry(void);

template <int Layers> int crate(int count);

static unsigned long stackSize;

int stackingEntry(void)
{
    stackSize = sizeof crate<1 << 2>((pile(), 0));
    for (;;) {
        carry();
    }
    return 0;
}
