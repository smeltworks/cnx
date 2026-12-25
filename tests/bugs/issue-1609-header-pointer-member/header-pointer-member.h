#ifndef HEADER_POINTER_MEMBER_H
#define HEADER_POINTER_MEMBER_H

#include <stdint.h>

typedef struct {
  uint32_t status;
  uint32_t data;
  uint8_t tail[2];
} channel_t;
typedef volatile channel_t *const channel_ref;

typedef struct node {
  uint32_t id;
  struct node *next;
  struct node *others[2];
} node;
typedef node *nodes_t[2];

typedef struct {
  node *held;
  channel_t inside;
} box_t;

static channel_t channel = {1U, 2U, {7U, 8U}};
static channel_ref uart = &channel;

static node third = {3U, &third, {&third, &third}};
static node second = {2U, &third, {&third, &third}};
static node first = {1U, &second, {&second, &third}};
static node *head = &first;
static nodes_t both = {&second, &third};
static node *pair[2] = {&second, &third};
static box_t box = {&second, {1U, 5U, {3U, 4U}}};

static inline node *get_node(void) { return &second; }
static inline box_t get_box(void) { return box; }

#endif
