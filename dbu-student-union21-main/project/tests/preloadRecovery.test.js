import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installPreloadErrorRecovery } from "../src/utils/preloadRecovery.js";

function createBrowser(storageValues = {}) {
  const values = new Map(Object.entries(storageValues));
  const browser = {
    listeners: {},
    reloads: 0,
    replacements: [],
    sessionStorage: {
      getItem: (key) => values.get(key) || null,
      setItem: (key, value) => values.set(key, value),
    },
    location: {
      pathname: "/login",
      reload() {
        browser.reloads += 1;
      },
      replace(path) {
        browser.replacements.push(path);
      },
    },
    addEventListener(name, callback) {
      browser.listeners[name] = callback;
    },
  };
  return browser;
}

function dispatchPreloadError(browser) {
  let prevented = false;
  browser.listeners["vite:preloadError"]({
    preventDefault() {
      prevented = true;
    },
  });
  assert.equal(prevented, true);
}

test("reloads once after a lazy asset preload error", () => {
  const browser = createBrowser();
  installPreloadErrorRecovery(browser);

  dispatchPreloadError(browser);

  assert.equal(browser.reloads, 1);
  assert.deepEqual(browser.replacements, []);
});

test("returns to the home page instead of looping on repeated preload errors", () => {
  const browser = createBrowser({
    "temarinet:preload-recovery": String(Date.now()),
  });
  installPreloadErrorRecovery(browser);

  dispatchPreloadError(browser);

  assert.equal(browser.reloads, 0);
  assert.deepEqual(browser.replacements, ["/"]);
});

test("does not loop when a repeated preload error occurs on the home page", () => {
  const browser = createBrowser({
    "temarinet:preload-recovery": String(Date.now()),
  });
  browser.location.pathname = "/";
  installPreloadErrorRecovery(browser);

  dispatchPreloadError(browser);

  assert.equal(browser.reloads, 0);
  assert.deepEqual(browser.replacements, []);
});

test("allows recovery again after the previous attempt expires", () => {
  const browser = createBrowser({
    "temarinet:preload-recovery": String(Date.now() - 31_000),
  });
  installPreloadErrorRecovery(browser);

  dispatchPreloadError(browser);

  assert.equal(browser.reloads, 1);
  assert.deepEqual(browser.replacements, []);
});

test("keeps missing static bundles out of the SPA fallback rewrite", () => {
  const config = JSON.parse(
    readFileSync(new URL("../vercel.json", import.meta.url), "utf8")
  );
  const rewritePattern = new RegExp(`^${config.rewrites[0].source}$`);

  assert.equal(rewritePattern.test("/assets/missing-login-chunk.js"), false);
  assert.equal(rewritePattern.test("/login"), true);
});
