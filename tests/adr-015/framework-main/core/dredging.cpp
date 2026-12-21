// Declares the program's dredge() by depths_t, the later of two names one
// typedef gives, an array, and again with depths_t const, which qualifies
// its elements: C++ reads the two as overloads, either of which a call may
// reach. Then calls dredge(), and then moor() again and again
typedef unsigned int width_t, depths_t[4];

void dredge(depths_t depths);
void dredge(const depths_t depths);
void moor(void);

int dredgingEntry(void)
{
    static unsigned int depths[4];
    dredge(depths);
    for (;;) {
        moor();
    }
    return 0;
}
