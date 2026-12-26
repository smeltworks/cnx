/**
 * package.json's `engines` promises the Node versions that cnx runs on. It
 * promised Node 18 while yargs 18 refused it, so the CLI did not start there.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import semver from "semver";

import packageJson from "../../package.json" with { type: "json" };

/** What package-lock.json says of an installed package */
interface ILockedPackage {
  readonly dev?: boolean;
  readonly engines?: { readonly node?: string };
}

const lock = JSON.parse(
  readFileSync(join(__dirname, "..", "..", "package-lock.json"), "utf-8"),
) as { readonly packages: Readonly<Record<string, ILockedPackage>> };

/** Each production dependency that refuses a Node version in `promised` */
function refusals(promised: string): string[] {
  return Object.entries(lock.packages)
    .filter(([path, { dev }]) => path !== "" && !dev)
    .filter(([, { engines }]) => !semver.subset(promised, engines?.node ?? "*"))
    .map(([path, { engines }]) => `${path} needs Node ${engines?.node}`);
}

describe("the Node versions package.json promises", () => {
  it("are accepted by each production dependency", () => {
    expect(refusals(packageJson.engines.node)).toEqual([]);
  });

  it("are compared with what the dependencies say", () => {
    expect(refusals("*")).toContain("node_modules/tsx needs Node >=18.0.0");
  });
});
