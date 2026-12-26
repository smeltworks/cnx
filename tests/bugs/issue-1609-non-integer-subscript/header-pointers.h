#ifndef HEADER_POINTERS_H
#define HEADER_POINTERS_H

#include <stdint.h>

typedef struct channel {
  uint32_t status;
  uint32_t data;
} channel;

typedef channel *channel_ref;

static channel channels[2] = {{1U, 2U}, {3U, 4U}};
static channel *first_channel = channels;
static channel_ref same_channel = channels;

static uint32_t words[2] = {7U, 8U};
static uint32_t *word_pointers[2] = {&words[1], &words[0]};

typedef struct bank {
  channel *open;
} bank;
static bank main_bank = {channels};

#endif
