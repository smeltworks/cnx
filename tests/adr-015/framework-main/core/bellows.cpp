// A member function of class Bellows, which has a member fan() of its own,
// declares the program's fan() in its body, its name in parentheses, and
// calls it, beside an entry that calls fan() and then roar()
void fan(void);
void roar(void);

class Bellows {
public:
    void fan(int strokes) { (void)strokes; }
    void puff(void)
    {
        void(fan)(void);
        fan();
    }
};

int bellowsEntry(void)
{
    fan();
    for (;;) {
        roar();
    }
    return 0;
}
