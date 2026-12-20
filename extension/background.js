const ruleset = "protection";
let pending = Promise.resolve();

async function setProtection(enabled) {
  const active = (await chrome.declarativeNetRequest.getEnabledRulesets()).includes(ruleset);
  if (active !== enabled) {
    await chrome.declarativeNetRequest.updateEnabledRulesets({
      enableRulesetIds: enabled ? [ruleset] : [],
      disableRulesetIds: enabled ? [] : [ruleset],
    });
  }

  try {
    await chrome.storage.local.set({ enabled });
  } catch (error) {
    if (active !== enabled) {
      await chrome.declarativeNetRequest.updateEnabledRulesets({
        enableRulesetIds: active ? [ruleset] : [],
        disableRulesetIds: active ? [] : [ruleset],
      });
    }
    throw error;
  }
  return enabled;
}

function enqueue(operation) {
  const result = pending.then(operation);
  pending = result.catch((error) => console.error("Protection update failed", error));
  return result;
}

function restoreProtection() {
  enqueue(async () => {
    const { enabled } = await chrome.storage.local.get({ enabled: true });
    await setProtection(enabled);
  });
}

chrome.runtime.onInstalled.addListener(restoreProtection);
chrome.runtime.onStartup.addListener(restoreProtection);

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.url !== chrome.runtime.getURL("popup.html") || message?.type !== "set-protection"
      || typeof message.enabled !== "boolean") {
    return;
  }
  enqueue(() => setProtection(message.enabled)).then(
    (enabled) => respond({ enabled }),
    () => respond({ error: "Could not change protection." }),
  );
  return true;
});
