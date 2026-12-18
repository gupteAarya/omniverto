const menus = [
  ["sendImage", "Edit image in Omniverto", "image"],
  ["ocr", "Read text from image", "image"],
  ["scan", "Scan QR code", "image"],
  ["textQR", "Make QR from selection", "selection"],
  ["translate", "Translate selection", "selection"],
  ["count", "Count words and characters", "selection"],
  ["plan", "Use as file instructions", "selection"],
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
function verto(items) {
  if (globalThis.closeOmnivertoSearch) {
    globalThis.closeOmnivertoSearch();
    return;
  }
  const host = document.createElement("div");
  const root = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = `
    dialog{box-sizing:border-box;position:fixed;margin:12vh auto auto;width:min(540px,94vw);padding:10px;color:#171820;background:#fafafffa;border:1px solid white;border-radius:24px;box-shadow:0 24px 90px #15192840;font:15px/1.45 system-ui;color-scheme:light}
    dialog::backdrop{background:#17193244;backdrop-filter:blur(4px)}
    header,footer,button{display:flex;align-items:center;gap:10px}
    header{padding:8px 10px 15px;border-bottom:1px solid #dddfea}
    b{background:#ffeb55;border-radius:9px;padding:4px 8px}
    input{min-width:0;flex:1;border:0;background:none;outline:none;font:inherit;font-size:17px;color:inherit}
    main{max-height:54vh;overflow:auto;padding:6px 0}
    button{width:100%;font:inherit;color:inherit;text-align:left;justify-content:space-between;border:0;background:none;padding:11px;border-radius:12px;cursor:pointer}
    button[aria-selected=true]{background:#ffef80}
    button:hover{box-shadow:inset 0 0 0 1px #2224}
    small,footer{color:#555761;font-size:12px}
    footer{padding:8px 10px 4px}
    @media(prefers-reduced-motion:no-preference){dialog{animation:appear .17s ease-out}@keyframes appear{from{opacity:0;transform:translateY(-6px)}}}
  `;
  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-label", "Omniverto Verto");
  const header = document.createElement("header"),
    mark = document.createElement("b"),
    input = document.createElement("input"),
    list = document.createElement("main"),
    footer = document.createElement("footer");
  mark.textContent = "Verto";
  input.placeholder = "Find a tool…";
  input.setAttribute("aria-label", "Find a tool");
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-expanded", "true");
  input.setAttribute("aria-controls", "results");
  list.id = "results";
  list.setAttribute("role", "listbox");
  footer.textContent =
    "↑ ↓  Navigate     ·     Enter  Open     ·     Esc  Close";
  header.append(mark, input);
  dialog.append(header, list, footer);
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
  function render() {
    list.replaceChildren();
    index = 0;
    input.removeAttribute("aria-activedescendant");
    const words = input.value.trim().toLowerCase().split(/\s+/);
    for (const [id, label, group] of items) {
      if (!words.every((w) => (label + " " + group).toLowerCase().includes(w)))
        continue;
      const row = document.createElement("button"),
        tag = document.createElement("small");
      row.id = "option-" + list.children.length;
      row.setAttribute("role", "option");
      row.tabIndex = -1;
      tag.textContent = group;
      row.append(label, tag);
      row.onclick = () => {
        chrome.runtime.sendMessage({ action: "launch", id, group });
        globalThis.closeOmnivertoSearch();
      };
      list.append(row);
    }
    if (!list.children.length) list.textContent = "No matching tools";
    highlight(0);
  }
  input.oninput = render;
  dialog.onkeydown = (e) => {
    e.stopPropagation();
    if (e.isComposing) return;
    if (e.key === "Enter") list.children[index]?.click();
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
  const items = await fetch(chrome.runtime.getURL("verto.json")).then((r) =>
    r.json(),
  );
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: verto,
    args: [items],
  });
}
chrome.runtime.onMessage.addListener((msg, sender, respond) => {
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
