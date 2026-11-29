import React, { useState, useEffect } from 'react';
import { X, Download, Printer, Check, Copy, Sparkles, Smartphone, ExternalLink } from 'lucide-react';
import { generateBrandedQRDataUrl, downloadBrandedQRCode } from '../utils/qrCodeGenerator';

interface QRCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QRCodeModal: React.FC<QRCodeModalProps> = ({ isOpen, onClose }) => {
  // Determine default public deployed URL
  const defaultUrl = 'https://wina-juice.vercel.app/menu';
  const [targetUrl] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const origin = window.location.origin;
      if (
        origin &&
        !origin.includes('localhost') &&
        !origin.includes('127.0.0.1') &&
        !origin.includes('192.168.')
      ) {
        return `${origin}/menu`;
      }
    }
    return defaultUrl;
  });

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);

  // Generate branded QR code with central logo whenever targetUrl or modal open state changes
  useEffect(() => {
    if (!isOpen) return;

    let isCancelled = false;
    generateBrandedQRDataUrl(targetUrl, {
      size: 1024,
      logoUrl: '/wina-logo.png',
      logoRatio: 0.22,
      primaryColor: '#064e3b',
      secondaryColor: '#ea580c',
    })
      .then((url) => {
        if (!isCancelled) {
          setQrDataUrl(url);
        }
      })
      .catch((err) => {
        console.error('Failed to generate QR code in modal:', err);
      });

    return () => {
      isCancelled = true;
    };
  }, [isOpen, targetUrl]);

  if (!isOpen) return null;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  const handleDownloadPNG = async (resolution: number = 2048) => {
    setIsDownloading(true);
    try {
      await downloadBrandedQRCode(
        targetUrl,
        resolution,
        `wina-juice-menu-qr-${resolution}px.png`
      );
    } catch (err) {
      console.error('Download error:', err);
    } finally {
      setIsDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto">
      <div className="relative w-full max-w-sm sm:max-w-md bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col my-auto max-h-[95vh] animate-in fade-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-stone-200 bg-stone-50 shrink-0">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-xl bg-emerald-100 text-emerald-800">
              <Smartphone className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-stone-900 font-serif">
                Digital Menu QR Code
              </h3>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-200/60 transition-colors cursor-pointer"
            aria-label="Close QR Code Modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body: Centered QR Card */}
        <div className="p-5 overflow-y-auto space-y-3 flex-1 flex flex-col items-center text-center">
          {/* Title Above QR Code */}
          <div>
            <h1 className="text-2xl font-extrabold font-serif text-emerald-950 tracking-tight">
              Wina Juice
            </h1>
            <p className="text-[11px] font-bold text-orange-600 mt-0.5">
              ዊና ጁስ • Fresh Flavors
            </p>
          </div>

          {/* Centered Branded QR Code Container */}
          <div className="p-2.5 bg-white rounded-2xl border-2 border-stone-200/90 shadow-sm flex items-center justify-center">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="Wina Juice Digital Menu QR Code"
                className="w-48 h-48 sm:w-52 sm:h-52 object-contain rounded-xl block mx-auto"
              />
            ) : (
              <div className="w-48 h-48 sm:w-52 sm:h-52 flex items-center justify-center text-xs text-stone-400 bg-stone-50 rounded-xl">
                Generating QR code...
              </div>
            )}
          </div>

          {/* Subtitle Below QR Code */}
          <div>
            <p className="text-xs sm:text-sm font-semibold text-stone-800">
              Scan to explore our menu.
            </p>
            <p className="text-[10px] text-stone-500 mt-0.5">
              በስልክዎ ካሜራ ስካን በማድረግ ሜኑውን ይመልከቱ
            </p>
          </div>

          {/* Target URL Display */}
          <div className="w-full bg-stone-50 p-2.5 rounded-xl border border-stone-200 flex items-center justify-between gap-2 text-left">
            <div className="min-w-0 flex-1 pl-1">
              <span className="block text-[9px] uppercase font-bold text-stone-400 tracking-wider">
                Menu Target URL
              </span>
              <span className="block text-[11px] font-mono font-semibold text-emerald-900 truncate" title={targetUrl}>
                {targetUrl}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={handleCopyUrl}
                className="px-2 py-1 text-[11px] font-bold bg-white text-stone-700 border border-stone-300 rounded-lg hover:bg-stone-100 transition-colors flex items-center gap-1"
                title="Copy link"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-stone-600" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <a
                href={targetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1 text-stone-500 hover:text-emerald-700 rounded-lg hover:bg-stone-200/60 transition-colors"
                title="Open menu"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className="px-5 py-3 bg-stone-50 border-t border-stone-200 flex items-center justify-between gap-2 shrink-0">
          <div className="text-[10px] text-stone-500 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-orange-500" />
            <span>High-DPI 2048px &bull; Level H</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleDownloadPNG(2048)}
              disabled={isDownloading}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-800 hover:bg-emerald-900 text-white transition-all flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer"
              title="Download high-resolution print-ready PNG"
            >
              <Download className="w-3.5 h-3.5 text-orange-300" />
              <span>{isDownloading ? 'Downloading...' : 'Download QR'}</span>
            </button>

            <button
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-stone-800 border border-stone-300 hover:bg-stone-100 transition-all flex items-center gap-1 shadow-sm active:scale-95 cursor-pointer"
              title="Print QR code"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
