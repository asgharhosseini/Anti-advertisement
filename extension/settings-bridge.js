(() => {
  const stateEvent = "anti-advertisement:protection-state";
  const requestEvent = "anti-advertisement:request-protection-state";
  let enabled;

  function publish() {
    if (typeof enabled === "boolean") {
      window.dispatchEvent(new CustomEvent(stateEvent, { detail: enabled }));
    }
  }

  window.addEventListener(requestEvent, publish);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.enabled) {
      enabled = changes.enabled.newValue ?? true;
      publish();
    }
  });

  chrome.storage.local.get({ enabled: true }).then((settings) => {
    enabled ??= settings.enabled;
    publish();
  });
})();
