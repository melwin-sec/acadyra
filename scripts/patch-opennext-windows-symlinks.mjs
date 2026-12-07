#!/usr/bin/env node
/**
 * Workaround for opennextjs/opennextjs-aws#1184.
 *
 * `next build` (standalone output) emits Windows junctions such as
 *   .next/standalone/.next/node_modules/@prisma/client-<hash>
 * pointing at packages copied to `.next/standalone/node_modules`.
 * @opennextjs/aws copies traced files by re-creating those links with
 * `fs.symlinkSync(target, dest)` and no link type, which Windows rejects
 * with EPERM unless Developer Mode or elevated rights are available.
 *
 * This patch makes that copy step dereference the junction into a real
 * directory on Windows, which also avoids the "Cannot read directory:
 * Access is denied" esbuild failures that broken links cause.
 *
 * The patch is applied by the `postinstall` script so it survives fresh
 * installs, and it is a no-op everywhere else (non-Windows, or when the
 * adapter is not installed).
 */
import fs from "node:fs";
import path from "node:path";

if (process.platform !== "win32") {
  process.exit(0);
}

const target = path.join(
  process.cwd(),
  "node_modules",
  "@opennextjs",
  "aws",
  "dist",
  "build",
  "copyTracedFiles.js",
);

if (!fs.existsSync(target)) {
  process.exit(0);
}

const MARKER = "PATCHED(freebuff-opennext-windows)";

let source = fs.readFileSync(target, "utf8");
if (source.includes(MARKER)) {
  process.exit(0);
}

const original = `        if (symlink) {
            try {
                symlinkSync(symlink, to);
            }
            catch (e) {
                if (e.code !== "EEXIST") {
                    throw e;
                }
            }
        }`;

const patched = `        if (symlink) {
            try {
                symlinkSync(symlink, to);
            }
            catch (e) {
                if (e.code === "EEXIST") {
                    // Already linked, nothing to do.
                }
                else if (process.platform === "win32" && existsSync(from)) {
                    // ${MARKER} Windows rejects untyped symlinks for Next.js
                    // junctions without Developer Mode; copy the real directory instead.
                    cpSync(from, to, { recursive: true, dereference: true });
                }
                else {
                    throw e;
                }
            }
        }`;

if (!source.includes(original)) {
  console.warn(
    "[patch-opennext-windows-symlinks] symlink block not found; the adapter may have changed. Skipping.",
  );
  process.exit(0);
}

source = source.replace(original, patched);
fs.writeFileSync(target, source);
console.log("[patch-opennext-windows-symlinks] applied Windows junction fallback to @opennextjs/aws.");
