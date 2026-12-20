(() => {
  const stateEvent = "anti-advertisement:protection-state";
  const requestEvent = "anti-advertisement:request-protection-state";
  const blockedEvent = "anti-advertisement:blocked";
  const blockReasons = new Set(["cross-site", "duplicate-tab", "popup"]);
  const topOrigin = location.ancestorOrigins[location.ancestorOrigins.length - 1] ?? location.origin;
  let enabled;
  let until = 0;
  let expiry;
  let refreshId = 0;
  let lastReport = -Infinity;

  function publish() {
    if (typeof enabled === "boolean") {
      window.dispatchEvent(new CustomEvent(stateEvent, { detail: enabled && until <= Date.now() }));
    }
  }

  async function refreshPause() {
    const id = ++refreshId;
    const status = await chrome.runtime.sendMessage({ type: "page-protection", origin: topOrigin });
    if (id !== refreshId || status?.error) {
      return;
    }
    until = status?.until ?? 0;
    clearTimeout(expiry);
    if (until > Date.now()) {
      expiry = setTimeout(publish, until - Date.now());
    }
    publish();
  }

  window.addEventListener(requestEvent, publish);
  window.addEventListener(blockedEvent, (event) => {
    const time = performance.now();
    if (enabled && until <= Date.now() && blockReasons.has(event.detail) && time - lastReport >= 250) {
      lastReport = time;
      chrome.runtime.sendMessage({ type: "record-block", reason: event.detail }).catch(() => {});
    }
  });
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message?.type === "refresh-protection") {
      refreshPause().then(() => respond(), () => respond());
      return true;
    }
    if (message?.type === "document-start") {
      respond({ started: performance.timeOrigin });
    }
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.enabled) {
      enabled = changes.enabled.newValue ?? true;
      publish();
    }
  });

  Promise.all([chrome.storage.local.get({ enabled: true }), refreshPause().catch(() => {})])
    .then(([settings]) => {
      enabled ??= settings.enabled;
      publish();
    });
})();
