// The entry names infuse() only in sizeof's operand, `(teapot)((infuse(), 0))`,
// whose call goes on with the operand in parentheses and never runs; then it
// calls brew() again and again
void infuse(void);
void brew(void);

static int (*teapot)(int);
static unsigned long teapotSize;

int steepingEntry(void)
{
    teapotSize = sizeof (teapot)((infuse(), 0));
    for (;;) {
        brew();
    }
    return 0;
}
