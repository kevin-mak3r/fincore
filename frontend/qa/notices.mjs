import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Include the entire production tree, even packages partly removed by Vite.
const files = JSON.parse(readFileSync("package-lock.json", "utf8")).packages;
const notices = ["FinCore · Licencias de terceros"];
for (const [dir, pkg] of Object.entries(files)) {
  if (!dir || pkg.dev || !dir.startsWith("node_modules/")) continue;
  if (dir.split("/").includes("..")) throw Error("Invalid package path");
  const names = readdirSync(dir).filter((file) =>
    /^(license|licence|notice|copying)([.-].*)?$/i.test(file),
  ).sort();
  if (!names.length) throw Error("Revisar licencia de " + dir);
  const name = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")).name;
  const texts = names.map((file) => readFileSync(join(dir, file), "utf8").trim());
  notices.push([name + " " + pkg.version + " · " + pkg.license, ...texts].join("\n\n"));
}
writeFileSync("dist/THIRD-PARTY-NOTICES.txt", notices.join("\n\n"+"=".repeat(70)+"\n\n")+"\n");
console.log("Avisos de terceros incluidos:", notices.length - 1);
