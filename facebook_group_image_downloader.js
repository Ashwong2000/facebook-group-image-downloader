(() => {
  const WAIT_MS = 1200;
  const SCROLL_ROUNDS = 20;
  const MACHINE_PATTERNS = [
    /\b(?:falcon\s*)?2\s*pro\b/i,
    /\b(?:falcon\s*)?2\b/i,
    /\bfalcon\s*a1\b/i,
    /\bfalcon\s*10w\b/i,
    /\bfalcon\s*20w\b/i,
    /\bfalcon\s*22w\b/i,
    /\bfalcon\s*40w\b/i,
    /\bfalcon\s*5w\b/i,
    /\bcreator\s*2\b/i,
    /\bmaker\b/i,
    /\blaser\s*pecker\b/i,
    /\bx\s*tool\b/i
  ];

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const sanitize = (value) =>
    (value || "")
      .replace(/[\\/:*?"<>|]+/g, "_")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120);

  const filenameFromUrl = (url) => {
    try {
      const pathname = new URL(url).pathname;
      const last = pathname.split("/").filter(Boolean).pop() || "image";
      const clean = last.split("?")[0];
      const ext = /\.(jpg|jpeg|png|webp|gif|bmp)$/i.exec(clean)?.[0] || ".jpg";
      return { ext };
    } catch {
      return { ext: ".jpg" };
    }
  };

  const getMachineModel = (text) => {
    if (!text) return "";
    for (const pattern of MACHINE_PATTERNS) {
      const match = text.match(pattern);
      if (match) return match[0].replace(/\s+/g, " ").trim();
    }
    return "";
  };

  const tryUpgradeImageUrl = (url) => {
    if (!url) return "";
    try {
      const parsed = new URL(url, location.href);
      if (parsed.hostname.includes("fbcdn.net")) {
        parsed.searchParams.delete("stp");
        parsed.searchParams.delete("_nc_cat");
        parsed.searchParams.delete("ccb");
        parsed.searchParams.delete("_nc_sid");
        return parsed.toString();
      }
      return parsed.toString();
    } catch {
      return url;
    }
  };

  const visibleText = (el) => (el?.innerText || el?.textContent || "").trim();

  const candidateName = (container) => {
    const anchors = [...container.querySelectorAll('a[role="link"]')];
    const filtered = anchors
      .map((a) => visibleText(a))
      .filter((text) => text && text.length <= 60)
      .filter((text) => !/^(like|reply|share|follow|see more|most relevant)$/i.test(text));
    return filtered[0] || "";
  };

  const findItemContainer = (img) =>
    img.closest('[role="article"]') ||
    img.closest('[role="listitem"]') ||
    img.closest('div[data-pagelet]') ||
    img.parentElement;

  const collect = () => {
    const items = [];
    const seen = new Set();
    const images = [...document.images].filter((img) => img.src && img.naturalWidth > 300 && img.naturalHeight > 300);

    for (const img of images) {
      const src = img.currentSrc || img.src;
      if (!src || seen.has(src)) continue;
      const container = findItemContainer(img);
      if (!container) continue;

      const text = visibleText(container);
      const userName = sanitize(candidateName(container));
      if (!userName) continue;

      const machine = sanitize(getMachineModel(text));
      const upgraded = tryUpgradeImageUrl(src);
      const { ext } = filenameFromUrl(upgraded);
      const baseName = sanitize(machine ? `${userName}+${machine}` : userName);

      if (!baseName || seen.has(`${baseName}::${upgraded}`)) continue;
      seen.add(src);
      seen.add(`${baseName}::${upgraded}`);

      items.push({
        userName,
        machine,
        fileName: `${baseName}${ext}`,
        url: upgraded,
        preview: src,
        text: text.slice(0, 400)
      });
    }

    return items;
  };

  const downloadBlob = async (url, filename) => {
    const response = await fetch(url, { credentials: "include" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 15000);
  };

  const autoScroll = async () => {
    let previousHeight = 0;
    for (let i = 0; i < SCROLL_ROUNDS; i += 1) {
      window.scrollTo(0, document.body.scrollHeight);
      await sleep(WAIT_MS);
      const nextHeight = document.body.scrollHeight;
      if (nextHeight === previousHeight) break;
      previousHeight = nextHeight;
    }
    window.scrollTo(0, 0);
    await sleep(300);
  };

  const run = async () => {
    console.clear();
    console.log("Scrolling page to load more images...");
    await autoScroll();

    const items = collect();
    if (!items.length) {
      console.warn("No downloadable images found. Open the permalink page first, expand comments/replies if needed, then run again.");
      return;
    }

    console.table(items.map(({ userName, machine, fileName, url }) => ({ userName, machine, fileName, url })));
    window.__fbGroupImageItems = items;
    console.log(`Found ${items.length} images. Starting downloads...`);

    let ok = 0;
    let failed = 0;
    for (const item of items) {
      try {
        await downloadBlob(item.url, item.fileName);
        ok += 1;
        await sleep(500);
      } catch (error) {
        failed += 1;
        console.warn("Download failed:", item.fileName, item.url, error);
      }
    }

    console.log(`Done. Success: ${ok}, Failed: ${failed}`);
    console.log("Image metadata is stored in window.__fbGroupImageItems");
  };

  run();
})();
