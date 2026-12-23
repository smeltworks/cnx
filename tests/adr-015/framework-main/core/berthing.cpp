// A member function of class Boat calls berth(), the member of Boat's base
// Hull, though a typedef names Hull in parentheses, as (Keel) is, beside an
// entry that calls berth() and then sail() again and again
void berth(void);
void sail(void);

struct Hull {
    void berth(void) {}
};
typedef Hull (Keel);

class Boat : public Hull {
public:
    void launch(void) { berth(); }
};

int berthingEntry(void)
{
    berth();
    for (;;) {
        sail();
    }
    return 0;
}
