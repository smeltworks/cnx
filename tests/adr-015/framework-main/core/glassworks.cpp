// The entry measures an explicit call of an operator function template, as
// `sizeof blowpipe.operator()<1>(0)`, whose name goes on past its template's
// arguments to its own; then it calls dip(), and then inflate() again and
// again
void dip(void);
void inflate(void);

struct Blowpipe {
    template <int N> int operator()(int) const;
};

static Blowpipe blowpipe;
static unsigned long blowpipeSize;

int glassworksEntry(void)
{
    blowpipeSize = sizeof blowpipe.operator()<1>(0);
    dip();
    for (;;) {
        inflate();
    }
    return 0;
}
