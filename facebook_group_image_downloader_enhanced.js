(() => {
  const CONFIG = {
    expandRounds: 8,
    expandClicksPerRound: 40,
    scrollWaitMs: 1200,
    clickWaitMs: 700,
    downloadDelayMs: 500,
    maxViewerImages: 120
  };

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

  const EXPAND_PATTERNS = [
    /see more/i,
    /view more/i,
    /more comments/i,
    /more replies/i,
    /view previous comments/i,
    /view previous replies/i,
    /show more/i,
    /replies/i,
    /comments/i
  ];

  const IMAGE_OVERLAY_SELECTORS = [
    '[role="dialog"] img',
    'div[aria-label][role="main"] img',
    'img[data-visualcompletion="media-vc-image"]',
    'img[referrerpolicy]'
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
      const pathname = new URL(url, location.href).pathname;
      const last = pathname.split("/").filter(Boolean).pop() || "image";
      const ext = /\.(jpg|jpeg|png|webp|gif|bmp)$/i.exec(last)?.[0] || ".jpg";
      return ext;
    } catch {
      return ".jpg";
    }
  };

  const visibleText = (el) => (el?.innerText || el?.textContent || "").trim();

  const getMachineModel = (text) => {
    if (!text) return "";
    for (const pattern of MACHINE_PATTERNS) {
      const match = text.match(pattern);
      if (match) return match[0].replace(/\s+/g, " ").trim();
    }
    return "";
  };

  const upgradeImageUrl = (url) => {
    if (!url) return "";
    try {
      const parsed = new URL(url, location.href);
      parsed.searchParams.delete("stp");
      parsed.searchParams.delete("_nc_cat");
      parsed.searchParams.delete("ccb");
      parsed.searchParams.delete("_nc_sid");
      return parsed.toString();
    } catch {
      return url;
    }
  };

  const isVisible = (el) => {
    if (!el || !(el instanceof HTMLElement)) return false;
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
  };

  const isExpandButton = (el) => {
    const text = visibleText(el);
    if (!text || text.length > 120) return false;
    return EXPAND_PATTERNS.some((pattern) => pattern.test(text));
  };

  const collectExpandButtons = () => {
    const nodes = [...document.querySelectorAll('div[role="button"], span[role="button"], a[role="link"], button')];
    return nodes.filter((el) => isVisible(el) && isExpandButton(el));
  };

  const autoExpand = async () => {
    console.log("Auto-expanding comments and replies...");
    for (let round = 0; round < CONFIG.expandRounds; round += 1) {
      let clicked = 0;
      const buttons = collectExpandButtons();
      for (const button of buttons) {
        if (clicked >= CONFIG.expandClicksPerRound) break;
        try {
          button.scrollIntoView({ block: "center" });
          await sleep(120);
          button.click();
          clicked += 1;
          await sleep(CONFIG.clickWaitMs);
        } catch {}
      }

      window.scrollTo(0, document.body.scrollHeight);
      await sleep(CONFIG.scrollWaitMs);
      if (!clicked) break;
    }
    window.scrollTo(0, 0);
    await sleep(300);
  };

  const getCommentContainer = (img) =>
    img.closest('[role="article"]') ||
    img.closest('[role="listitem"]') ||
    img.closest('ul > li') ||
    img.closest('div[data-pagelet]') ||
    img.parentElement;

  const getUserName = (container) => {
    const links = [...container.querySelectorAll('a[role="link"]')];
    const texts = links
      .map((link) => visibleText(link))
      .filter((text) => text && text.length <= 60)
      .filter((text) => !/^(like|reply|share|follow|most relevant|edited)$/i.test(text));
    return texts[0] || "";
  };

  const collectCommentImages = () => {
    const seen = new Set();
    const items = [];
    const images = [...document.images].filter((img) => img.src && img.naturalWidth > 250 && img.naturalHeight > 250);

    for (const img of images) {
      const container = getCommentContainer(img);
      if (!container) continue;

      const text = visibleText(container);
      const userName = sanitize(getUserName(container));
      if (!userName) continue;

      const src = upgradeImageUrl(img.currentSrc || img.src);
      const machine = sanitize(getMachineModel(text));
      const ext = filenameFromUrl(src);
      const baseName = sanitize(machine ? `${userName}+${machine}` : userName);
      const dedupeKey = `${baseName}::${src}`;
      if (!baseName || seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      items.push({
        userName,
        machine,
        commentText: text.slice(0, 500),
        fileName: `${baseName}${ext}`,
        url: src,
        thumbUrl: img.currentSrc || img.src,
        element: img
      });
    }

    return items;
  };

  const getOverlayBestImage = () => {
    const images = IMAGE_OVERLAY_SELECTORS
      .flatMap((selector) => [...document.querySelectorAll(selector)])
      .filter((img) => img instanceof HTMLImageElement)
      .filter((img) => img.currentSrc || img.src)
      .filter((img) => img.naturalWidth > 600 && img.naturalHeight > 600);

    images.sort((a, b) => (b.naturalWidth * b.naturalHeight) - (a.naturalWidth * a.naturalHeight));
    const best = images[0];
    return best ? upgradeImageUrl(best.currentSrc || best.src) : "";
  };

  const closeViewer = async () => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    document.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", bubbles: true }));
    await sleep(500);
  };

  const enrichWithViewerUrls = async (items) => {
    console.log("Trying to capture higher-resolution image URLs from the viewer...");
    const limited = items.slice(0, CONFIG.maxViewerImages);
    for (let i = 0; i < limited.length; i += 1) {
      const item = limited[i];
      try {
        item.element.scrollIntoView({ block: "center" });
        await sleep(200);
        item.element.click();
        await sleep(1400);

        const viewerUrl = getOverlayBestImage();
        if (viewerUrl) {
          item.url = viewerUrl;
          item.fileName = `${sanitize(item.machine ? `${item.userName}+${item.machine}` : item.userName)}${filenameFromUrl(viewerUrl)}`;
        }

        await closeViewer();
      } catch (error) {
        console.warn("Viewer capture failed for", item.fileName, error);
        await closeViewer();
      }
    }
    return items;
  };

  const downloadBlob = async (url, fileName) => {
    const response = await fetch(url, { credentials: "include" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 15000);
  };

  const makeCsv = (items) => {
    const rows = [
      ["userName", "machine", "fileName", "imageUrl", "commentText"],
      ...items.map((item) => [
        item.userName,
        item.machine,
        item.fileName,
        item.url,
        item.commentText.replace(/\s+/g, " ").trim()
      ])
    ];

    return rows
      .map((row) =>
        row
          .map((cell) => `"${String(cell || "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\r\n");
  };

  const downloadCsv = (items) => {
    const csv = makeCsv(items);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "facebook_group_images_manifest.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  };

  const run = async () => {
    console.clear();
    console.log("Step 1/4: expanding more comments and replies...");
    await autoExpand();

    console.log("Step 2/4: collecting visible comment images...");
    const items = collectCommentImages();
    if (!items.length) {
      console.warn("No comment images found. Make sure you are on the Facebook permalink page and comments are visible.");
      return;
    }

    console.log(`Found ${items.length} candidate images.`);
    console.table(items.map(({ userName, machine, fileName, url }) => ({ userName, machine, fileName, url })));

    console.log("Step 3/4: opening image viewer for higher-resolution URLs...");
    await enrichWithViewerUrls(items);

    const finalItems = items.map(({ element, ...rest }) => rest);
    window.__fbGroupImageItems = finalItems;

    console.log("Step 4/4: downloading images and CSV manifest...");
    let success = 0;
    let failed = 0;
    for (const item of finalItems) {
      try {
        await downloadBlob(item.url, item.fileName);
        success += 1;
        await sleep(CONFIG.downloadDelayMs);
      } catch (error) {
        failed += 1;
        console.warn("Download failed:", item.fileName, item.url, error);
      }
    }

    downloadCsv(finalItems);
    console.table(finalItems.map(({ userName, machine, fileName, url }) => ({ userName, machine, fileName, url })));
    console.log(`Done. Success: ${success}, Failed: ${failed}`);
    console.log("Metadata saved in window.__fbGroupImageItems");
  };

  run();
})();
