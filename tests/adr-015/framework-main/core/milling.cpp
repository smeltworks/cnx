// The entry names grist() only in sizeof's operand,
// `hopper<1 <= 2>((grist(), 0))`, a template's call whose arguments compare
// for less or equal, which goes on past the template's name and never runs;
// then it calls sack() again and again
void grist(void);
void sack(void);

template <bool Full> int hopper(int count);

static unsigned long hopperSize;

int millingEntry(void)
{
    hopperSize = sizeof hopper<1 <= 2>((grist(), 0));
    for (;;) {
        sack();
    }
    return 0;
}
