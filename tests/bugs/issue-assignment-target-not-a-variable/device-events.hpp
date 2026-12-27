#pragma once

#include <stdint.h>

namespace device {
enum class Speed { SLOW, FAST };
enum Phase { IDLE, BUSY };
void reset(void);
extern uint32_t ticks;
}

class Port {
public:
  void begin(int baud);
  static void poll();
  static uint32_t polled;
  uint32_t received;
};

extern Port port;

void plain_event(void);
void plain_other(void);
