// A local object named press shadows the program's press() in this body
struct Shadow {
    void operator()() {}
};
void hold(void);

void shadowEntry(void)
{
    Shadow press;
    press();
    hold();
}
