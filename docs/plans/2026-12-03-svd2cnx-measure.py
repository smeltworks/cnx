#!/usr/bin/env python3
"""Measurements behind docs/plans/2026-12-03-svd2cnx-design.md.

Usage: python3 -I docs/plans/2026-12-03-svd2cnx-measure.py stm32h725.svd.patched

Counts are per element as the SVD writes it: a peripheral, cluster, register or
field that is itself `derivedFrom` another is not counted again, but an element's
own `derivedFrom` fields and lists are resolved before it is classified.

Standard library only, so run it on the pinned SVD named in the design doc, not on
untrusted input: ElementTree does not fetch external entities, but how far it
expands internal ones depends on the bundled expat version. svd2cnx itself must
reject both (design doc, "Left to the builder").
"""

import collections
import copy
import sys
import xml.etree.ElementTree as ElementTree

PLAIN = "plain"
WRITE_BEHAVIOURS = {
    None: PLAIN,
    "oneToClear": "w1c",
    "oneToSet": "w1s",
    "zeroToClear": "w0c",
}


def number(text):
    text = text.strip().lower()
    if text.startswith("0x"):
        return int(text, 16)
    if text.startswith("#") or text.startswith("0b"):
        bits = text.lstrip("#").removeprefix("0b")
        return None if "x" in bits else int(bits, 2)
    return int(text)


def load(path):
    device = ElementTree.parse(path).getroot()
    peripherals = {p.findtext("name"): p for p in device.iter("peripheral")}
    lists_by_name = {}
    for values in device.iter("enumeratedValues"):
        name = values.findtext("name")
        if name and not values.get("derivedFrom"):
            lists_by_name.setdefault(name, values)
    return device, peripherals, lists_by_name


def find_path(peripherals, path):
    """Resolve a dotted derivedFrom path such as ADC1.SQR1.SQ%s."""
    parts = path.split(".")
    node = peripherals.get(parts[0])
    for part in parts[1:]:
        if node is None:
            return None
        match = None
        for child in node.iter():
            if child.tag in ("register", "cluster", "field") and child.findtext("name") == part:
                match = child
                break
        node = match
    return node


def resolve_field(field, peripherals):
    base_path = field.get("derivedFrom")
    if not base_path:
        return field
    base = find_path(peripherals, base_path)
    if base is None:
        return field
    merged = copy.deepcopy(resolve_field(base, peripherals))
    for child in field:
        existing = merged.find(child.tag)
        if existing is not None and child.tag != "enumeratedValues":
            merged.remove(existing)
        merged.append(copy.deepcopy(child))
    return merged


def resolve_lists(field, lists_by_name):
    resolved = []
    for values in field.findall("enumeratedValues"):
        base_name = values.get("derivedFrom")
        if base_name:
            base = lists_by_name.get(base_name.split(".")[-1])
            if base is not None:
                resolved.append((values, base, True))
                continue
        resolved.append((values, values, False))
    return resolved


def usage_of(declared, resolved):
    return declared.findtext("usage") or resolved.findtext("usage") or "read-write"


def written_registers(peripherals):
    """(peripheral name, register element, register access) for every written register."""
    for name, peripheral in peripherals.items():
        if peripheral.get("derivedFrom"):
            continue
        peripheral_access = peripheral.findtext("access")
        for register in peripheral.iter("register"):
            if register.get("derivedFrom"):
                continue
            access = register.findtext("access") or peripheral_access or "read-write"
            yield name, register, access


