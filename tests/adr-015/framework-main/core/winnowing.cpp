// After `else`, a statement starts with an operand, so in
// `else (gust) * thresh();` the `*` multiplies, and thresh() is a call, not
// a declarator of another thresh(); then the entry calls thresh() and
// winnow()
unsigned int thresh(void);
void winnow(void);

static unsigned int gust = 2;
static bool lull;

void winnowingEntry(void)
{
    if (lull) {
    } else (gust) * thresh();
    thresh();
    winnow();
}
