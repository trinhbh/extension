/**
 * pack_crx.mjs
 * Công cụ đóng gói tiện ích Chrome chuẩn CRX3 bằng Node.js (không phụ thuộc giao diện Chrome)
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { execFileSync } from "child_process";
import os from "os";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const EXT_DIR = __dirname;
const PARENT_DIR = path.dirname(EXT_DIR);
const OUTPUT_CRX = path.join(PARENT_DIR, "Extension PAN.crx");
const KEY_FILE = path.join(PARENT_DIR, "Extension PAN.pem");

// Danh sách các file/thư mục loại trừ khi đóng gói .crx
const EXCLUDED_FILES = new Set([
  "danhmuc.html",
  "danhmuc.txt",
  "test_extension.js",
  "pack_extension.bat",
  "pack_crx.mjs",
  "README.md",
  ".git",
  ".gitignore",
  "Extension PAN.crx",
  "Extension PAN.pem"
]);

function encodeVarint(num) {
  const bytes = [];
  let n = num >>> 0;
  while (n >= 0x80) {
    bytes.push((n & 0x7f) | 0x80);
    n >>>= 7;
  }
  bytes.push(n);
  return Buffer.from(bytes);
}

function encodeProtobufBytes(fieldNumber, dataBuf) {
  const tag = (fieldNumber << 3) | 2; // wire type 2 = length-delimited
  return Buffer.concat([encodeVarint(tag), encodeVarint(dataBuf.length), dataBuf]);
}

function getOrCreatePrivateKey() {
  if (fs.existsSync(KEY_FILE)) {
    console.log(`[*] Su dung khoa bao mat co dinh: ${KEY_FILE}`);
    return fs.readFileSync(KEY_FILE, "utf-8");
  }
  console.log(`[*] Chua co file khoa. Dang tao khoa RSA-2048 moi tai: ${KEY_FILE}`);
  const { privateKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" }
  });
  fs.writeFileSync(KEY_FILE, privateKey, "utf-8");
  return privateKey;
}

function computeAppId(pubKeyDer) {
  const hash = crypto.createHash("sha256").update(pubKeyDer).digest().subarray(0, 16);
  return [...hash]
    .map((b) => String.fromCharCode(97 + (b >> 4), 97 + (b & 15)))
    .join("");
}

function createZipBuffer() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pan_crx_pack_"));
  const stageDir = path.join(tmpDir, "stage");
  const zipPath = path.join(tmpDir, "extension.zip");

  fs.mkdirSync(stageDir, { recursive: true });

  try {
    const entries = fs.readdirSync(EXT_DIR, { withFileTypes: true });
    for (const entry of entries) {
      if (EXCLUDED_FILES.has(entry.name)) continue;
      if (entry.name.endsWith(".crx") || entry.name.endsWith(".pem") || entry.name.endsWith(".zip")) continue;

      const src = path.join(EXT_DIR, entry.name);
      const dst = path.join(stageDir, entry.name);
      if (entry.isDirectory()) {
        fs.cpSync(src, dst, { recursive: true });
      } else {
        fs.copyFileSync(src, dst);
      }
    }

    // Tạo file zip bằng PowerShell Compress-Archive
    execFileSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-Command",
        `Compress-Archive -Path '${stageDir}\\*' -DestinationPath '${zipPath}' -Force`
      ],
      { stdio: "pipe" }
    );

    return fs.readFileSync(zipPath);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function buildCrx3(zipBuf, privateKeyPem) {
  const privKeyObj = crypto.createPrivateKey(privateKeyPem);
  const pubKeyDer = crypto.createPublicKey(privKeyObj).export({
    type: "spki",
    format: "der"
  });

  const crxId = crypto.createHash("sha256").update(pubKeyDer).digest().subarray(0, 16);
  const appId = computeAppId(pubKeyDer);

  // SignedData { crx_id = 1 }
  const signedData = encodeProtobufBytes(1, crxId);

  // Input ký: "CRX3 SignedData\x00" + uint32_le(signedData.length) + signedData + zipBuf
  const prefix = Buffer.from("CRX3 SignedData\x00", "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32LE(signedData.length, 0);

  const signInput = Buffer.concat([prefix, lenBuf, signedData, zipBuf]);
  const signature = crypto.sign("sha256", signInput, privKeyObj);

  // AsymmetricKeyProof { public_key = 1, signature = 2 }
  const proof = Buffer.concat([
    encodeProtobufBytes(1, pubKeyDer),
    encodeProtobufBytes(2, signature)
  ]);

  // CrxFileHeader { sha256_with_rsa = 2, signed_header_data = 10000 }
  const header = Buffer.concat([
    encodeProtobufBytes(2, proof),
    encodeProtobufBytes(10000, signedData)
  ]);

  // CRX3 File: Magic ("Cr24") + Version (3) + Header Length + Header + Zip
  const magic = Buffer.from("Cr24", "ascii");
  const version = Buffer.alloc(4);
  version.writeUInt32LE(3, 0);
  const headerLen = Buffer.alloc(4);
  headerLen.writeUInt32LE(header.length, 0);

  return {
    crxBuffer: Buffer.concat([magic, version, headerLen, header, zipBuf]),
    appId
  };
}

try {
  const manifest = JSON.parse(fs.readFileSync(path.join(EXT_DIR, "manifest.json"), "utf-8"));
  console.log(`[*] Tien ich: ${manifest.name} (v${manifest.version})`);

  const privateKeyPem = getOrCreatePrivateKey();
  console.log("[*] Dang nen ma nguon...");
  const zipBuf = createZipBuffer();

  console.log("[*] Dang ky so CRX3...");
  const { crxBuffer, appId } = buildCrx3(zipBuf, privateKeyPem);

  fs.writeFileSync(OUTPUT_CRX, crxBuffer);
  const sizeKb = (crxBuffer.length / 1024).toFixed(1);

  console.log("");
  console.log("=======================================================");
  console.log(`[THANH CONG] Da tao file .crx thanh cong!`);
  console.log(` - File CRX : ${OUTPUT_CRX} (${sizeKb} KB)`);
  console.log(` - File PEM : ${KEY_FILE}`);
  console.log(` - App ID   : ${appId}`);
  console.log("=======================================================");
} catch (err) {
  console.error("[LOI] Khong the dong goi .crx:", err.message);
  process.exit(1);
}
