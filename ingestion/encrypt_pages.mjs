// Encrypts rendered source pages (AES-256-GCM, iv|ciphertext|tag) so they can ship as static files.
// Only signed-in admins receive the key. Usage: node encrypt_pages.mjs IN_DIR OUT_DIR HEX_KEY
import { createCipheriv, randomBytes } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
const [, , IN, OUT, KEY] = process.argv;
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(IN)) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", Buffer.from(KEY, "hex"), iv);
  writeFileSync(`${OUT}/${f.replace(".webp", ".bin")}`, Buffer.concat([iv, c.update(readFileSync(`${IN}/${f}`)), c.final(), c.getAuthTag()]));
}
