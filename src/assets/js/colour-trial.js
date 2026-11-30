// Colour trial: the bar at the bottom of every page for trying other brand colours.
// The choice is remembered on this device, and kept in the address (?colour=teal)
// so a link can be shared showing a particular colour. Colours are in colour-trial.css.

const colours = [
  { id: "heather", name: "Heather", accent: "#5b3a6e", ratio: "9.2" },
  { id: "church-blue", name: "Church blue", accent: "#003057", ratio: "13.5" },
  { id: "ocean", name: "Ocean", accent: "#1d5682", ratio: "7.8" },
  { id: "teal", name: "Teal", accent: "#0b5f68", ratio: "7.4" },
  { id: "forest", name: "Forest", accent: "#1f5a3f", ratio: "8.1" },
  { id: "moss", name: "Moss", accent: "#3f5f2c", ratio: "7.3" },
  { id: "burgundy", name: "Burgundy", accent: "#7a2335", ratio: "9.9" },
  { id: "rust", name: "Rust", accent: "#933a1c", ratio: "7.3" },
  { id: "slate", name: "Slate", accent: "#3e4a5c", ratio: "9.0" },
];

function current() {
  return document.documentElement.dataset.theme || "heather";
}

function choose(id) {
  if (id === "heather") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = id;
  try { localStorage.setItem("colour", id); } catch {}
  const url = new URL(location.href);
  url.searchParams.set("colour", id);
  history.replaceState(null, "", url);
  for (const button of document.querySelectorAll(".colour-trial button")) {
    button.setAttribute("aria-pressed", String(button.value === id));
  }
}

const bar = document.createElement("aside");
bar.className = "colour-trial";
bar.setAttribute("aria-label", "Try a colour");
bar.innerHTML = `<p>Try a colour:</p><ul></ul>`;
const list = bar.querySelector("ul");
for (const colour of colours) {
  const item = document.createElement("li");
  const button = document.createElement("button");
  button.type = "button";
  button.value = colour.id;
  button.setAttribute("aria-pressed", String(colour.id === current()));
  button.title = `White text on ${colour.name}: ${colour.ratio}:1`;
  button.innerHTML = `<span class="swatch" style="background:${colour.accent}"></span>${colour.name} <span class="ratio">${colour.ratio}:1</span>`;
  button.addEventListener("click", () => choose(colour.id));
  item.append(button);
  list.append(item);
}
document.body.append(bar);

// Keep ?colour= in the address on every page, so copying any link shares the colour.
if (!new URL(location.href).searchParams.has("colour")) choose(current());
