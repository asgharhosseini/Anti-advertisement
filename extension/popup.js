const toggle = document.querySelector("#protection");
const state = document.querySelector("#state");
const error = document.querySelector("#error");
const siteControls = document.querySelector("#site-controls");
const siteStatus = document.querySelector("#site-status");
const sitePause = document.querySelector("#site-pause");
const activity = document.querySelector("#activity");
const blockReason = document.querySelector("#block-reason");
const labels = {
  "cross-site": "Blocked navigation to another site.",
  "duplicate-tab": "Blocked a duplicate tab or tab redirect.",
  popup: "Blocked an external pop-up.",
  ad: "Blocked a request to an ad service.",
  redirect: "Blocked a cross-site network redirect.",
};
let enabled;
let currentTab;
let currentSite;
let siteBusy = false;
let until = 0;
let networkBlock;
let documentStart = 0;

function render(value) {
  enabled = value;
  toggle.setAttribute("aria-checked", String(enabled));
  state.textContent = enabled ? "On" : "Off";
  renderSite();
}

function renderSite() {
  if (!currentSite) {
    return;
  }
  const active = until > Date.now();
  const minutes = Math.ceil((until - Date.now()) / 60000);
  siteControls.hidden = false;
  siteStatus.textContent = active
    ? `${currentSite} · Paused for about ${minutes} min`
    : currentSite;
  sitePause.textContent = active ? "Resume on this site" : "Pause for 15 minutes";
  sitePause.disabled = siteBusy || (!enabled && !active);
}

function latestBlock(first, second) {
  return first && (!second || first.time >= second.time) ? first : second;
}

function renderActivity(pageBlock) {
  const recent = latestBlock(pageBlock?.time >= documentStart ? pageBlock : null, networkBlock);
  activity.hidden = false;
  blockReason.textContent = labels[recent?.reason] ?? "No recent blocks in this tab.";
}

async function loadTabControls() {
  [currentTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!currentTab?.url || !/^https?:\/\//i.test(currentTab.url)) {
    return;
  }
  const origin = new URL(currentTab.url).origin;
  const status = await chrome.runtime.sendMessage({ type: "get-site-status", origin });
  if (status?.error) {
    throw new Error(status.error);
  }
  currentSite = status?.site;
  until = status?.until ?? 0;
  renderSite();

  const page = await chrome.tabs.sendMessage(currentTab.id, { type: "document-start" }, { frameId: 0 })
    .catch(() => null);
  documentStart = Math.max(page?.started ?? 0, Date.now() - 5 * 60 * 1000);
  const matches = await chrome.declarativeNetRequest.getMatchedRules({
    tabId: currentTab.id,
    minTimeStamp: documentStart,
  }).catch(() => null);
  for (const match of matches?.rulesMatchedInfo ?? []) {
    if (match.rule.rulesetId === "protection") {
      const reason = match.rule.ruleId === 1 ? "ad" : "redirect";
      networkBlock = latestBlock({ reason, time: match.timeStamp }, networkBlock);
    }
  }
  const key = `lastBlock:${currentTab.id}`;
  const stored = await chrome.storage.session.get(key);
  renderActivity(stored[key]);
}

function showError(message) {
  error.textContent = message;
  error.hidden = false;
}

chrome.storage.local.get({ enabled: true }).then((settings) => {
  render(settings.enabled);
  toggle.disabled = false;
}, () => showError("Could not read the protection setting."));
loadTabControls().catch(() => showError("Could not read protection for this site."));
setInterval(renderSite, 1000);

toggle.addEventListener("click", async () => {
  toggle.disabled = true;
  error.hidden = true;
  try {
    const result = await chrome.runtime.sendMessage({ type: "set-protection", enabled: !enabled });
    if (typeof result?.enabled !== "boolean") {
      throw new Error(result?.error);
    }
    render(result.enabled);
  } catch {
    showError("Could not change protection. Try again.");
  } finally {
    toggle.disabled = false;
  }
});

sitePause.addEventListener("click", async () => {
  siteBusy = true;
  error.hidden = true;
  renderSite();
  try {
    const result = await chrome.runtime.sendMessage({
      type: "set-site-pause",
      origin: new URL(currentTab.url).origin,
      paused: until <= Date.now(),
    });
    if (typeof result?.until !== "number") {
      throw new Error(result?.error);
    }
    until = result.until;
  } catch {
    showError("Could not change protection for this site. Try again.");
  } finally {
    siteBusy = false;
    renderSite();
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.enabled) {
    render(changes.enabled.newValue ?? true);
  }
  if (area === "session") {
    if (changes.pauses && currentSite) {
      until = changes.pauses.newValue?.find(({ site }) => site === currentSite)?.until ?? 0;
      renderSite();
    }
    const block = changes[`lastBlock:${currentTab?.id}`];
    if (block && currentTab?.url && /^https?:\/\//i.test(currentTab.url)) {
      renderActivity(block.newValue);
    }
  }
});
