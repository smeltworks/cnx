// The entry names tare() only in sizeof's operand, `funnel<int>((tare(), 0))`,
// a template's call that goes on past the template's name and never runs;
// then it calls weigh() again and again
void tare(void);
void weigh(void);

template <class T> T funnel(int grams);

static unsigned long funnelSize;

int weighingEntry(void)
{
    funnelSize = sizeof funnel<int>((tare(), 0));
    for (;;) {
        weigh();
    }
    return 0;
}
