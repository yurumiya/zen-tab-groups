/* Shared by the browser script and the settings page. */
var groupIconUtils = (() => {
  const maxBytes = 1024 * 1024;
  const maxEdge = 64;
  const pngPrefix = "data:image/png;base64,";
  const pngHeader = "\x89PNG\r\n\x1a\n\0\0\0\rIHDR";

  function validatePNG(value) {
    if (typeof value !== "string" || value.length > 44000 || !value.startsWith(pngPrefix)) {
      return null;
    }
    try {
      const bytes = window.atob(value.slice(pngPrefix.length));
      const withinBound = offset => bytes.slice(offset, offset + 3) === "\0\0\0" &&
        bytes.charCodeAt(offset + 3) > 0 && bytes.charCodeAt(offset + 3) <= maxEdge;
      return bytes.startsWith(pngHeader) && withinBound(16) && withinBound(20) &&
        bytes.endsWith("\0\0\0\0IEND\xaeB`\x82") ? value : null;
    } catch {
      return null;
    }
  }

  function renderPNG(image) {
    const width = image.naturalWidth ?? image.width;
    const height = image.naturalHeight ?? image.height;
    if (!(width > 0 && height > 0)) {
      return null;
    }
    const scale = Math.min(1, maxEdge / width, maxEdge / height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    return validatePNG(canvas.toDataURL("image/png"));
  }

  async function normalizeUpload(file) {
    if (!file.size || file.size > maxBytes) {
      return null;
    }
    const head = String.fromCharCode(...new Uint8Array(await file.slice(0, 16).arrayBuffer()));
    if (!head.startsWith("\x89PNG\r\n\x1a\n") && !head.startsWith("\xff\xd8\xff") &&
        !(head.startsWith("RIFF") && head.slice(8, 12) === "WEBP")) {
      return null;
    }
    const bitmap = await window.createImageBitmap(file);
    try {
      return renderPNG(bitmap);
    } finally {
      bitmap.close();
    }
  }

  async function decodeStoredPNG(value) {
    const png = validatePNG(value);
    if (!png) {
      return null;
    }
    try {
      const bytes = Uint8Array.from(window.atob(png.slice(pngPrefix.length)), c => c.charCodeAt(0));
      const bitmap = await window.createImageBitmap(new window.Blob([bytes], { type: "image/png" }));
      bitmap.close();
      return png;
    } catch {
      return null;
    }
  }

  return { maxBytes, validatePNG, renderPNG, normalizeUpload, decodeStoredPNG };
})();
