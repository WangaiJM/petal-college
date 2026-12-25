// Client-side deterrents against casual copying and inspecting.
// Note: these only discourage casual users; anything sent to a browser
// can still be viewed by a determined person (e.g. disabling JavaScript).

// The portal and its login pages are left alone: staff need to copy, print and save there.
export const isPublicPage = (path: string) => !/^\/(login|forgot-password|reset-password|portal)(\/|$)/.test(path);

const isEditable = (el: EventTarget | null) =>
  el instanceof Element &&
  !!el.closest("input, textarea, [contenteditable='true']");

export function enableProtection() {
  // Only protect the production build so development tools keep working.
  if (import.meta.env.DEV) return;

  // Checked on every event, because moving to the portal doesn't reload the page.
  const isProtected = () => isPublicPage(window.location.pathname);

  // Block the right-click menu.
  document.addEventListener("contextmenu", (e) => {
    if (isProtected()) e.preventDefault();
  });

  // Block copy, cut, text selection and image dragging, except inside form fields.
  ["copy", "cut", "selectstart", "dragstart"].forEach((type) =>
    document.addEventListener(type, (e) => {
      if (isProtected() && !isEditable(e.target)) e.preventDefault();
    })
  );

  // Block common shortcuts for dev tools, view source, save, print and copy.
  document.addEventListener("keydown", (e) => {
    if (!isProtected()) return;
    const key = e.key.toLowerCase();
    const ctrl = e.ctrlKey || e.metaKey;

    const blocked =
      key === "f12" ||
      (ctrl && e.shiftKey && ["i", "j", "c", "k"].includes(key)) || // dev tools
      (e.metaKey && e.altKey && ["i", "j", "c", "u"].includes(key)) || // macOS dev tools/source
      (ctrl && ["u", "s", "p"].includes(key)) || // view source, save, print
      (ctrl && ["c", "x", "a"].includes(key) && !isEditable(e.target)); // copy/cut/select all

    if (blocked) {
      e.preventDefault();
      e.stopPropagation();
    }
  });
}
