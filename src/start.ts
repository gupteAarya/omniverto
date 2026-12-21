import { loadSuites } from "./suites";
import { toolRoute } from "./tool-routes";
import { hasStartPagePreference } from "./preferences";

const route = toolRoute(location.pathname);
const params = new URLSearchParams(location.search);
const welcome =
  !route &&
  location.protocol !== "chrome-extension:" &&
  (params.has("welcome") ||
    (["#tools", "#verto", "#chrome", "#suites", "#smart-upload"].includes(
      location.hash,
    ) &&
      !params.has("workspace")) ||
    (!location.hash &&
      !params.has("workspace") &&
      !params.has("tool") &&
      !loadSuites().active &&
      !hasStartPagePreference()));
if (welcome) void import("./Welcome");
else {
  // Keep asset and link resolution fixed when the editor changes the URL.
  if (location.protocol !== "chrome-extension:") {
    const base =
      document.querySelector("base") ?? document.createElement("base");
    base.href = new URL(route?.root ?? "./", location.href).href;
    document.head.prepend(base);
  }
  void import("./main");
}
