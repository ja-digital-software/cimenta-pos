import { spawn } from "child_process";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const PORT = Number(process.env.PORT || 3000);
const DEV_URL = `http://127.0.0.1:${PORT}`;

function checkServerReady(url) {
  return new Promise((resolve) => {
    const probeUrl = `${url.replace(/\/+$/, "")}/icon-192.svg`;
    const req = http.get(probeUrl, (res) => {
      res.resume();
      resolve(true);
    });
    req.on("error", () => resolve(false));
    req.setTimeout(2500, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForServer(url, maxWaitMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    if (await checkServerReady(url)) return true;
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

async function main() {
  let nextProc = null;
  const alreadyRunning = await checkServerReady(DEV_URL);

  if (!alreadyRunning) {
    console.log(`[Cimenta Dev] Iniciando servidor Next.js en ${DEV_URL}...`);
    const npxCmd = process.platform === "win32" ? "npx.cmd" : "npx";
    nextProc = spawn(npxCmd, ["next", "dev", "-p", String(PORT)], {
      cwd: rootDir,
      stdio: "inherit",
      shell: true,
    });
  } else {
    console.log(`[Cimenta Dev] Servidor Next.js detectado en ${DEV_URL}`);
  }

  const ready = await waitForServer(DEV_URL);
  if (!ready) {
    console.error("[Cimenta Dev] El servidor Next.js no respondió a tiempo.");
    if (nextProc) nextProc.kill();
    process.exit(1);
  }

  console.log("[Cimenta Dev] Abriendo ventana de escritorio Electron...");
  const electronCli = path.join(rootDir, "node_modules", "electron", "cli.js");
  const electronEnv = {
    ...process.env,
    ELECTRON_DEV: "1",
    CIMENTA_DEV_URL: DEV_URL,
  };
  delete electronEnv.ELECTRON_RUN_AS_NODE;

  const electronProc = spawn(process.execPath, [electronCli, "."], {
    cwd: rootDir,
    stdio: "inherit",
    env: electronEnv,
  });

  electronProc.on("close", (code) => {
    if (nextProc) {
      nextProc.kill();
    }
    process.exit(code ?? 0);
  });
}

main();
