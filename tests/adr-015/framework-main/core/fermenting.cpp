// The entry names ferment() only in sizeof's operand,
// `cask<casks < racks>((ferment(), 0))`, a template's call whose arguments
// compare, which goes on past the template's name and never runs; then it
// calls bottle() again and again
void ferment(void);
void bottle(void);

static const int casks = 2;
static const int racks = 3;

template <bool Full> int cask(int count);

static unsigned long caskSize;

int fermentingEntry(void)
{
    caskSize = sizeof cask<casks < racks>((ferment(), 0));
    for (;;) {
        bottle();
    }
    return 0;
}
