// A member function of class template Kiln, whose base is a class its
// template's arguments give, calls the program's glaze(), though the class
// in the template that names that base has a member glaze(), beside an
// entry that calls glaze() and then crackle()
void glaze(void);
void crackle(void);

template <class T>
struct Rack {
    struct Shelf {
        void glaze(int coats) { (void)coats; }
    };
};

template <class T>
class Kiln : public Rack<T>::Shelf {
public:
    void stack(void) { glaze(); }
};

int kilnEntry(void)
{
    glaze();
    for (;;) {
        crackle();
    }
    return 0;
}
