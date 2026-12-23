// A class's member function calls the program's blaze(), which the class
// declares no member by, beside an entry that calls blaze() and then smoke()
void blaze(void);
void smoke(void);

class Furnace {
public:
    void light(void) { blaze(); }
};

int furnaceEntry(void)
{
    blaze();
    for (;;) {
        smoke();
    }
    return 0;
}
