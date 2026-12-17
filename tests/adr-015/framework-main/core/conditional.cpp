// A call made only when a condition holds may not be made
extern bool armed;
void arm(void);
void fire(void);

void fireEntry(void)
{
    if (armed) {
        arm();
    }
    fire();
}
