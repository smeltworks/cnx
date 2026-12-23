// Floodgate's member functions call its own flood() after `&&`, past a value
// a namespace's name qualifies, `Sluice::open`, in a return and in a
// condition, not the program's flood(), beside an entry that calls flood()
// and then dock() again and again
namespace Sluice {
extern bool open;
}

void flood(void);
void dock(void);

class Floodgate {
public:
    bool flood(void) { return Sluice::open; }
    bool ready(void) { return Sluice::open && flood(); }
    void cycle(void)
    {
        if (Sluice::open && flood()) {
            cycles = 0;
        }
    }

private:
    int cycles = 0;
};

int canalEntry(void)
{
    flood();
    for (;;) {
        dock();
    }
    return 0;
}
