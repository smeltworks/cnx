// The entry calls graft(), then compares the size of `crates`, an operand
// with no parentheses whose `<` no `>` follows, and calls bud() whenever it
// is less, again and again
void graft(void);
void bud(void);

static int crates[4];

int graftingEntry(void)
{
    graft();
    for (;;) {
        if (sizeof crates < 64) {
            bud();
        }
    }
    return 0;
}
