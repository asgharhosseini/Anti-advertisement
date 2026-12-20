(() => {
  const stateEvent = "anti-advertisement:protection-state";
  const requestEvent = "anti-advertisement:request-protection-state";
  const inTopFrame = window === window.top;
  const nativeOpen = window.open;
  const parseUrl = URL;
  const now = performance.now.bind(performance);
  let enabled = false;
  let lastClick = -Infinity;
  let suffixRules;

  function httpUrl(value, base) {
    try {
      const url = new parseUrl(value, base);
      return url.protocol === "https:" || url.protocol === "http:" ? url : null;
    } catch {
      return null;
    }
  }

  function baseDomain(hostname) {
    const host = hostname.replace(/\.$/, "");
    if (!host.includes(".") || /^[\d.]+$/.test(host)) {
      return host;
    }

    suffixRules ??= new Set(antiAdvertisementPublicSuffixRules.split("\n"));
    const labels = host.split(".");
    let suffixLength = 1;
    for (let index = 0; index < labels.length; index += 1) {
      const suffix = labels.slice(index).join(".");
      if (suffixRules.has(`!${suffix}`)) {
        return suffix;
      }
      if (index > 0 && suffixRules.has(`*.${suffix}`)) {
        suffixLength = Math.max(suffixLength, labels.length - index + 1);
      } else if (suffixRules.has(suffix)) {
        suffixLength = Math.max(suffixLength, labels.length - index);
      }
    }
    return labels.slice(-(suffixLength + 1)).join(".");
  }

  function goesOffSite(value) {
    const destination = httpUrl(value, document.baseURI);
    const ancestors = location.ancestorOrigins;
    const source = httpUrl(inTopFrame ? location.href : ancestors[ancestors.length - 1]);
    return destination && source && destination.hostname !== source.hostname
      && baseDomain(destination.hostname) !== baseDomain(source.hostname);
  }

  function guardClick(event) {
    if (!enabled || !event.isTrusted || (event.button !== 0 && event.button !== 1)) {
      return;
    }
    lastClick = now();
    const link = event.composedPath().find((node) =>
      node instanceof Element && node.matches("a[href], area[href]"));
    if (!link || link.hasAttribute("download")) {
      return;
    }
    const target = link.getAttribute("target") ?? document.querySelector("base[target]")?.target ?? "";
    const opensNewTab = event.button === 1 || event.ctrlKey || event.metaKey || event.shiftKey;
    const withinFrame = !target || target.toLowerCase() === "_self" || target === window.name
      || (target.toLowerCase() === "_parent" && window.parent !== window.top);
    if ((inTopFrame || opensNewTab || !withinFrame) && goesOffSite(link.getAttribute("href"))) {
      event.preventDefault();
    }
  }

  window.addEventListener(stateEvent, (event) => {
    if (typeof event.detail === "boolean") {
      enabled = event.detail;
      lastClick = -Infinity;
    }
  });
  window.dispatchEvent(new Event(requestEvent));
  window.addEventListener("click", guardClick, true);
  window.addEventListener("auxclick", guardClick, true);

  if (inTopFrame) {
    window.navigation?.addEventListener("navigate", (event) => {
      if (enabled && event.cancelable && event.navigationType !== "traverse"
          && (event.userInitiated || now() - lastClick < 1000)
          && goesOffSite(event.destination.url)) {
        event.preventDefault();
      }
    });
  }

  window.open = function open(url, target, features) {
    if (enabled && (navigator.userActivation.isActive || now() - lastClick < 1000)
        && url != null && url !== "" && goesOffSite(url)) {
      return null;
    }
    return Reflect.apply(nativeOpen, this, arguments);
  };
})();
