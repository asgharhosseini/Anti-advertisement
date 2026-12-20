const antiAdvertisementSites = (() => {
  const parseUrl = URL;
  let suffixRules;

  function url(value, base) {
    try {
      const parsed = new parseUrl(value, base);
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed : null;
    } catch {
      return null;
    }
  }

  function domain(hostname, registrableOnly = false) {
    const host = hostname.replace(/\.$/, "");
    if (/^[\d.]+$/.test(host) || host === "localhost") {
      return host;
    }
    if (!host.includes(".") || host.startsWith("[")) {
      return registrableOnly ? null : host;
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
    if (registrableOnly && labels.length <= suffixLength) {
      return null;
    }
    return labels.slice(-(suffixLength + 1)).join(".");
  }

  function fromUrl(value, registrableOnly = false) {
    const parsed = url(value);
    return parsed ? domain(parsed.hostname, registrableOnly) : null;
  }

  return { url, fromUrl };
})();
