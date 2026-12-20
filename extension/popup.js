const toggle = document.querySelector("#protection");
const state = document.querySelector("#state");
const error = document.querySelector("#error");
let enabled;

function render(value) {
  enabled = value;
  toggle.setAttribute("aria-checked", String(enabled));
  state.textContent = enabled ? "On" : "Off";
}

function showError(message) {
  error.textContent = message;
  error.hidden = false;
}

chrome.storage.local.get({ enabled: true }).then((settings) => {
  render(settings.enabled);
  toggle.disabled = false;
}, () => showError("Could not read the protection setting."));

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

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.enabled) {
    render(changes.enabled.newValue ?? true);
  }
});
