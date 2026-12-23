// The entry calls wedge() in the initializer of a declarator after another
// one, which the declaration runs; then it calls slip() whenever the clay
// outweighs it, again and again
unsigned int wedge(void);
void slip(void);

int wedgingEntry(void)
{
    unsigned int clay = 2, weight = wedge();
    for (;;) {
        if (clay > weight) {
            slip();
        }
    }
    return 0;
}
