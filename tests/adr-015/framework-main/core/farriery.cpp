// Farrier's body defines an explicit specialization of its member function
// template rasp(), `template <> void rasp<int>(int) {}`, as C++17 allows in a
// class (CWG 727). Farrier declares no member by the name nail, so
// Farrier::shoe()'s call of nail() is the program's, beside an entry that
// calls nail() and then trot() again and again
void nail(void);
void trot(void);

struct Farrier {
    template <class T> void rasp(T) {}
    template <> void rasp<int>(int) {}
    void shoe(void);
};

void Farrier::shoe(void)
{
    nail();
}

int farrieryEntry(void)
{
    nail();
    for (;;) {
        trot();
    }
    return 0;
}