def measure(path):
    device, peripherals, lists_by_name = load(path)
    counts = collections.Counter()
    fill_by_width = collections.Counter()
    default_lists = collections.Counter()
    restating = collections.Counter()
    read_only_in_special = []
    mixed = []

    for peripheral_name, register, register_access in written_registers(peripherals):
        register_behaviour = register.findtext("modifiedWriteValues")
        fields = [resolve_field(f, peripherals) for f in register.findall("fields/field")]
        directions = []
        behaviours = set()
        has_read_only = False
        list_split = False
        for field in fields:
            access = field.findtext("access") or register_access
            readable = access in ("read-only", "read-write", "read-writeOnce")
            writable = access != "read-only"
            has_read_only |= access == "read-only"
            mark = field.findtext("modifiedWriteValues") or register_behaviour
            behaviour = WRITE_BEHAVIOURS.get(mark, "unmapped:" + str(mark))
            if writable:
                behaviours.add(behaviour)
            if mark == "zeroToClear":
                counts["zeroToClear fields"] += 1
            if field.find("writeConstraint/range") is not None:
                low = number(field.findtext("writeConstraint/range/minimum"))
                high = number(field.findtext("writeConstraint/range/maximum"))
                width = int(field.findtext("bitWidth") or 0)
                if low != 0 or high != (1 << width) - 1:
                    counts["writeConstraint narrower than field (written fields)"] += 1
            directions.append(access)
            lists = resolve_lists(field, lists_by_name)
            usages = {usage_of(d, r) for d, r, _ in lists}
            if "read" in usages and "write" in usages:
                counts["fields with a read list and a write list"] += 1
                write_list = next(r for d, r, _ in lists if usage_of(d, r) == "write")
                write_values = {number(v.findtext("value")) for v in write_list.findall("enumeratedValue") if v.findtext("value")}
                no_effect_restates = {"w1c": {1}, "w1s": {1}, "w0c": {0}}.get(behaviour)
                if no_effect_restates is not None and write_values == no_effect_restates:
                    restating[behaviour] += 1
                else:
                    list_split = True
            width = int(field.findtext("bitWidth") or 0)
            for declared, resolved, derived in lists:
                if derived or not readable or usage_of(declared, resolved) == "write":
                    continue
                values = {number(v.findtext("value")) for v in resolved.findall("enumeratedValue") if v.findtext("value")}
                values.discard(None)
                if any(v.find("isDefault") is not None and v.findtext("isDefault").strip() == "true" for v in resolved.findall("enumeratedValue")):
                    default_lists[peripheral_name] += 1
                    continue
                if values and len(values) < (1 << width):
                    fill_by_width["1-4" if width <= 4 else "5-8" if width <= 8 else str(width)] += 1
                    if writable and register_access == "read-write" and usage_of(declared, resolved) == "read-write":
                        counts["filled lists writable through one rw list"] += 1
        writable_fields = [d for d in directions if d != "read-only"]
        if behaviours & {"w0c"}:
            counts["registers with zeroToClear fields"] += 1
        if len(behaviours) > 1:
            mixed.append(f"{peripheral_name}.{register.findtext('name')}")
        if has_read_only and writable_fields and register_access != "read-only":
            if behaviours == {PLAIN}:
                counts["plain registers with read-only fields"] += 1
            elif len(behaviours) == 1:
                read_only_in_special.append(f"{peripheral_name}.{register.findtext('name')} ({next(iter(behaviours))})")
        if list_split and not has_read_only and len(behaviours) <= 1:
            counts["registers split only by read/write lists"] += 1

    clashes = collections.Counter()
    for peripheral_name, peripheral in peripherals.items():
        if peripheral.get("derivedFrom"):
            continue
        seen = {}
        for register in peripheral.iter("register"):
            for field in register.findall("fields/field"):
                for _, resolved, _ in resolve_lists(resolve_field(field, peripherals), lists_by_name):
                    name = resolved.findtext("name")
                    if not name:
                        continue
                    values = tuple(sorted((v.findtext("name"), v.findtext("value")) for v in resolved.findall("enumeratedValue")))
                    if seen.setdefault(name, values) != values:
                        clashes[f"{peripheral_name}.{name}"] += 1

    print("counts:", dict(counts))
    print("same-name lists with different values within one peripheral:", dict(clashes), "total", sum(clashes.values()))
    print("write lists that restate the behaviour:", dict(restating), "total", sum(restating.values()))
    print("readable lists needing a fill, by width:", dict(fill_by_width))
    print("isDefault lists by peripheral:", dict(default_lists))
    print("single special-behaviour registers with read-only fields:", read_only_in_special)
    print("registers mixing write behaviours:", mixed)


if __name__ == "__main__":
    measure(sys.argv[1])
