// An explicit specialization's declarator, `gesture<int>`, is one cnx does not
// read; past its body comes Mime::perform()'s definition, which calls the
// program's pose(), as Mime declares no member by its name, beside an entry
// that calls pose() and then freeze() again and again
void pose(void);
void freeze(void);

struct Mime {
    void perform(void);
};

template <class T> void gesture(T) {}
template <> void gesture<int>(int) {}

void Mime::perform(void)
{
    pose();
}

int mimingEntry(void)
{
    pose();
    for (;;) {
        freeze();
    }
    return 0;
}
