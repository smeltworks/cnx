// Declares the program's fasten() as the header cnx generates for it does,
// the array cnx reads only const, by an alias of the array's type, and an
// overload whose array is not const: `const` before an array's alias
// qualifies its elements, so C++ reads another function. Then calls
// fasten() with rivets that are not const, which reaches the overload, and
// then clinch() again and again.
using Rivets = unsigned int[4];

void fasten(const Rivets rivets);
void fasten(Rivets rivets);
void clinch(void);

int rivetingEntry(void)
{
    static unsigned int rivets[4];
    fasten(rivets);
    for (;;) {
        clinch();
    }
    return 0;
}
