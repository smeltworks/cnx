// Ranks::form()'s definition groups its declarator in parentheses, as `void
// (Ranks::form(void))`, and calls Ranks's own stand(), not the program's,
// beside an entry that calls stand() and then dress() again and again
void stand(void);
void dress(void);

struct Ranks {
    void stand(void) {}
    void form(void);
};

void (Ranks::form(void))
{
    stand();
}

int musteringEntry(void)
{
    stand();
    for (;;) {
        dress();
    }
    return 0;
}
