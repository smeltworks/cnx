// Declares the program's hew() as the header cnx generates for it does, the
// array cnx reads only const, by an alias template's instance: `const` before
// an instance that is an array qualifies its elements, so C++ reads the
// program's hew(). Then calls hew() with stones, and then cart() again and
// again.
template <class T> using Slab = T[4];

void hew(const Slab<unsigned int> stones);
void cart(void);

int quarryEntry(void)
{
    static const unsigned int stones[4] = {0};
    hew(stones);
    for (;;) {
        cart();
    }
    return 0;
}
