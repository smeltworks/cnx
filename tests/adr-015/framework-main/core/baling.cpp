// The entry calls twine(), then compares the size of `bins`, an operand
// with no parentheses, in `sizeof bins < maxSize && count < limit &&
// count > 0`, whose last `>` only a number follows, and calls bale()
// whenever it holds, again and again
void twine(void);
void bale(void);

static int bins[4];
static unsigned long maxSize = 64;
static int count = 1;
static int limit = 8;

int balingEntry(void)
{
    twine();
    for (;;) {
        if (sizeof bins < maxSize && count < limit && count > 0) {
            bale();
        }
    }
    return 0;
}
