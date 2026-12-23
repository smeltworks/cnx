// Juggler::juggle()'s definition qualifies its name by a typedef's, as `void
// (Act::juggle(void))`, where Act names Juggler: its call of toss() is
// Juggler's own toss(), not the program's, and then it calls the program's
// twirl()
void toss(void);
void twirl(void);

struct Juggler {
    void toss(void) {}
    void juggle(void);
};

typedef Juggler Act;

void (Act::juggle(void))
{
    toss();
    twirl();
}
