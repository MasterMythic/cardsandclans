"use strict";

const form = document.getElementById("pitch-unlock");
const input = document.getElementById("pitch-password");
const button = document.getElementById("pitch-submit");
const statusMessage = document.getElementById("pitch-status");
const encryptedPitch = document.getElementById("pitch-payload").textContent.trim();

async function decryptPitch(password) {
  // The payload contains a 16-byte salt, a 12-byte IV, and AES-GCM ciphertext with its tag.
  const bytes = Uint8Array.from(atob(encryptedPitch), (character) => character.charCodeAt(0));
  const salt = bytes.subarray(0, 16);
  const iv = bytes.subarray(16, 28);
  const passwordBytes = new TextEncoder().encode(password);
  const material = await crypto.subtle.importKey("raw", passwordBytes, "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600_000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"],
  );
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, bytes.subarray(28));
  return new TextDecoder().decode(plaintext);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (button.disabled) return;

  const password = input.value;
  button.disabled = true;
  statusMessage.textContent = "Opening pitch…";
  input.value = "";

  let html;
  try {
    html = await decryptPitch(password);
  } catch (error) {
    statusMessage.textContent = error.name === "OperationError"
      ? "Incorrect password. Please try again."
      : "The pitch could not be opened. Please reload and try again.";
    button.disabled = false;
    input.focus();
    return;
  }

  const pitch = new DOMParser().parseFromString(html, "text/html");
  document.documentElement.replaceWith(document.adoptNode(pitch.documentElement));
  const heading = document.querySelector("h1");
  if (heading) {
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
});

if (globalThis.crypto?.subtle) {
  button.disabled = false;
} else {
  statusMessage.textContent = "Open this HTTPS page in a current browser to view the pitch.";
}
