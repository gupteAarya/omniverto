import { loadSuites } from "./suites";

const params = new URLSearchParams(location.search);
const welcome =
  location.protocol !== "chrome-extension:" &&
  (params.has("welcome") ||
    (["#tools", "#verto", "#chrome", "#suites", "#smart-upload"].includes(
      location.hash,
    ) &&
      !params.has("workspace")) ||
    (!location.hash &&
      !params.has("workspace") &&
      !params.has("tool") &&
      !loadSuites().active));
if (welcome) void import("./Welcome");
else void import("./main");
