import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";

// Worker de pdf.js pour la visionneuse de cours (D69), servi depuis node_modules (même version que la bibliothèque).
const FICHIER = path.join(process.cwd(), "node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs");

export async function GET() {
  return new NextResponse(fs.readFileSync(FICHIER), {
    headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "public, max-age=86400" },
  });
}
