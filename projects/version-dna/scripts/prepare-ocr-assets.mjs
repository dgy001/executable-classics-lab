import { copyFile, cp, mkdir, readdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const publicRoot = resolve(projectRoot, "public/ocr-runtime");
const coreSource = resolve(projectRoot, "node_modules/tesseract.js-core");

async function copy(source, destination) {
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(source, destination);
}

await copy(
  resolve(projectRoot, "node_modules/tesseract.js/dist/worker.min.js"),
  resolve(publicRoot, "worker.min.js"),
);

for (const name of await readdir(coreSource)) {
  if (/^tesseract-core.*\.wasm\.js$/.test(name)) {
    await copy(resolve(coreSource, name), resolve(publicRoot, "core", name));
  }
}

for (const language of ["chi_tra", "chi_tra_vert"]) {
  await copy(
    resolve(projectRoot, `node_modules/@tesseract.js-data/${language}/4.0.0_best_int/${language}.traineddata.gz`),
    resolve(publicRoot, "lang", `${language}.traineddata.gz`),
  );
}

for (const directory of ["cmaps", "standard_fonts", "wasm", "iccs"]) {
  await cp(
    resolve(projectRoot, "node_modules/pdfjs-dist", directory),
    resolve(projectRoot, "public/pdf-runtime", directory),
    { recursive: true },
  );
}

console.log("PDF and OCR runtime assets are ready.");
