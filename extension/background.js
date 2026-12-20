importScripts("generated/public-suffix-rules.js", "site-domain.js");

const ruleset = "protection";
const pauseAlarm = "expire-site-pauses";
const pauseDuration = 15 * 60 * 1000;
const pauseRuleIds = [100, 101];
const pageBlockReasons = new Set(["cross-site", "duplicate-tab", "popup"]);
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

async function sitePauses() {
  const { pauses } = await chrome.storage.session.get({ pauses: [] });
  return pauses;
}

function activePauses(pauses) {
  return pauses.filter(({ until }) => until > Date.now());
}

function pauseRules(pauses) {
  const domains = pauses.map(({ site }) => site);
  if (!domains.length) {
    return [];
  }
  const rules = [{
    id: pauseRuleIds[0],
    priority: 2,
    action: { type: "allow" },
    condition: {
      initiatorDomains: domains,
      resourceTypes: Object.values(chrome.declarativeNetRequest.ResourceType),
    },
  }];
  const conditionKeys = Object.values(chrome.declarativeNetRequest.RuleConditionKeys ?? {});
  if (conditionKeys.includes("topDomains")) {
    rules.push({
      id: pauseRuleIds[1],
      priority: 2,
      action: { type: "allow" },
      condition: { topDomains: domains, excludedResourceTypes: ["main_frame"] },
    });
  }
  return rules;
}

async function scheduleExpiry(pauses) {
  if (pauses.length) {
    await chrome.alarms.create(pauseAlarm, { when: Math.min(...pauses.map(({ until }) => until)) });
  } else {
    await chrome.alarms.clear(pauseAlarm);
  }
}

async function replacePauses(before, after) {
  const previousRules = (await chrome.declarativeNetRequest.getSessionRules())
    .filter(({ id }) => pauseRuleIds.includes(id));
  await chrome.declarativeNetRequest.updateSessionRules({
    removeRuleIds: pauseRuleIds,
    addRules: pauseRules(after),
  });
  try {
    await scheduleExpiry(after);
    await chrome.storage.session.set({ pauses: after });
  } catch (error) {
    await chrome.declarativeNetRequest.updateSessionRules({
      removeRuleIds: pauseRuleIds,
      addRules: previousRules,
    });
    await scheduleExpiry(before);
    throw error;
  }

  const tabs = await chrome.tabs.query({});
  await Promise.allSettled(tabs.map(({ id }) => chrome.tabs.sendMessage(id, { type: "refresh-protection" })));
}

async function expirePauses() {
  const stored = await sitePauses();
  const current = activePauses(stored);
  if (current.length !== stored.length) {
    await replacePauses(stored, current);
  } else {
    await scheduleExpiry(current);
  }
}

async function setSitePause(site, paused) {
  const stored = await sitePauses();
  const after = activePauses(stored).filter((entry) => entry.site !== site);
  const until = paused ? Date.now() + pauseDuration : 0;
  if (until) {
    after.push({ site, until });
  }
  await replacePauses(stored, after);
  return { site, until };
}

async function getSiteStatus(site) {
  const entry = activePauses(await sitePauses()).find((pause) => pause.site === site);
  return { site, until: entry?.until ?? 0 };
}

function answer(result, respond) {
  result.then(respond, () => respond({ error: "Could not update protection." }));
  return true;
}

chrome.alarms.onAlarm.addListener(({ name }) => {
  if (name === pauseAlarm) {
    enqueue(expirePauses);
  }
});
enqueue(expirePauses);

chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.storage.session.remove(`lastBlock:${tabId}`).catch(console.error);
});

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.tab && message?.type === "page-protection") {
    const site = antiAdvertisementSites.fromUrl(message.origin, true);
    return answer(getSiteStatus(site), respond);
  }
  if (sender.tab && message?.type === "record-block" && pageBlockReasons.has(message.reason)) {
    const key = `lastBlock:${sender.tab.id}`;
    return answer(chrome.storage.session.set({ [key]: { reason: message.reason, time: Date.now() } }), respond);
  }
  if (sender.url !== chrome.runtime.getURL("popup.html")) {
    return;
  }
  if (message?.type === "set-protection" && typeof message.enabled === "boolean") {
    return answer(enqueue(async () => ({ enabled: await setProtection(message.enabled) })), respond);
  }
  if (message?.type === "get-site-status" || message?.type === "set-site-pause") {
    const site = antiAdvertisementSites.fromUrl(message.origin, true);
    if (message.type === "set-site-pause" && site && typeof message.paused === "boolean") {
      return answer(enqueue(() => setSitePause(site, message.paused)), respond);
    }
    return answer(getSiteStatus(site), respond);
  }
});
