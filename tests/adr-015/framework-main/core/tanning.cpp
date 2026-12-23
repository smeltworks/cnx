// Vat declares the program's scrape() its friend, its name in parentheses, and
// its member function agitate() calls scrape(); the entry calls agitate()
// before lime(), and then scrape() again and again
void lime(void);
void scrape(void);

class Vat {
    friend void (scrape)(void);

public:
    void agitate(void) { scrape(); }
};

int tanningEntry(void)
{
    Vat vat;
    vat.agitate();
    lime();
    for (;;) {
        scrape();
    }
    return 0;
}
