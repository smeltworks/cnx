// A goto past a call: the way to land() skips hop()
void hop(void);
void land(void);

void hopEntry(void)
{
    goto later;
    hop();
later:
    land();
}
