/*
  CM Banquet Photo Gallery
  Simple JavaScript server with no frameworks and no external packages.

  ADD OR REMOVE PHOTOS / VIDEOS:
  Put media files inside the uploads folder.
  Delete media files from the uploads folder to remove them from the gallery.
*/

const http = require("http");
const fs = require("fs");
const fsp = require("fs/promises");
const path = require("path");

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = __dirname;
const UPLOAD_DIR = path.join(ROOT_DIR, "uploads");

const IMAGE_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".webp",
  ".svg",
  ".bmp",
  ".tif",
  ".tiff",
  ".avif",
  ".heic",
  ".heif"
]);

const VIDEO_EXTENSIONS = new Set([
  ".mp4",
  ".mov",
  ".m4v",
  ".webm",
  ".ogv",
  ".ogg",
  ".avi",
  ".mkv",
  ".wmv",
  ".flv",
  ".mpeg",
  ".mpg",
  ".3gp",
  ".3g2",
  ".ts",
  ".mts",
  ".m2ts"
]);

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const pathname = decodeURIComponent(url.pathname);

    if (req.method === "GET" && pathname === "/") {
      await sendFile(res, path.join(ROOT_DIR, "index.html"));
      return;
    }

    if (req.method === "GET" && ["/index.html", "/style.css", "/script.js"].includes(pathname)) {
      await sendFile(res, path.join(ROOT_DIR, pathname));
      return;
    }

    if (req.method === "GET" && pathname.startsWith("/uploads/")) {
      const safeName = path.basename(pathname);
      await sendFile(res, path.join(UPLOAD_DIR, safeName));
      return;
    }

    if (req.method === "GET" && pathname === "/api/media") {
      const media = await getUploadedMedia();
      sendJson(res, 200, { media });
      return;
    }

    /*
      This old route is kept so older links still work.
      New code uses /api/media.
    */
    if (req.method === "GET" && pathname === "/api/photos") {
      const media = await getUploadedMedia();
      sendJson(res, 200, { photos: media });
      return;
    }

    if (req.method === "GET" && pathname === "/api/download-all") {
      await handleDownloadAll(res);
      return;
    }

    sendText(res, 404, "Page not found");
  } catch (error) {
    console.error(error);
    sendText(res, 500, "Something went wrong on the server.");
  }
});

server.listen(PORT, () => {
  console.log(`CM Banquet Photo Gallery is running at http://localhost:${PORT}`);
});

async function handleDownloadAll(res) {
  const media = await getUploadedMedia();

  if (!media.length) {
    sendText(res, 404, "No photos or videos are in the uploads folder yet.");
    return;
  }

  const files = [];

  for (const item of media) {
    const filePath = path.join(UPLOAD_DIR, item.name);
    const data = await fsp.readFile(filePath);
    files.push({ name: item.name, data });
  }

  const zip = createZip(files);

  res.writeHead(200, {
    "Content-Type": "application/zip",
    "Content-Disposition": 'attachment; filename="cm-banquet-media.zip"',
    "Content-Length": zip.length
  });
  res.end(zip);
}

async function getUploadedMedia() {
  const names = await fsp.readdir(UPLOAD_DIR);
  const media = [];

  for (const name of names) {
    const extension = path.extname(name).toLowerCase();
    const type = getMediaType(extension);

    if (!type) {
      continue;
    }

    const filePath = path.join(UPLOAD_DIR, name);
    const stat = await fsp.stat(filePath);

    if (stat.isFile()) {
      media.push({
        name,
        type,
        url: `/uploads/${encodeURIComponent(name)}`,
        modified: stat.mtimeMs
      });
    }
  }

  media.sort((a, b) => b.modified - a.modified);
  return media.map(({ name, type, url }) => ({ name, type, url }));
}

function getMediaType(extension) {
  if (IMAGE_EXTENSIONS.has(extension)) {
    return "image";
  }

  if (VIDEO_EXTENSIONS.has(extension)) {
    return "video";
  }

  return "";
}

async function sendFile(res, filePath) {
  const resolvedPath = path.resolve(filePath);

  if (!resolvedPath.startsWith(ROOT_DIR)) {
    sendText(res, 403, "Forbidden");
    return;
  }

  try {
    await fsp.access(resolvedPath);
  } catch (error) {
    sendText(res, 404, "File not found");
    return;
  }

  const extension = path.extname(resolvedPath).toLowerCase();
  const contentType = getContentType(extension);
  const stream = fs.createReadStream(resolvedPath);

  res.writeHead(200, { "Content-Type": contentType });
  stream.pipe(res);
}

function getContentType(extension) {
  const types = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".bmp": "image/bmp",
    ".tif": "image/tiff",
    ".tiff": "image/tiff",
    ".avif": "image/avif",
    ".heic": "image/heic",
    ".heif": "image/heif",
    ".mp4": "video/mp4",
    ".mov": "video/quicktime",
    ".m4v": "video/mp4",
    ".webm": "video/webm",
    ".ogv": "video/ogg",
    ".ogg": "video/ogg",
    ".avi": "video/x-msvideo",
    ".mkv": "video/x-matroska",
    ".wmv": "video/x-ms-wmv",
    ".flv": "video/x-flv",
    ".mpeg": "video/mpeg",
    ".mpg": "video/mpeg",
    ".3gp": "video/3gpp",
    ".3g2": "video/3gpp2",
    ".ts": "video/mp2t",
    ".mts": "video/mp2t",
    ".m2ts": "video/mp2t"
  };

  return types[extension] || "application/octet-stream";
}

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function sendText(res, status, text) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(text);
}

/*
  ZIP helper:
  This creates a simple ZIP file using the "store" method.
  Store means the files are bundled together but not compressed.
*/
function createZip(files) {
  const localFileParts = [];
  const centralDirectoryParts = [];
  let offset = 0;

  files.forEach((file) => {
    const fileName = Buffer.from(file.name);
    const crc = crc32(file.data);
    const localHeader = Buffer.alloc(30);

    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(file.data.length, 18);
    localHeader.writeUInt32LE(file.data.length, 22);
    localHeader.writeUInt16LE(fileName.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localFileParts.push(localHeader, fileName, file.data);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(file.data.length, 20);
    centralHeader.writeUInt32LE(file.data.length, 24);
    centralHeader.writeUInt16LE(fileName.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralDirectoryParts.push(centralHeader, fileName);
    offset += localHeader.length + fileName.length + file.data.length;
  });

  const centralDirectory = Buffer.concat(centralDirectoryParts);
  const endHeader = Buffer.alloc(22);

  endHeader.writeUInt32LE(0x06054b50, 0);
  endHeader.writeUInt16LE(0, 4);
  endHeader.writeUInt16LE(0, 6);
  endHeader.writeUInt16LE(files.length, 8);
  endHeader.writeUInt16LE(files.length, 10);
  endHeader.writeUInt32LE(centralDirectory.length, 12);
  endHeader.writeUInt32LE(offset, 16);
  endHeader.writeUInt16LE(0, 20);

  return Buffer.concat([...localFileParts, centralDirectory, endHeader]);
}

function crc32(buffer) {
  let crc = 0xffffffff;

  for (let index = 0; index < buffer.length; index += 1) {
    crc = CRC_TABLE[(crc ^ buffer[index]) & 0xff] ^ (crc >>> 8);
  }

  return (crc ^ 0xffffffff) >>> 0;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, index) => {
  let value = index;

  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }

  return value >>> 0;
});
