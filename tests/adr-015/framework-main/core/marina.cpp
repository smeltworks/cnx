// The entry declares a local by the name cruise, of a class its declaration
// defines, which a parenthesis initializes, and calls it: the program's
// cruise() never runs before navigate() again and again
void cruise(void);
void navigate(void);

int marinaEntry(void)
{
    struct Tender {
        Tender(int knots) { (void)knots; }
        void operator()() const {}
    } cruise(1);
    cruise();
    for (;;) {
        navigate();
    }
    return 0;
}
