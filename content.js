(() => {
  // Guardian AI content script (client-side DOM redaction).
  // Note: This is a lightweight keyword-based fallback. It does NOT call the LLM,
  // because shipping API keys to arbitrary webpages is unsafe.

  const DEFAULTS = {
    enabled: true,
    mode: "hide", // "hide" | "blur"
    placeholder: "[Message hidden by Guardian AI]",
    // Keep this list small + high-signal to avoid false positives.
    phrases: [
      "kill yourself",
      "kys",
      "go die",
      "i will kill you",
      "i'm going to kill you",
      "die in a fire",
    ],
  };

  /** @type {typeof DEFAULTS} */
  let config = { ...DEFAULTS };

  function normalizeText(text) {
    return (text || "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function isEditable(node) {
    const el = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
    if (!el) return false;
    if (el.isContentEditable) return true;
    const tag = el.tagName?.toLowerCase();
    return tag === "input" || tag === "textarea";
  }

  function shouldSkipTextNode(textNode) {
    if (!textNode || textNode.nodeType !== Node.TEXT_NODE) return true;
    const parent = textNode.parentElement;
    if (!parent) return true;
    const tag = parent.tagName?.toLowerCase();
    if (tag === "script" || tag === "style" || tag === "noscript") return true;
    if (isEditable(textNode)) return true;
    const raw = textNode.textContent || "";
    if (raw.trim().length < 4) return true;
    // Avoid repeatedly rewriting our own placeholder.
    if (raw.includes(DEFAULTS.placeholder)) return true;
    return false;
  }

  function matchesHarmfulPhrase(text) {
    const normalized = normalizeText(text);
    if (!normalized) return false;

    // Quick phrase contains check (high-signal phrases only).
    for (const phrase of config.phrases) {
      if (!phrase) continue;
      if (normalized.includes(phrase)) return true;
    }
    return false;
  }

  function redactTextNode(textNode) {
    if (shouldSkipTextNode(textNode)) return;
    if (!config.enabled) return;

    const original = textNode.textContent || "";
    if (!matchesHarmfulPhrase(original)) return;

    const parent = textNode.parentElement;
    if (!parent) return;

    // Mark to prevent loops.
    parent.setAttribute("data-guardian-redacted", "true");

    if (config.mode === "blur") {
      parent.style.filter = "blur(6px)";
      parent.style.userSelect = "none";
      parent.title = "Hidden by Guardian AI";
      return;
    }

    // Default: replace just the text node content.
    textNode.textContent = config.placeholder;
  }

  function scanSubtree(root) {
    if (!root || !config.enabled) return;
    const walker = document.createTreeWalker(
      root,
      NodeFilter.SHOW_TEXT,
      null
    );
    let node;
    while ((node = walker.nextNode())) {
      redactTextNode(node);
    }
  }

  function onMutations(mutations) {
    for (const mutation of mutations) {
      for (const added of mutation.addedNodes || []) {
        if (!added) continue;
        if (added.nodeType === Node.TEXT_NODE) {
          redactTextNode(added);
        } else if (added.nodeType === Node.ELEMENT_NODE) {
          scanSubtree(added);
        }
      }
    }
  }

  function start() {
    // Initial scan.
    scanSubtree(document.body);

    // Watch for new messages.
    const observer = new MutationObserver(onMutations);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
  }

  function loadConfig() {
    try {
      chrome.storage.sync.get(DEFAULTS, (items) => {
        config = { ...DEFAULTS, ...(items || {}) };
        start();
      });
    } catch {
      // If chrome.storage isn't available for any reason, still run with defaults.
      config = { ...DEFAULTS };
      start();
    }
  }

  // Support live updates.
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "sync") return;
      let touched = false;
      for (const key of Object.keys(changes)) {
        if (key in DEFAULTS) touched = true;
      }
      if (!touched) return;
      chrome.storage.sync.get(DEFAULTS, (items) => {
        config = { ...DEFAULTS, ...(items || {}) };
        // Re-scan with new config.
        scanSubtree(document.body);
      });
    });
  } catch {
    // ignore
  }

  console.log("Guardian AI content script loaded");
  loadConfig();
})();