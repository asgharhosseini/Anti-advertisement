import { mkdir, readFile, writeFile } from "node:fs/promises";

const source = new URL("../third_party/public-suffix-list.dat", import.meta.url);
const output = new URL("../extension/generated/", import.meta.url);
const suffixes = (await readFile(source, "utf8"))
  .split(/\r?\n/)
  .filter((line) => line && !line.startsWith("//"))
  .map((rule) => {
    const marker = rule.match(/^(\*\.|!)/)?.[0] ?? "";
    const hostname = new URL(`https://${rule.slice(marker.length)}`).hostname;
    return marker + hostname;
  });

const tlds = new Set(suffixes.map((rule) => rule.split(".").at(-1)));
// Without a positive initiator condition, Chromium also treats address-bar
// navigations (which have no site initiator) as third-party.
const initiators = [...tlds, "localhost", "localhost.localdomain"].sort();
const advertisingDomains = [
  "adnxs.com",
  "adsafeprotected.com",
  "adsrvr.org",
  "adservice.google.com",
  "amazon-adsystem.com",
  "casalemedia.com",
  "criteo.com",
  "criteo.net",
  "doubleclick.net",
  "googlesyndication.com",
  "moatads.com",
  "outbrain.com",
  "pubmatic.com",
  "rubiconproject.com",
  "smartadserver.com",
  "taboola.com",
];
const rules = [
  {
    id: 1,
    action: { type: "block" },
    condition: {
      requestDomains: advertisingDomains,
      excludedResourceTypes: ["main_frame"],
    },
  },
  {
    id: 2,
    action: { type: "block" },
    condition: {
      regexFilter: "^https?://",
      resourceTypes: ["main_frame"],
      domainType: "thirdParty",
      initiatorDomains: initiators,
    },
  },
];

await mkdir(output, { recursive: true });
await writeFile(new URL("protection.json", output), JSON.stringify(rules, null, 2) + "\n");
await writeFile(
  new URL("public-suffix-rules.js", output),
  "// Generated from the Public Suffix List (MPL-2.0) by scripts/generate-rules.mjs.\n"
  + "const antiAdvertisementPublicSuffixRules = " + JSON.stringify(suffixes.join("\n")) + ";\n",
);
