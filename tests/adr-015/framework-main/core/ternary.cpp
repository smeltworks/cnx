// aim() runs on one arm of a conditional expression only
int ready;
void aim(void);
void other(void);
void shoot(void);

void aimEntry(void)
{
    ready ? aim() : other();
    shoot();
}
