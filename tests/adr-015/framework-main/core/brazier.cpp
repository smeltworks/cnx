// A member function of class Brazier, which has a member spark() of its own,
// declares the program's spark() in its body, an attribute between its name
// and its parameter list, and then calls it, beside an entry that calls
// spark() and then cinder()
void spark(void);
void cinder(void);

class Brazier {
public:
    void spark(int coals) { (void)coals; }
    void stoke(void)
    {
        void spark [[deprecated]] (void);
        spark();
    }
};

int brazierEntry(void)
{
    spark();
    for (;;) {
        cinder();
    }
    return 0;
}
