// The entry takes the size of `(mill)(0)`, a call that goes on with an
// operand in parentheses, then calls grind() and then tamp() again and again
void grind(void);
void tamp(void);

static int (*mill)(int);
static unsigned long millSize;

int grindingEntry(void)
{
    millSize = sizeof (mill)(0);
    grind();
    for (;;) {
        tamp();
    }
    return 0;
}
