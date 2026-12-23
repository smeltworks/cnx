// Declares the program's lay() as the header cnx generates for it does, the
// array cnx reads only const, by an alias template's instance, and an
// overload whose array is not const: `const` before an instance that is an
// array qualifies its elements, so C++ reads another function. Then calls
// lay() with bricks that are not const, which reaches the overload, and then
// mortar() again and again.
template <class T> using Course = T[4];

void lay(const Course<unsigned int> bricks);
void lay(Course<unsigned int> bricks);
void mortar(void);

int masonryEntry(void)
{
    static unsigned int bricks[4];
    lay(bricks);
    for (;;) {
        mortar();
    }
    return 0;
}
