// A member's default argument calls the program's stoke(), beside an entry
// that calls stoke() and then smolder()
unsigned int stoke(void);
void smolder(void);

class Hearth {
public:
    void light(int heat = stoke());
};

int hearthEntry(void)
{
    stoke();
    for (;;) {
        smolder();
    }
    return 0;
}
