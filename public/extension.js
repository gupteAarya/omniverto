const menus = [
  ["sendImage", "Edit image in Omniverto", "image"],
  ["ocr", "Read text from image", "image"],
  ["scan", "Scan QR code", "image"],
  ["textQR", "Make QR from selection", "selection"],
  ["translate", "Translate selection", "selection"],
  ["count", "Count words and characters", "selection"],
  ["plan", "Send selection to Verto", "selection"],
  ["smart", "Smart Upload", "page"],
  ["pageQR", "Make page QR", "page"],
  ["full", "Capture full page", "page"],
];
async function installMenus() {
  registerClicks();
  await chrome.contextMenus.removeAll();
  for (const [id, title, context] of menus)
    chrome.contextMenus.create({
      id,
      title,
      contexts: [context],
      documentUrlPatterns: ["http://*/*", "https://*/*"],
    });
}
chrome.permissions.onAdded.addListener((p) => {
  if (p.permissions.includes("contextMenus")) installMenus();
});
chrome.runtime.onInstalled.addListener(async () => {
  if (await chrome.permissions.contains({ permissions: ["contextMenus"] }))
    await installMenus();
});
function openPanel(tab, tool, info) {
  if (!tab) return;
  chrome.sidePanel.open({ windowId: tab.windowId });
  if (tool)
    chrome.storage.session.set({
      ["request-" + tab.windowId]: {
        tool,
        tabId: tab.id,
        text: info?.selectionText,
        src: info?.srcUrl,
        time: Date.now(),
      },
    });
}
chrome.action.onClicked.addListener((tab) => openPanel(tab));
chrome.commands.onCommand.addListener((command, tab) => {
  if (command === "verto" && tab)
    void showVerto(tab).catch(() => openPanel(tab));
  if (command.startsWith("quick-")) openPanel(tab, command);
});
function onMenu(info, tab) {
  openPanel(tab, info.menuItemId, info);
}
function registerClicks() {
  const clicks = chrome.contextMenus?.onClicked;
  if (clicks && !clicks.hasListener(onMenu)) clicks.addListener(onMenu);
}
registerClicks();

