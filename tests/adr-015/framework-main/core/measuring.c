// The entry names scoop() only in sizeof's operand, `(jars)[(scoop(), 0)]`,
// whose subscript goes on with the operand in parentheses and never runs;
// then it calls brim() again and again
void scoop(void);
void brim(void);

static int jars[4];
static unsigned long jarSize;

int measuringEntry(void)
{
    jarSize = sizeof (jars)[(scoop(), 0)];
    for (;;) {
        brim();
    }
    return 0;
}
