// A member function of class template Spindle, whose base is a type its
// parameter qualifies, calls the program's twist(), though a class at file
// scope has that type's name and a member twist(), beside an entry that
// calls twist() and then unravel()
void twist(void);
void unravel(void);

struct Inner {
    void twist(int turns) { (void)turns; }
};

template <class Wheel>
class Spindle : public Wheel::Inner {
public:
    void coil(void) { twist(); }
};

int spindleEntry(void)
{
    twist();
    for (;;) {
        unravel();
    }
    return 0;
}
