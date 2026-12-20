import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const extensionPath = fileURLToPath(new URL("../extension/", import.meta.url));
const chromePath = process.env.CHROME_PATH || (process.platform === "win32"
  ? join(process.env.ProgramFiles, "Google", "Chrome", "Application", "chrome.exe")
  : process.platform === "darwin" ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    : "google-chrome");
if (process.platform === "win32" && !existsSync(chromePath)) {
  throw new Error("Set CHROME_PATH to a Chrome executable.");
}

async function eventually(check) {
  const deadline = Date.now() + 7000;
  while (Date.now() < deadline) {
    const result = await check();
    if (result) return result;
    await delay(50);
  }
  throw new Error("Expected browser state did not appear.");
}

function launchChrome(profile) {
  const process = spawn(chromePath, [
    "--headless", "--no-first-run", "--no-default-browser-check",
    "--disable-background-networking", "--no-proxy-server",
    "--host-resolver-rules=MAP * 127.0.0.1",
    "--remote-debugging-pipe", "--enable-unsafe-extension-debugging",
    `--user-data-dir=${profile}`, "about:blank",
  ], { stdio: ["ignore", "ignore", "inherit", "pipe", "pipe"], windowsHide: true });

  const pending = new Map();
  const [input, output] = process.stdio.slice(3);
  output.setEncoding("utf8");
  let buffer = "";
  let nextId = 0;
  output.on("data", (chunk) => {
    buffer += chunk;
    let end;
    while ((end = buffer.indexOf("\0")) !== -1) {
      const { id, result, error } = JSON.parse(buffer.slice(0, end));
      buffer = buffer.slice(end + 1);
      const request = pending.get(id);
      if (!request) continue;
      pending.delete(id);
      clearTimeout(request.timer);
      if (error) request.reject(new Error(error.message));
      else request.resolve(result);
    }
  });
  function fail(error) {
    for (const request of pending.values()) {
      clearTimeout(request.timer);
      request.reject(error);
    }
    pending.clear();
  }
  input.on("error", fail);
  process.on("error", fail);
  process.on("exit", () => fail(new Error("Chrome exited.")));

  function command(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
      const id = ++nextId;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`Chrome did not respond to ${method}`));
      }, 12000);
      pending.set(id, { resolve, reject, timer });
      input.write(JSON.stringify({ id, method, params, sessionId }) + "\0");
    });
  }

  return {
    command,
    async close() {
      if (process.exitCode !== null || process.signalCode !== null) return;
      const exited = once(process, "exit");
      try {
        await command("Browser.close");
      } catch {
        process.kill();
      }
      await exited;
    },
  };
}

