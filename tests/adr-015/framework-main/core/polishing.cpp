// The entry names rub() only in sizeof's operand, as
// `sizeof rag.operator<=((rub(), 0))`, an explicit call of an operator
// function, whose arguments never run; then it calls gleam() again and again
void rub(void);
void gleam(void);

struct Rag {
    int operator<=(int sheen) const;
};

static Rag rag;
static unsigned long ragSize;

int polishingEntry(void)
{
    ragSize = sizeof rag.operator<=((rub(), 0));
    for (;;) {
        gleam();
    }
    return 0;
}
