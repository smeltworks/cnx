import { describe, expect, it } from "vitest";

import ListedFileTimes from "../ListedFileTimes";

describe("the mtimes one preprocessor's runs listed", () => {
  it("does not know a file no run listed", () => {
    const listed = new ListedFileTimes();

    expect(listed.unchangedSince([["/a.h", 1]], listed.begin())).toBe(false);
  });

  it("knows a file a run listed before this one began, with the same mtime", () => {
    const listed = new ListedFileTimes();
    listed.unchangedSince([["/a.h", 1]], listed.begin());

    expect(listed.unchangedSince([["/a.h", 1]], listed.begin())).toBe(true);
  });

  it("does not know a file whose mtime is another now", () => {
    const listed = new ListedFileTimes();
    listed.unchangedSince([["/a.h", 1]], listed.begin());

    expect(listed.unchangedSince([["/a.h", 2]], listed.begin())).toBe(false);
  });

  it("needs every file to be known", () => {
    const listed = new ListedFileTimes();
    listed.unchangedSince([["/a.h", 1]], listed.begin());

    expect(
      listed.unchangedSince(
        [
          ["/a.h", 1],
          ["/b.h", 1],
        ],
        listed.begin(),
      ),
    ).toBe(false);
  });

  // The file may have been saved after the earlier run read it: the later
  // run's mtime is then the one it has once both are over
  it("does not take what a run that began later saw", () => {
    const listed = new ListedFileTimes();
    const earlier = listed.begin();
    listed.unchangedSince([["/a.h", 2]], listed.begin());

    expect(listed.unchangedSince([["/a.h", 2]], earlier)).toBe(false);
  });

  it("does not take what was seen after the run began, though no run began since", () => {
    const listed = new ListedFileTimes();
    const run = listed.begin();
    listed.remember([["/a.h", 1]]);

    expect(listed.unchangedSince([["/a.h", 1]], run)).toBe(false);
  });

  it("takes what was seen before the run began, though a later run saw it again", () => {
    const listed = new ListedFileTimes();
    listed.remember([["/a.h", 1]]);
    const earlier = listed.begin();
    listed.unchangedSince([["/a.h", 1]], listed.begin());

    expect(listed.unchangedSince([["/a.h", 1]], earlier)).toBe(true);
  });

  it("remembers what a run saw, though it did not know it", () => {
    const listed = new ListedFileTimes();
    listed.unchangedSince([["/a.h", 1]], listed.begin());
    listed.unchangedSince([["/a.h", 2]], listed.begin());

    expect(listed.unchangedSince([["/a.h", 2]], listed.begin())).toBe(true);
    expect(listed.unchangedSince([["/a.h", 1]], listed.begin())).toBe(false);
  });
});
