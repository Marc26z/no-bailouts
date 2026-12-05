"use strict";

document.documentElement.classList.add("js");

const GENESIS_HEX = "04ffff001d0104455468652054696d65732030332f4a616e2f32303039204368616e63656c6c6f72206f6e206272696e6b206f66207365636f6e64206261696c6f757420666f722062616e6b73";
const GENESIS_MESSAGE = "The Times 03/Jan/2009 Chancellor on brink of second bailout for banks";
const TERMINAL_COMMAND = "echo '5468652054696d65732030332f4a616e2f32303039204368616e63656c6c6f72206f6e206272696e6b206f66207365636f6e64206261696c6f757420666f722062616e6b73' | xxd -r -p";
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const form = document.querySelector("#decoder-form");
const hexInput = document.querySelector("#hex-input");
const byteCount = document.querySelector("#byte-count");
const errorMessage = document.querySelector("#decoder-error");
const decodeButton = document.querySelector("#decode-button");
const resetButton = document.querySelector("#reset-button");
const visualization = document.querySelector("#hex-visualization");
const pushTabs = document.querySelector(".push-tabs");
const pushDetail = document.querySelector("#push-detail");
const decodedMessage = document.querySelector("#decoded-message");
const hexStream = document.querySelector("#hex-stream");
const decodeAnnouncement = document.querySelector("#decode-announcement");
const outputStatus = document.querySelector("#output-status");
const textByteCount = document.querySelector("#text-byte-count");
const messageSource = document.querySelector(".message-source span:last-child");
const toast = document.querySelector("#toast");

let currentPushes = [];
let currentMessage = "";
let selectedPush = 2;
let animationRun = 0;
let toastTimer;

function normalizeHex(value) {
  return value.trim().replace(/^0x/i, "").replace(/\s/g, "").toLowerCase();
}

function bytesToHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function parseScript(value) {
  const hex = normalizeHex(value);

  if (!hex) throw new Error("Paste some scriptSig hex first, or restore the Genesis example.");
  if (!/^[0-9a-f]+$/i.test(hex)) throw new Error("Hex can contain only the numbers 0–9 and letters a–f. Remove any other characters.");
  if (hex.length % 2 !== 0) throw new Error("A complete byte needs two hex characters. Your input has one character left over.");

  const bytes = new Uint8Array(hex.match(/.{2}/g).map((pair) => parseInt(pair, 16)));
  const pushes = [];
  let cursor = 0;

  while (cursor < bytes.length) {
    const start = cursor;
    const opcode = bytes[cursor++];
    let length;
    let opcodeLength = 1;

    if (opcode >= 1 && opcode <= 75) {
      length = opcode;
    } else if (opcode === 0x4c || opcode === 0x4d || opcode === 0x4e) {
      const lengthBytes = opcode === 0x4c ? 1 : opcode === 0x4d ? 2 : 4;
      if (cursor + lengthBytes > bytes.length) throw new Error(`Opcode ${opcode.toString(16)} is missing its data-length field.`);
      length = 0;
      for (let index = 0; index < lengthBytes; index += 1) {
        length += bytes[cursor + index] * (2 ** (8 * index));
      }
      cursor += lengthBytes;
      opcodeLength += lengthBytes;
    } else if (opcode === 0) {
      length = 0;
    } else {
      throw new Error(`Opcode 0x${opcode.toString(16).padStart(2, "0")} at byte ${start + 1} is not a direct data push. This reader supports OP_0 through OP_PUSHDATA4.`);
    }

    const dataStart = cursor;
    const end = dataStart + length;
    if (end > bytes.length) {
      throw new Error(`Push at byte ${start + 1} asks for ${length} data byte${length === 1 ? "" : "s"}, but only ${bytes.length - dataStart} remain.`);
    }

    const data = bytes.slice(dataStart, end);
    const isText = data.length > 0 && Array.from(data).every((byte) => byte === 9 || byte === 10 || byte === 13 || (byte >= 32 && byte <= 126));
    const text = isText ? Array.from(data, (byte) => String.fromCharCode(byte)).join("") : "";

    pushes.push({
      start,
      dataStart,
      end,
      opcode,
      opcodeHex: bytesToHex(bytes.slice(start, dataStart)),
      opcodeLength,
      length,
      data,
      dataHex: bytesToHex(data),
      isText,
      text
    });
    cursor = end;
  }

  return { hex, pushes };
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderVisualization(pushes) {
  visualization.replaceChildren();
  visualization.classList.remove("stale");

  pushes.forEach((push, index) => {
    const button = element("button", "hex-group");
    button.type = "button";
    button.dataset.push = String(index);
    button.setAttribute("aria-label", `Inspect push ${index + 1}: ${push.length} data bytes`);
    button.append(element("span", "opcode", push.opcodeHex));
    button.append(element("span", "payload", push.dataHex));
    button.addEventListener("click", () => selectPush(index));
    visualization.append(button);
  });
}

function shortData(push) {
  if (!push.length) return "empty";
  const pairs = push.dataHex.match(/.{1,2}/g) || [];
  return pairs.slice(0, 4).join(" ") + (pairs.length > 4 ? " …" : "");
}

function pushName(push, index, isGenesis) {
  if (isGenesis && index === 0) return "The mining difficulty";
  if (isGenesis && index === 1) return "A one-byte value";
  if (isGenesis && index === 2) return "The newspaper headline";
  return push.isText ? "Printable ASCII data" : "Binary data";
}

function renderPushCards(pushes, isGenesis) {
  pushTabs.replaceChildren();
  const colors = ["push-blue", "push-purple", "push-orange"];

  pushes.forEach((push, index) => {
    const button = element("button", `push-card ${colors[index % colors.length]}`);
    button.type = "button";
    button.dataset.push = String(index);
    button.setAttribute("aria-pressed", "false");

    const number = element("span", "push-number", `PUSH ${String(index + 1).padStart(2, "0")}${isGenesis && index === 2 ? " · THE MESSAGE" : ""}`);
    const opcode = element("span", "push-opcode", push.opcodeHex || "00");
    opcode.append(element("small", "", `→ ${push.length} byte${push.length === 1 ? "" : "s"}`));
    button.append(number, opcode, element("span", "push-data", shortData(push)), element("span", "push-label", pushName(push, index, isGenesis)));
    button.addEventListener("click", () => selectPush(index));
    pushTabs.append(button);
  });
}

function detailCopy(push, index, isGenesis) {
  if (isGenesis && index === 0) {
    return {
      title: "ffff001d is the mining target, written little-endian.",
      body: "The first 04 tells Bitcoin to push four bytes. Reversing their byte order gives 0x1d00ffff—the nBits value also found in the Genesis block header. It is metadata, not part of the headline."
    };
  }
  if (isGenesis && index === 1) {
    return {
      title: "One byte, no hidden letters.",
      body: "The opcode 01 asks for one byte, and its payload is 04. This small value sits between the difficulty field and the headline. With both length opcodes included, the first two pushes occupy seven bytes."
    };
  }
  if (isGenesis && index === 2) {
    return {
      title: "0x45 is not the letter “E” here. It is an instruction.",
      body: "Hex 45 equals decimal 69: (4 × 16) + 5 = 69. So this opcode says, “push the next 69 bytes onto the stack.” Those bytes are the headline."
    };
  }

  return {
    title: `${push.opcodeHex || "00"} describes a ${push.length}-byte data push.`,
    body: push.isText
      ? "Every payload byte is printable ASCII. Read each pair of hex characters as one byte, then map that byte to its ASCII character."
      : "This payload contains bytes outside the printable ASCII range, so it is shown as hex rather than forced into text."
  };
}

function selectPush(index) {
  const push = currentPushes[index];
  if (!push) return;
  selectedPush = index;
  const isGenesis = normalizeHex(hexInput.value) === GENESIS_HEX;
  const copy = detailCopy(push, index, isGenesis);

  document.querySelectorAll("[data-push]").forEach((node) => {
    const active = Number(node.dataset.push) === index;
    node.classList.toggle("active", active);
    if (node.classList.contains("push-card")) node.setAttribute("aria-pressed", String(active));
  });

  pushDetail.replaceChildren();
  pushDetail.append(element("div", "push-detail-icon", push.opcodeHex.slice(0, 2) || "00"));
  const explanation = element("div");
  const title = element("strong");
  const titleParts = copy.title.split(/(ffff001d|0x45|0x1d00ffff)/g);
  titleParts.forEach((part) => {
    if (["ffff001d", "0x45", "0x1d00ffff"].includes(part)) title.append(element("span", "mono", part));
    else title.append(document.createTextNode(part));
  });
  const body = element("p", "", copy.body);
  explanation.append(title, body);
  pushDetail.append(explanation);

  const example = element("div", "ascii-example");
  if (push.isText && push.length >= 3) {
    const chars = Array.from(push.data.slice(0, 3));
    example.setAttribute("aria-label", `Hexadecimal ${bytesToHex(chars)} becomes ASCII ${push.text.slice(0, 3)}`);
    example.append(
      element("span", "", chars.map((byte) => byte.toString(16).padStart(2, "0")).join("  ")),
      element("span", "ascii-arrow", "↓   ↓   ↓"),
      element("strong", "", chars.map((byte) => String.fromCharCode(byte)).join("   "))
    );
  } else {
    example.setAttribute("aria-label", "This segment is binary data, not printable ASCII");
    example.append(element("span", "", push.dataHex.slice(0, 12) || "empty"), element("span", "ascii-arrow", "↓"), element("strong", "", "BINARY"));
  }
  pushDetail.append(example);
}

function showError(message) {
  errorMessage.textContent = message;
  errorMessage.hidden = false;
  hexInput.classList.add("invalid");
  hexInput.setAttribute("aria-invalid", "true");
  outputStatus.innerHTML = "<i></i> CHECK INPUT";
  decodedMessage.className = "decoded-message placeholder";
  decodedMessage.textContent = "The decoder could not read this script. Fix the highlighted input and try again.";
  textByteCount.textContent = "—";
  messageSource.textContent = "Decoder stopped · check input";
  hexStream.className = "hex-stream";
  hexStream.replaceChildren();
  decodeAnnouncement.textContent = "";
  currentMessage = "";
}

function clearError() {
  errorMessage.hidden = true;
  errorMessage.textContent = "";
  hexInput.classList.remove("invalid");
  hexInput.removeAttribute("aria-invalid");
}

function updateByteCount() {
  const value = normalizeHex(hexInput.value);
  byteCount.textContent = `${Math.floor(value.length / 2)}${value.length % 2 ? "½" : ""} BYTE${value.length === 2 ? "" : "S"}`;
}

function textByteTotal() {
  return currentPushes.filter((push) => push.isText).reduce((sum, push) => sum + push.length, 0);
}

function setIdle(isGenesis) {
  const textBytes = textByteTotal();
  hexStream.className = "hex-stream";
  hexStream.replaceChildren();
  decodedMessage.className = "decoded-message placeholder";
  decodedMessage.textContent = "Awaiting scriptSig…\nPress “Decode message” to reveal printable text.";
  outputStatus.innerHTML = "<i></i> STANDBY";
  textByteCount.textContent = `${textBytes} text byte${textBytes === 1 ? "" : "s"} detected`;
  messageSource.textContent = isGenesis ? "Genesis script loaded · ready" : "Script parsed · ready to decode";
  decodeAnnouncement.textContent = "";
  currentMessage = "";
}

function setMessage(message, isGenesis) {
  const textBytes = textByteTotal();
  hexStream.classList.add("complete");
  decodedMessage.className = `decoded-message${message ? " complete" : " placeholder"}`;
  decodedMessage.textContent = message || "No printable ASCII data pushes found in this script.";
  currentMessage = message;
  textByteCount.textContent = `${textBytes} text byte${textBytes === 1 ? "" : "s"}`;
  outputStatus.innerHTML = `<i></i> ${message ? "ASCII TEXT" : "NO TEXT FOUND"}`;
  messageSource.textContent = isGenesis ? "The Times · 03 January 2009" : "Printable data pushes · decoded locally";
  decodeAnnouncement.textContent = message ? `Decoded message: ${message}` : "No printable ASCII text found.";
}

function wait(duration) {
  return new Promise((resolve) => setTimeout(resolve, duration));
}

async function morphMessage(message, run) {
  if (reducedMotion.matches) return true;

  const characters = Array.from(message);
  const tokens = [];
  const hexPairs = [];
  decodedMessage.className = "decoded-message";
  decodedMessage.replaceChildren();
  hexStream.className = "hex-stream visible";
  hexStream.replaceChildren();

  characters.forEach((character) => {
    const pair = character.codePointAt(0).toString(16).padStart(2, "0");
    const token = element("span", "morph-token", pair);
    const hexPair = element("span", "hex-byte", `${pair} `);
    token.setAttribute("aria-hidden", "true");
    decodedMessage.append(token);
    hexStream.append(hexPair);
    tokens.push(token);
    hexPairs.push(hexPair);
  });

  outputStatus.innerHTML = `<i></i> MAPPING 0/${characters.length}`;
  await wait(180);

  for (let index = 0; index < characters.length; index += 1) {
    if (run !== animationRun) return false;
    const character = characters[index];
    tokens[index].classList.add("active");
    hexPairs[index].classList.add("active");
    outputStatus.innerHTML = `<i></i> DECODING ${index + 1}/${characters.length}`;
    await wait(28);
    if (run !== animationRun) return false;

    tokens[index].textContent = character === " " ? "\u00a0" : character === "\n" ? "⏎" : character;
    tokens[index].classList.remove("active");
    tokens[index].classList.add("resolved");
    hexPairs[index].classList.remove("active");
    hexPairs[index].classList.add("consumed");
    await wait(7);
  }

  return run === animationRun;
}

async function runDecoder(animate = false) {
  clearError();
  const run = ++animationRun;

  try {
    const { hex, pushes } = parseScript(hexInput.value);
    currentPushes = pushes;
    const isGenesis = hex === GENESIS_HEX;
    const textPushes = pushes.filter((push) => push.isText);
    const message = textPushes.map((push) => push.text).join("\n");

    renderVisualization(pushes);
    renderPushCards(pushes, isGenesis);
    selectPush(isGenesis ? 2 : Math.max(0, pushes.findIndex((push) => push.isText)));
    hexInput.value = hex;

    if (animate && message) {
      currentMessage = "";
      decodeAnnouncement.textContent = "";
      textByteCount.textContent = `${textPushes.reduce((sum, push) => sum + push.length, 0)} bytes queued`;
      messageSource.textContent = "Mapping hexadecimal pairs to ASCII…";
      decodeButton.classList.add("loading");
      decodeButton.querySelector("span").textContent = "Decoding…";
      const completed = await morphMessage(message, run);
      if (run === animationRun && completed) {
        setMessage(message, isGenesis);
        decodeButton.classList.remove("loading");
        decodeButton.querySelector("span").textContent = "Decode again";
      }
    } else if (message) {
      setIdle(isGenesis);
      decodeButton.querySelector("span").textContent = "Decode message";
    } else {
      setMessage("", isGenesis);
      decodeButton.querySelector("span").textContent = "Decode message";
    }
  } catch (error) {
    decodeButton.classList.remove("loading");
    decodeButton.querySelector("span").textContent = "Try decoding again";
    showError(error.message);
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  runDecoder(true);
});

hexInput.addEventListener("input", () => {
  animationRun += 1;
  clearError();
  updateByteCount();
  decodeButton.classList.remove("loading");
  decodeButton.querySelector("span").textContent = "Decode message";
  visualization.classList.add("stale");
  decodedMessage.className = "decoded-message placeholder";
  decodedMessage.textContent = "Your script has changed. Select “Decode message” to translate the current hex.";
  outputStatus.innerHTML = "<i></i> READY";
  textByteCount.textContent = "—";
  messageSource.textContent = "Waiting for the decoder";
  hexStream.className = "hex-stream";
  hexStream.replaceChildren();
  decodeAnnouncement.textContent = "";
  currentMessage = "";
});

resetButton.addEventListener("click", () => {
  hexInput.value = GENESIS_HEX;
  updateByteCount();
  runDecoder(false);
  showToast("Genesis scriptSig restored");
});

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Some browsers expose the API but deny it without a direct user gesture.
    }
  }
  const helper = document.createElement("textarea");
  helper.value = text;
  helper.style.position = "fixed";
  helper.style.opacity = "0";
  document.body.append(helper);
  helper.select();
  const copied = document.execCommand("copy");
  helper.remove();
  if (!copied) throw new Error("Copy failed");
}

