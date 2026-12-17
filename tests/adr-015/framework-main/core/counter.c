// A structure whose member has one of the program's names, and a call of it
struct counter {
    int tally;
};

void count(void);
void tally(void);

void counterEntry(void)
{
    count();
    tally();
}
