// The entry takes the size of `(bowls)[0]`, an operand in parentheses that a
// subscript goes on with, then calls sift() and then leaven() again and again
void sift(void);
void leaven(void);

static int bowls[4];
static unsigned long bowlSize;

int siftingEntry(void)
{
    bowlSize = sizeof (bowls)[0];
    sift();
    for (;;) {
        leaven();
    }
    return 0;
}
