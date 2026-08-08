"use client";

import { useRef } from "react";
import { QRCodeCanvas } from "qrcode.react";

const DOWNLOAD_SIZE = 1024; // PowerPoint'e eklendiğinde bulanıklaşmasın diye yüksek çözünürlük

export default function QRCodeBox({
  url,
  size = 260,
  showDownload = true,
}: {
  url: string;
  size?: number;
  showDownload?: boolean;
}) {
  const downloadCanvasRef = useRef<HTMLDivElement>(null);

  function handleDownload() {
    const canvas = downloadCanvasRef.current?.querySelector("canvas");
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = "erciyes-live-qr.png";
    link.href = (canvas as HTMLCanvasElement).toDataURL("image/png");
    link.click();
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="rounded-2xl border-4 border-navy bg-white p-4">
        <QRCodeCanvas value={url} size={size} fgColor="#0B2A5B" bgColor="#FFFFFF" level="M" />
      </div>

      {/* Ekranda görünmeyen, sadece PowerPoint'e eklerken bulanıklaşmaması için
          yüksek çözünürlüklü indirme kopyası. */}
      {showDownload && (
        <div ref={downloadCanvasRef} className="hidden">
          <QRCodeCanvas value={url} size={DOWNLOAD_SIZE} fgColor="#0B2A5B" bgColor="#FFFFFF" level="M" />
        </div>
      )}

      {showDownload && (
        <button
          onClick={handleDownload}
          className="text-sm font-medium text-navy underline underline-offset-2 hover:text-navy-light"
        >
          PNG olarak indir (PowerPoint için yüksek çözünürlük)
        </button>
      )}
    </div>
  );
}
