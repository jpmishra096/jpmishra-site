#!/usr/bin/env node
/**
 * One-off helper: replaces the YOUR-DOMAIN.com placeholder everywhere.
 *
 *   node tools/set-domain.js www.example.com
 *
 * (Node is only needed on your own computer to run this; the website itself needs no Node.)
 */
const fs = require("fs");
const path = require("path");

const domain = (process.argv[2] || "").replace(/^https?:\/\//, "").replace(/\/+$/, "");
if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) {
  console.error("Usage: node tools/set-domain.js your-domain.com");
  process.exit(1);
}

const root = path.join(__dirname, "..");
const exts = new Set([".html", ".xml", ".txt", ".php", ".js", ".md"]);
let changed = 0;

(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "tools") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { walk(full); continue; }
    if (!exts.has(path.extname(entry.name))) continue;
    const before = fs.readFileSync(full, "utf8");
    const after = before.split("YOUR-DOMAIN.com").join(domain);
    if (after !== before) { fs.writeFileSync(full, after); changed++; console.log("updated", path.relative(root, full)); }
  }
})(root);

console.log(`Done. ${changed} file(s) updated with ${domain}.`);
