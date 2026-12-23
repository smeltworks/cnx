// An explicit specialization's declarator, `cue<int>`, is one cnx does not
// read; past its body comes Troupe::act()'s definition, which calls Troupe's
// own bow(), not the program's, beside an entry that calls bow() and then
// recite() again and again
void bow(void);
void recite(void);

struct Troupe {
    void bow(void) {}
    void act(void);
};

template <class T> void cue(T) {}
template <> void cue<int>(int) {}

void Troupe::act(void)
{
    bow();
}

int bowingEntry(void)
{
    bow();
    for (;;) {
        recite();
    }
    return 0;
}
