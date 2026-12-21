// A member function of class Lantern, which has a member ignite() of its
// own, calls the program's ignite() after a using-declaration names it in
// its body, beside an entry that calls ignite() and then flicker()
void ignite(void);
void flicker(void);

class Lantern {
public:
    void ignite(int wicks) { (void)wicks; }
    void beam(void)
    {
        using ::ignite;
        ignite();
    }
};

int lanternEntry(void)
{
    ignite();
    for (;;) {
        flicker();
    }
    return 0;
}
