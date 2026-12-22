// Cask declares the comma operator and then its member function hoop() in one
// declaration, beside an entry that calls hoop() and then stave() again and
// again
void hoop(void);
void stave(void);

struct Cask {
    Cask operator,(Cask rim), hoop();
};

int cooperageEntry(void)
{
    hoop();
    for (;;) {
        stave();
    }
    return 0;
}