function showToast(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("visible");
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2200);
}

document.querySelectorAll(".copy-button").forEach((button) => {
  button.addEventListener("click", async () => {
    const type = button.dataset.copy;
    const text = type === "hex" ? normalizeHex(hexInput.value) : type === "message" ? currentMessage : TERMINAL_COMMAND;
    if (!text) {
      showToast("Decode a message first");
      return;
    }
    try {
      await copyText(text);
      showToast(type === "hex" ? "ScriptSig hex copied" : type === "message" ? "Decoded message copied" : "Terminal command copied");
      const label = button.querySelector("span");
      if (label) {
        const original = label.textContent;
        label.textContent = "Copied!";
        setTimeout(() => { label.textContent = original; }, 1600);
      }
    } catch {
      showToast("Copy failed — select the text manually");
    }
  });
});

const revealObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.08, rootMargin: "0px 0px -35px" });

document.querySelectorAll(".reveal").forEach((node) => revealObserver.observe(node));

let scrollTicking = false;
function updateReadingProgress() {
  const distance = document.documentElement.scrollHeight - window.innerHeight;
  const progress = distance > 0 ? Math.min(window.scrollY / distance, 1) : 0;
  document.querySelector(".reading-progress span").style.transform = `scaleX(${progress})`;
  scrollTicking = false;
}
window.addEventListener("scroll", () => {
  if (!scrollTicking) {
    requestAnimationFrame(updateReadingProgress);
    scrollTicking = true;
  }
}, { passive: true });

updateByteCount();
runDecoder(false);
updateReadingProgress();
