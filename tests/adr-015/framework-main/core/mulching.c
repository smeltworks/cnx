// The entry calls mulch(), then compares the size of `seedlings`, an
// operand with no parentheses whose `<` no `>` follows, and calls sow()
// whenever it is less, again and again
void mulch(void);
void sow(void);

static int seedlings[4];

int mulchingEntry(void)
{
    mulch();
    for (;;) {
        if (sizeof seedlings < 64) {
            sow();
        }
    }
    return 0;
}
