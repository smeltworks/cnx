import { createHash } from "node:crypto";

/** The hash that names a content, for everything a remembered result depends on. */
class ContentHash {
  static of(content: string | Uint8Array): string {
    return createHash("sha256").update(content).digest("hex");
  }
}

export default ContentHash;
