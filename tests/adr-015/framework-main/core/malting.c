// The entry calls malt(), then compares the size of `floors`, an operand
// with no parentheses whose `<` a `>` follows, which in C, where no
// template is, only compares; it calls rake() whenever both hold, again and
// again
void malt(void);
void rake(void);

static int floors[4];
static int turns = 2;

int maltingEntry(void)
{
    malt();
    for (;;) {
        if (sizeof floors < 64 && turns > 1) {
            rake();
        }
    }
    return 0;
}