// Sent to the active tab in Chrome's isolated world. No page scripts or remote assets.
function verto(items, suite) {
  if (globalThis.closeOmnivertoSearch) {
    globalThis.closeOmnivertoSearch();
    return;
  }
  const host = document.createElement("div");
  const root = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = `
    *{box-sizing:border-box}
    dialog{position:fixed;margin:10vh auto auto;width:min(590px,94vw);padding:16px;color:#1d1d1f;background:#f5f5f7f5;border:1px solid #ffffffd9;border-radius:24px;box-shadow:0 20px 70px #15192838;backdrop-filter:blur(20px) saturate(125%);font:15px/1.45 system-ui;color-scheme:light}
    dialog::backdrop{background:#17193244;backdrop-filter:blur(5px)}
    header,section,footer,button{display:flex;align-items:center;gap:10px}
    header{padding:2px 6px 12px}
    b{font-size:23px;font-weight:800;letter-spacing:-1px;box-shadow:inset 0 -9px #ffeb55}
    header small{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-weight:600;color:var(--focus)}
    section{padding:12px 15px;background:white;border-radius:999px;border:1px solid #15162714}
    section:focus-within{border-color:var(--focus);box-shadow:0 0 0 3px var(--accent)}
    section:before{content:"↗";font:600 20px system-ui;color:var(--focus)}
    input{min-width:0;flex:1;border:0;background:none;outline:none;font:inherit;font-size:16px;color:inherit}
    main{max-height:52dvh;overflow:auto;padding:4px 3px;scrollbar-width:thin;scrollbar-color:var(--accent) transparent}
    button{width:100%;font:inherit;font-weight:600;color:inherit;text-align:left;border:0;background:none;padding:8px 10px;border-radius:12px;cursor:pointer}
    header button{margin-left:auto;width:30px;height:30px;background:#ffffffac;justify-content:center;font-size:19px;border-radius:50%}
    button[aria-selected=true]{background:color-mix(in srgb,var(--accent) 62%,white)}
    button:hover{box-shadow:inset 0 0 0 1px var(--focus)}
    button img{width:34px;height:34px;padding:7px;border-radius:10px}
    button small{margin-left:auto}
    main button[aria-selected=true] small:after{content:" ↵";font-size:15px;margin-left:6px}
    main button:not([aria-selected=true]) small{color:#6b6b76}
    main button.break{margin-top:26px;position:relative}
    main button.break:before{content:"All tools";position:absolute;top:-21px;left:8px;right:8px;color:#52525d;font:600 12px system-ui}
    h2{font:650 12px system-ui;margin:15px 10px 7px;color:#525667}
    small,footer{color:#505461;font-size:12px}
    footer{padding:10px 10px 1px;border-top:1px solid #14192b12;justify-content:space-between}
    @media(max-height:420px){dialog{margin-top:2vh}main{max-height:40dvh}footer{display:none}}
    @media(prefers-reduced-motion:no-preference){dialog{animation:appear .17s ease-out}@keyframes appear{from{opacity:0;transform:translateY(-6px)}}}
  `;
  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-label", "Verto");
  dialog.style.setProperty("--accent", suite.accent);
  dialog.style.setProperty("--focus", suite.focus);
  const suiteLabel = document.createElement("small"),
    close = document.createElement("button"),
    search = document.createElement("section"),
    title = document.createElement("h2");
  suiteLabel.textContent = suite.name;
  close.textContent = "×";
  close.setAttribute("aria-label", "Close Verto");
  close.onclick = () => globalThis.closeOmnivertoSearch();
  const header = document.createElement("header"),
    mark = document.createElement("b"),
    input = document.createElement("input"),
    list = document.createElement("main"),
    footer = document.createElement("footer");
  mark.textContent = "Verto";
  input.placeholder = "Describe a task or find a tool…";
  input.maxLength = 2000;
  input.setAttribute("aria-label", "Ask Verto or find a tool");
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-expanded", "true");
  input.setAttribute("aria-controls", "results");
  list.id = "results";
  list.setAttribute("role", "listbox");

  header.append(mark, suiteLabel, close);
  search.append(input);
  dialog.append(header, search, title, list, footer);
  root.append(style, dialog);
  document.documentElement.append(host);
  globalThis.closeOmnivertoSearch = () => {
    dialog.close();
    host.remove();
    delete globalThis.closeOmnivertoSearch;
  };
  dialog.oncancel = globalThis.closeOmnivertoSearch;
  dialog.onclick = (e) => {
    if (e.target === dialog && !dialog.matches(":hover"))
      globalThis.closeOmnivertoSearch();
  };
  let index = 0;
  function highlight(next) {
    if (!list.children.length) return;
    list.children[index].setAttribute("aria-selected", "false");
    index = (next + list.children.length) % list.children.length;
    const active = list.children[index];
    active.setAttribute("aria-selected", "true");
    input.setAttribute("aria-activedescendant", active.id);
    active.scrollIntoView({ block: "nearest" });
  }
  const shortcuts = [
    ["Form", "smart"],
    ...(suite.quick || []).map((id) => ["File", id]),
    ...(suite.browser || []).map((id) => ["Browser", id]),
  ]
    .map(([type, id]) =>
      items.find((item) => item[0] === id && item[2] === type),
    )
    .filter(Boolean);
  const ordered = [...new Set([...shortcuts, ...items])];
  function render() {
    list.replaceChildren();
    index = 0;
    input.removeAttribute("aria-activedescendant");
    const prompt = input.value.trim();
    const query = prompt.toLowerCase(),
      words = query.split(/\s+/);
    const matches = ordered.filter(
      ([, label, group]) =>
        group !== "Plan" &&
        words.every((w) => (label + " " + group).toLowerCase().includes(w)),
    );
    const plan = items.find(([, , group]) => group === "Plan");
    if (prompt) {
      const exact = matches.findIndex(
        ([, label]) => label.toLowerCase() === query,
      );
      if (exact >= 0) matches.unshift(...matches.splice(exact, 1));
      matches.splice(
        exact >= 0 || (matches.length && words.length === 1) ? 1 : 0,
        0,
        plan,
      );
    }
    title.textContent = prompt ? "Actions" : "Quick access";
    footer.textContent = prompt
      ? "↑ ↓ Navigate   ·   Enter to open   ·   Esc to close"
      : "Try “Resize to 800px, convert to JPG and zip”";
    for (const [id, label, group, icon, tint] of matches) {
      const row = document.createElement("button"),
        tag = document.createElement("small"),
        image = document.createElement("img");
      image.alt = "";
      image.src = icon;
      image.style.background = [
        "var(--accent)",
        "#dceaff",
        "#eee4ff",
        "#ffead4",
        "#d6f6e4",
        "#ffe0e7",
        "#cff5f5",
      ][tint];
      if (!prompt && list.children.length === shortcuts.length)
        row.className = "break";
      row.id = "option-" + list.children.length;
      row.setAttribute("role", "option");
      row.tabIndex = -1;
      tag.textContent = group === "Plan" ? "Review ↗" : group;
      row.append(image, label, tag);
      row.onclick = () => {
        chrome.runtime.sendMessage(
          group === "Plan"
            ? { action: "askVerto", prompt }
            : { action: "launch", id, group },
        );
        globalThis.closeOmnivertoSearch();
      };
      list.append(row);
    }
    highlight(0);
  }
  input.oninput = render;
  dialog.onkeydown = (e) => {
    e.stopPropagation();
    if (e.isComposing || e.target !== input) return;
    if (e.key === "Enter") {
      e.preventDefault();
      list.children[index]?.click();
    }
    if (["ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      highlight(index + (e.key === "ArrowUp" ? -1 : 1));
    }
  };
  dialog.showModal();
  input.focus();
  render();
}

async function showVerto(tab) {
  let items = await fetch(chrome.runtime.getURL("verto.json")).then((r) =>
    r.json(),
  );
  const { vertoSuite } = await chrome.storage.local.get("vertoSuite");
  if (vertoSuite) {
    const key = "browser-tools." + vertoSuite.id;
    const prefs = (await chrome.storage.local.get(key))[key];
    vertoSuite.browser = Array.isArray(prefs) ? prefs : prefs?.quick;
    if (prefs?.hidden?.length)
      items = items.filter(
        ([id, , group]) => group !== "Browser" || !prefs.hidden.includes(id),
      );
  }
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: verto,
    args: [
      items,
      vertoSuite ?? { name: "General", accent: "#ffeb55", focus: "#745c00" },
    ],
  });
}
// Keep user text out of the URL and browsing history.
async function askVerto(prompt) {
  const id = crypto.randomUUID(),
    key = "verto-" + id;
  await chrome.storage.session.set({ [key]: { prompt, created: Date.now() } });
  try {
    await chrome.tabs.create({
      url: chrome.runtime.getURL("index.html?verto=" + id),
    });
  } catch (error) {
    await chrome.storage.session.remove(key);
    throw error;
  }
}
chrome.runtime.onMessage.addListener((msg, sender, respond) => {
  if (
    msg.action === "askVerto" &&
    (sender.tab || sender.url === chrome.runtime.getURL("panel.html")) &&
    typeof msg.prompt === "string" &&
    msg.prompt.trim() &&
    msg.prompt.length <= 2000
  ) {
    void askVerto(msg.prompt).then(
      () => respond({}),
      () => respond({ error: "Could not open Verto. Try again." }),
    );
    return true;
  }
  if (msg.action === "launch" && sender.tab) {
    if (msg.group === "File")
      chrome.tabs.create({
        url: chrome.runtime.getURL(
          "index.html?tool=" + encodeURIComponent(msg.id),
        ),
      });
    else openPanel(sender.tab, msg.id);
  }
  if (msg.action === "verto") {
    chrome.tabs
      .query({ active: true, currentWindow: true })
      .then(([tab]) => showVerto(tab))
      .then(
        () => respond({}),
        () =>
          respond({
            error:
              "Click the Omniverto toolbar icon on a regular webpage to use Verto.",
          }),
      );
    return true;
  }
});
