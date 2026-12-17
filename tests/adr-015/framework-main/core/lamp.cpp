// A file-scope object named shine, whose operator() this file's shine() calls
struct Lamp {
    explicit Lamp(int) {}
    void operator()() {}
};
Lamp shine(5);
void glow(void);

void shineEntry(void)
{
    shine();
    glow();
}
