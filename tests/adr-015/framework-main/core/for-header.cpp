// seed() runs in a for statement's condition, which a for statement's
// header can leave unrun: grow() after it cannot count on it
extern bool ready;
bool seed(void);
void grow(void);

void forEntry(void)
{
    if (ready) for (; seed();) {
        }
    grow();
}
