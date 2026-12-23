// The entry declares a local by the name drench, a pointer to soften(), which
// a parenthesis initializes with one argument, as many as the program's
// drench() has parameters, and calls it: the program's drench() never runs
// before seep() again and again
static void soften(unsigned int gallons) { (void)gallons; }

void drench(unsigned int gallons);
void seep(void);

int tanneryEntry(void)
{
    decltype(&soften) drench(&soften);
    drench(5);
    for (;;) {
        seep();
    }
    return 0;
}
