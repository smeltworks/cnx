// A call in a loop's condition, which runs before the loop can end
bool sprout(void);
void bloom(void);

void sproutEntry(void)
{
    for (; sprout();) {
    }
    bloom();
}
