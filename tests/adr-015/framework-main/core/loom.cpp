// A member function of class template Loom, whose base is its parameter,
// calls the program's weave(), though a class at file scope has the
// parameter's name and a member weave(), beside an entry that calls weave()
// and then fray()
void weave(void);
void fray(void);

struct Frame {
    void weave(int rows) { (void)rows; }
};

template <class Frame>
class Loom : public Frame {
public:
    void shuttle(void) { weave(); }
};

int loomEntry(void)
{
    weave();
    for (;;) {
        fray();
    }
    return 0;
}
