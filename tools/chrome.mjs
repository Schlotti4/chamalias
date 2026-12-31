// Startet ein eigenes, unsichtbares Chrome mit leerem Profil und steuert es über das DevTools-Protokoll.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Liegt Chrome woanders, den Pfad in der Umgebungsvariable CHROME angeben
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

export async function startChrome(args = []) {
  const profile = mkdtempSync(join(tmpdir(), "chamalias-chrome-"));
  const process_ = spawn(
    CHROME,
    ["--headless=new", "--remote-debugging-pipe", "--enable-unsafe-extension-debugging", "--no-first-run",
      "--no-default-browser-check", "--disable-sync", `--user-data-dir=${profile}`, ...args],
    { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] },
  );
  const [, , , input, output] = process_.stdio;
  const waiting = new Map();
  const listeners = new Set();
  let id = 0;
  let rest = "";
  output.setEncoding("utf8");
  output.on("data", (chunk) => {
    const messages = (rest + chunk).split("\0");
    rest = messages.pop();
    for (const text of messages) {
      const message = JSON.parse(text);
      if (message.id) {
        const { resolve, reject, method } = waiting.get(message.id);
        waiting.delete(message.id);
        if (message.error) reject(new Error(`${method}: ${message.error.message}`));
        else resolve(message.result);
      } else for (const listener of listeners) listener(message);
    }
  });

  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      waiting.set(++id, { resolve, reject, method });
      input.write(JSON.stringify({ id, method, params, sessionId }) + "\0");
    });

  return {
    send,
    onEvent: (listener) => listeners.add(listener),
    async attach(targetId) {
      const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
      const session = (method, params) => send(method, params, sessionId);
      session.id = sessionId;
      session.eval = async (expression, options = {}) => {
        const { result, exceptionDetails } = await session("Runtime.evaluate", {
          expression, awaitPromise: true, returnByValue: true, ...options,
        });
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        return result.value;
      };
      return session;
    },
    async open(url) {
      const { targetId } = await send("Target.createTarget", { url });
      const page = await this.attach(targetId);
      page.targetId = targetId;
      return page;
    },
    async close() {
      const ended = new Promise((resolve) => process_.once("exit", resolve));
      await send("Browser.close").catch(() => {});
      await ended;
      rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}
