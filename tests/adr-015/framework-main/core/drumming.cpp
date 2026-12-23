// An explicit specialization's declarator, `rehearse<int>`, is one cnx does
// not read; past its body, Band::play()'s definition groups its declarator in
// parentheses, as `void (Band::play(void))`: its call of tap() is Band's own
// tap(), not the program's, and then it calls the program's drum()
void tap(void);
void drum(void);

struct Band {
    void tap(void) {}
    void play(void);
};

template <class T> void rehearse(T) {}
template <> void rehearse<int>(int) {}

void (Band::play(void))
{
    tap();
    drum();
}
