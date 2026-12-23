// The entry compares the size of `hedges`, an operand with no parentheses
// whose `<` no `>` follows, and calls tie() when it is less; then it calls
// train() and then tie() again and again
void train(void);
void tie(void);

static int hedges[4];

int hedgingEntry(void)
{
    if (sizeof hedges < 64) {
        tie();
    }
    train();
    for (;;) {
        tie();
    }
    return 0;
}
