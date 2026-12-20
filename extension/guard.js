(() => {
  const stateEvent = "anti-advertisement:protection-state";
  const requestEvent = "anti-advertisement:request-protection-state";
  const blockedEvent = "anti-advertisement:blocked";
  const inTopFrame = window === window.top;
  const nativeOpen = window.open;
  const { url: httpUrl, fromUrl } = antiAdvertisementSites;
  const now = performance.now.bind(performance);
  const gestureLifetimeMs = 2000;
  let enabled = false;
  let gesture;

  function goesOffSite(value) {
    const destination = httpUrl(value, document.baseURI);
    const ancestors = location.ancestorOrigins;
    const source = httpUrl(inTopFrame ? location.href : ancestors[ancestors.length - 1]);
    return destination && source && destination.hostname !== source.hostname
      && fromUrl(destination) !== fromUrl(source);
  }

  function reportBlocked(reason) {
    window.dispatchEvent(new CustomEvent(blockedEvent, { detail: reason }));
  }

  function isSamePage(first, second) {
    return first && second && first.origin === second.origin
      && first.pathname === second.pathname && first.search === second.search;
  }

  function recentGesture() {
    return enabled && gesture && now() - gesture.time < gestureLifetimeMs ? gesture : null;
  }

  function rememberGesture(event) {
    const previous = recentGesture();
    if (event.type !== "pointerdown" && previous?.awaitingClick) {
      previous.awaitingClick = false;
      previous.time = now();
      return;
    }

    gesture = {
      time: now(),
      awaitingClick: event.type === "pointerdown",
      source: httpUrl(location.href),
      duplicate: false,
      duplicateLink: null,
      blankPopup: null,
    };
  }

  function guardClick(event) {
    if (!enabled || (event.button !== 0 && event.button !== 1)) {
      return;
    }
    if (event.isTrusted) {
      rememberGesture(event);
    }
    if (event.type === "pointerdown") {
      return;
    }
    const link = event.composedPath().find((node) =>
      node instanceof Element && node.matches("a[href], area[href]"));
    if (!link || link.hasAttribute("download")) {
      return;
    }
    const target = link.getAttribute("target") ?? document.querySelector("base[target]")?.target ?? "";
    const modified = event.button === 1 || event.ctrlKey || event.metaKey || event.shiftKey;
    const active = recentGesture();
    const href = link.getAttribute("href");
    if (inTopFrame && active && target.toLowerCase() === "_blank"
        && isSamePage(httpUrl(href, document.baseURI), active.source)) {
      if (!event.isTrusted) {
        active.duplicate = true;
        event.preventDefault();
        reportBlocked("duplicate-tab");
      } else if (!modified) {
        active.duplicateLink = event;
      }
    }

    const withinFrame = !target || target.toLowerCase() === "_self" || target === window.name
      || (target.toLowerCase() === "_parent" && window.parent !== window.top);
    if ((event.isTrusted || active) && (inTopFrame || modified || !withinFrame) && goesOffSite(href)) {
      event.preventDefault();
      reportBlocked("cross-site");
    }
  }

  function guardNavigation(event) {
    if (!enabled || !event.cancelable || event.navigationType === "traverse") {
      return;
    }
    const active = recentGesture();
    const destination = event.destination.url;
    const offSite = (event.userInitiated || active) && goesOffSite(destination);
    const duplicateLink = active?.duplicateLink;
    const pendingLink = duplicateLink?.eventPhase > 0 && !duplicateLink.defaultPrevented;

    let popupIsDuplicate = false;
    let popupIsBlank = false;
    const popup = active?.blankPopup;
    if (popup && !popup.closed) {
      try {
        const href = popup.location.href;
        popupIsBlank = href === "about:blank";
        popupIsDuplicate = isSamePage(httpUrl(href), active.source);
      } catch {
        // The new tab has already navigated to an unrelated, cross-origin page.
      }
    }

    const switchingPages = active && !isSamePage(httpUrl(destination), active.source);
    if (offSite || (switchingPages && (active.duplicate || pendingLink || popupIsDuplicate || popupIsBlank))) {
      event.preventDefault();
      reportBlocked(active?.duplicate || pendingLink || popupIsDuplicate || popupIsBlank ? "duplicate-tab" : "cross-site");
      if (pendingLink) {
        duplicateLink.preventDefault();
      }
      if (popupIsDuplicate || popupIsBlank) {
        popup.close();
      }
    }
  }

  window.addEventListener(stateEvent, (event) => {
    if (typeof event.detail === "boolean" && enabled !== event.detail) {
      enabled = event.detail;
      gesture = null;
    }
  });
  window.dispatchEvent(new Event(requestEvent));
  window.addEventListener("pointerdown", guardClick, true);
  window.addEventListener("click", guardClick, true);
  window.addEventListener("auxclick", guardClick, true);

  if (inTopFrame) {
    window.navigation?.addEventListener("navigate", guardNavigation, true);
  }

  window.open = function open(url, target, features) {
    if (!enabled) {
      return Reflect.apply(nativeOpen, this, arguments);
    }
    const active = recentGesture();
    if ((navigator.userActivation.isActive || active)
        && url != null && url !== "" && goesOffSite(url)) {
      reportBlocked("popup");
      return null;
    }
    const newTab = target == null || target === "" || (typeof target === "string" && target.toLowerCase() === "_blank");
    if (inTopFrame && active && newTab && url != null && url !== ""
        && isSamePage(httpUrl(url, document.baseURI), active.source)) {
      active.duplicate = true;
      reportBlocked("duplicate-tab");
      return null;
    }
    const popup = Reflect.apply(nativeOpen, this, arguments);
    if (inTopFrame && active && newTab && popup && (url == null || url === "" || url === "about:blank")) {
      active.blankPopup = popup;
    }
    return popup;
  };
})();
