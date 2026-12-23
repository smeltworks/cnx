// The entry calls pulp(), then deckle() with deckle() calls nested
// thirteen deep among its arguments, each with two arguments, and then
// couch() again and again
int deckle(int, int);
void pulp(void);
void couch(void);

int vatEntry(void)
{
    pulp();
    deckle(deckle(0, 0), deckle(deckle(0, 0), deckle(deckle(0, 0), deckle(deckle(0, 0), deckle(deckle(0, 0), deckle(deckle(0, 0), deckle(deckle(0, 0), deckle(deckle(0, 0), deckle(deckle(0, 0), deckle(deckle(0, 0), deckle(deckle(0, 0), deckle(deckle(0, 0), deckle(deckle(0, 0), deckle(0, 0))))))))))))));
    for (;;) {
        couch();
    }
    return 0;
}
