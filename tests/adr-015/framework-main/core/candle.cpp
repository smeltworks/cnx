// A member function of class Candle, which has a member wax() of its own,
// declares the program's wax() in its body and calls it, beside an entry
// that calls wax() and then gutter()
void wax(void);
void gutter(void);

class Candle {
public:
    void wax(int layers) { (void)layers; }
    void melt(void)
    {
        void wax(void);
        wax();
    }
};

int candleEntry(void)
{
    wax();
    for (;;) {
        gutter();
    }
    return 0;
}
