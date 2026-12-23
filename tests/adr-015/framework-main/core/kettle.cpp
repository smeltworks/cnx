// A data member of class Kettle is initialized by a call whose template's
// arguments name the program's boil(), beside an entry that calls boil()
// and then steam()
void boil(void);
void steam(void);

struct Whistle {
    void (*sound)(void);
};

template <int Pitch, void (*Sound)(void), int Volume>
Whistle tune(void)
{
    return Whistle{Sound};
}

class Kettle {
public:
    Whistle whistle = tune<1, boil, 2>();
};

int kettleEntry(void)
{
    boil();
    for (;;) {
        steam();
    }
    return 0;
}
