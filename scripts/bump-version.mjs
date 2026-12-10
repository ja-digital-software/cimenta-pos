import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const argVersion = (process.argv[2] || "").trim();
const pkgPath = path.join(rootDir, "package.json");
const appConfigPath = path.join(rootDir, "src", "config", "app.config.ts");

const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
const actual = pkg.version || "1.0.0";

function incrementarPatch(ver) {
  const partes = ver.split(".").map((n) => parseInt(n, 10) || 0);
  while (partes.length < 3) partes.push(0);
  partes[2] += 1;
  return `${partes[0]}.${partes[1]}.${partes[2]}`;
}

const nuevaVersion = argVersion || incrementarPatch(actual);
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(nuevaVersion)) {
  console.error(
    `[Cimenta Version] Versión inválida: "${nuevaVersion}". Usa formato SemVer, ej. 1.0.1 o 1.1.0`
  );
  process.exit(1);
}

const partesCorta = nuevaVersion.split(".");
const versionCorta = `${partesCorta[0]}.${partesCorta[1]}`;

// 1. Actualizar package.json
pkg.version = nuevaVersion;
fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, "utf8");

// 2. Sincronizar src/config/app.config.ts
let cfgText = fs.readFileSync(appConfigPath, "utf8");
cfgText = cfgText
  .replace(/version:\s*"[^"]+"/g, `version: "${nuevaVersion}"`)
  .replace(/versionCorta:\s*"[^"]+"/g, `versionCorta: "${versionCorta}"`)
  .replace(
    /leyendaPiePos:\s*"Cimenta v[^·"]+· Desarrollado por J&A Digital Software"/g,
    `leyendaPiePos: "Cimenta v${nuevaVersion} · Desarrollado por J&A Digital Software"`
  );
fs.writeFileSync(appConfigPath, cfgText, "utf8");

console.log(
  `[Cimenta Version] Versión actualizada: ${actual} -> ${nuevaVersion}`
);
console.log(
  "[Cimenta Version] Siguiente paso para generar la actualización: npm run dist:win"
);
