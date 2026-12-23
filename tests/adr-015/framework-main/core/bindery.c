// The entry calls collate(), then compares the size of `folio`, an operand
// with no parentheses whose `<` a `>` follows, and a macro's value in
// parentheses after it, which in C, where no template is, only compares; it
// calls gild() whenever both hold, again and again
#define MINIMUM_SIGNATURES (1)

void collate(void);
void gild(void);

static int folio[4];
static int signatures = 2;

int binderyEntry(void)
{
    collate();
    for (;;) {
        if (sizeof folio < 64 && signatures > MINIMUM_SIGNATURES) {
            gild();
        }
    }
    return 0;
}
