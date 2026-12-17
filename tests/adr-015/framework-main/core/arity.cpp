// A call with an argument the program's charge() has no parameter for calls another charge()
void charge(int volts);
void drain(void);

void chargeEntry(void)
{
    charge(5);
    drain();
}