async function tab(browser, url) {
  const { targetId } = await browser.command("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await browser.command("Target.attachToTarget", { targetId, flatten: true });
  const send = (method, params) => browser.command(method, params, sessionId);
  const evaluate = async (expression) => {
    const response = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (response.exceptionDetails) throw new Error(response.exceptionDetails.text);
    return response.result.value;
  };
  await send("Page.navigate", { url });
  await eventually(async () => await evaluate("document.readyState") === "complete");
  return {
    evaluate,
    async click(selector) {
      const box = await evaluate(`JSON.stringify(document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect())`);
      const { x, y, width, height } = JSON.parse(box);
      const mouse = { button: "left", clickCount: 1, x: x + width / 2, y: y + height / 2 };
      await send("Input.dispatchMouseEvent", { ...mouse, type: "mousePressed" });
      await send("Input.dispatchMouseEvent", { ...mouse, type: "mouseReleased" });
    },
    close: () => browser.command("Target.closeTarget", { targetId }),
  };
}

const requests = [];
const server = createServer((request, response) => {
  requests.push(request.headers.host + request.url);
  const external = `http://destination.example.net:${server.address().port}`;
  const sameSite = `http://blog.example.com:${server.address().port}`;
  if (request.url === "/redirect") {
    response.writeHead(302, { Location: external + "/from-redirect" });
    response.end();
    return;
  }
  response.setHeader("Content-Type", "text/html");
  if (request.url !== "/") {
    response.end("<!doctype html><title>Destination</title>");
    return;
  }
  response.end(`<!doctype html><title>Fixture</title>
    <p><a id="direct" href="${external}/direct">Direct link</a></p>
    <p><a id="new-tab" target="_blank" href="${external}/new-tab">New tab</a></p>
    <p><button id="popup" onclick="window.open('${external}/popup', '_blank', 'popup')">Popup</button></p>
    <p><button id="script" onclick="location.assign('${external}/script')">Script redirect</button></p>
    <p><a id="redirect" href="/redirect">Server redirect</a></p>
    <p><a id="same-site" href="${sameSite}/same-site">Same site</a></p>
    <p><a id="private-suffix" href="http://bob.github.io:${server.address().port}/neighbor">Other hosted site</a></p>
    <img alt="" src="http://pagead2.googlesyndication.com:${server.address().port}/ad-pixel">
  `);
});

server.listen(0, "127.0.0.1");
await once(server, "listening");
const port = server.address().port;
const source = `http://www.example.com:${port}/`;
const temporaryDirectory = await mkdtemp(join(tmpdir(), "anti-advertisement-test-"));
const profile = join(temporaryDirectory, "profile");
const unpacked = join(temporaryDirectory, "extension");
await cp(extensionPath, unpacked, {
  recursive: true,
  filter: (source) => source !== join(extensionPath, "_metadata"),
});
let browser = launchChrome(profile);

try {
  const { id } = await browser.command("Extensions.loadUnpacked", { path: unpacked });
  const popupUrl = `chrome-extension://${id}/popup.html`;
  let popup = await tab(browser, popupUrl);
  const state = () => popup.evaluate('document.querySelector("#state")?.textContent');
  await eventually(async () => await state() === "On");
  const page = await tab(browser, source);
  await eventually(async () => await page.evaluate("document.title") === "Fixture");
  const initialTargets = (await browser.command("Target.getTargets")).targetInfos;
  for (const id of ["direct", "new-tab", "popup", "script"]) {
    await page.click("#" + id);
    assert.equal(await page.evaluate("location.href"), source, id);
  }
  const currentTargets = (await browser.command("Target.getTargets")).targetInfos;
  assert.deepEqual(
    currentTargets.filter(({ type }) => type === "page").map(({ targetId }) => targetId).sort(),
    initialTargets.filter(({ type }) => type === "page").map(({ targetId }) => targetId).sort(),
  );
  assert(!requests.some((url) => /destination\.example\.net|googlesyndication/.test(url)));
  console.log("PASS direct link, script redirect, new tab, popup and ad request");

  await page.click("#same-site");
  await eventually(() => requests.includes(`blog.example.com:${port}/same-site`));
  const hosted = await tab(browser, `http://alice.github.io:${port}/`);
  await hosted.click("#private-suffix");
  assert.equal(await hosted.evaluate("location.hostname"), "alice.github.io");
  assert(!requests.some((url) => url.endsWith("/neighbor")));
  const redirect = await tab(browser, source);
  await redirect.click("#redirect");
  await eventually(() => requests.includes(`www.example.com:${port}/redirect`));
  await eventually(async () => await redirect.evaluate("document.readyState") === "complete");
  assert(!requests.some((url) => url.endsWith("/from-redirect")));
  const direct = await tab(browser, `http://destination.example.net:${port}/typed`);
  assert(requests.includes(`destination.example.net:${port}/typed`));
  await direct.close();
  console.log("PASS same-site subdomain, private suffix, server redirect, direct browser navigation");

  const existing = await tab(browser, source);
  await popup.click("#protection");
  await eventually(async () => await state() === "Off");
  await existing.click("#new-tab");
  await eventually(() => requests.includes(`destination.example.net:${port}/new-tab`));
  await existing.click("#redirect");
  await eventually(() => requests.includes(`destination.example.net:${port}/from-redirect`));
  await tab(browser, source);
  await eventually(() => requests.includes(`pagead2.googlesyndication.com:${port}/ad-pixel`));
  console.log("PASS disabling both protections on already open pages");

  await browser.close();
  browser = launchChrome(profile);
  // Chrome's DevTools-installed extension needs to be loaded into the new session.
  const reopened = await browser.command("Extensions.loadUnpacked", { path: unpacked });
  assert.equal(reopened.id, id);
  popup = await tab(browser, popupUrl);
  await eventually(async () => await state() === "Off");
  await eventually(async () => (await popup.evaluate("chrome.declarativeNetRequest.getEnabledRulesets()")).length === 0);
  await popup.click("#protection");
  await eventually(async () => await state() === "On");
  const enabledPage = await tab(browser, source);
  await enabledPage.click("#direct");
  assert.equal(await enabledPage.evaluate("location.href"), source);
  console.log("PASS setting survives a browser restart and protection can be re-enabled");
} finally {
  await browser.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  await rm(temporaryDirectory, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
}
