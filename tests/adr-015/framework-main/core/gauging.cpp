// Declares the program's gauge() by depth_t, the later of two names one
// typedef gives an unsigned int, and again with depth_t const, which C++
// reads as one function's declarations. Then calls gauge(1), and then
// fathom() again and again
typedef unsigned int width_t, depth_t;

void gauge(depth_t depth);
void gauge(const depth_t depth);
void fathom(void);

int gaugingEntry(void)
{
    gauge(1);
    for (;;) {
        fathom();
    }
    return 0;
}
