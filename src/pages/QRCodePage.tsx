import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Download,
  Copy,
  Check,
  ExternalLink,
  Sparkles,
  Printer,
  Share2,
  Utensils,
  MapPin
} from 'lucide-react';
import { generateBrandedQRDataUrl, downloadBrandedQRCode } from '../utils/qrCodeGenerator';

export const QRCodePage: React.FC = () => {
  // Determine production menu URL
  const defaultMenuUrl = 'https://wina-juice.vercel.app/menu';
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
    return defaultMenuUrl;
  });

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isShared, setIsShared] = useState(false);

  // Generate the branded QR code data URL on mount or URL change
  useEffect(() => {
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
        console.error('QR code generation error:', err);
      });

    return () => {
      isCancelled = true;
    };
  }, [targetUrl]);

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch (e) {
      console.error('Failed to copy URL:', e);
    }
  };

  const handleDownload = async (resolution: number = 2048) => {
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

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Wina Juice Digital Menu',
          text: 'Scan to explore the official Wina Juice digital menu with verified prices!',
          url: targetUrl,
        });
        setIsShared(true);
        setTimeout(() => setIsShared(false), 2000);
      } catch {
        // User dismissed share dialog
      }
    } else {
      handleCopyLink();
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="flex-1 min-h-[calc(100vh-110px)] md:min-h-0 bg-[#fbfbf9] flex items-center justify-center px-4 py-4 sm:py-6 md:py-4 relative overflow-hidden">
      {/* Subtle brand ambient background glows */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-emerald-500/8 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-orange-500/8 rounded-full blur-3xl pointer-events-none" />

      {/* Main Centered Card Container (Compact & perfectly fitting on desktop 800px screens) */}
      <div className="w-full max-w-sm sm:max-w-[410px] bg-white rounded-3xl shadow-[0_16px_40px_rgba(0,0,0,0.07)] border border-stone-200/80 p-5 sm:p-6 flex flex-col items-center relative z-10 transition-all">
        {/* Top Header Badge */}
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-[10px] sm:text-[11px] font-bold mb-2.5 tracking-wide shadow-2xs">
          <Sparkles className="w-3 h-3 text-orange-500" />
          <span>Official Digital QR Code</span>
        </div>

        {/* 1. Title Above QR Code */}
        <h1 className="text-2xl sm:text-3xl font-extrabold font-serif text-emerald-950 text-center tracking-tight leading-tight">
          Wina Juice
        </h1>
        <p className="text-[11px] sm:text-xs font-bold text-orange-600 mb-3">
          ዊና ጁስ • Fresh Flavors
        </p>

        {/* 2. Centered Branded QR Code Container */}
        <div className="relative group p-2.5 sm:p-3 bg-white rounded-2xl sm:rounded-3xl border-2 border-stone-200/90 shadow-sm hover:shadow-md hover:border-emerald-500/40 transition-all duration-300">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="Wina Juice Digital Menu QR Code"
              className="w-48 h-48 sm:w-52 sm:h-52 lg:w-44 lg:h-44 xl:w-52 xl:h-52 object-contain rounded-xl block mx-auto"
            />
          ) : (
            <div className="w-48 h-48 sm:w-52 sm:h-52 lg:w-44 lg:h-44 xl:w-52 xl:h-52 flex items-center justify-center text-xs text-stone-400 bg-stone-50 rounded-xl">
              Generating QR code...
            </div>
          )}
        </div>

        {/* 3. Small Subtitle Below QR Code */}
        <p className="text-xs sm:text-sm font-semibold text-stone-800 text-center mt-3">
          Scan to explore our menu.
        </p>
        <p className="text-[10px] sm:text-[11px] text-stone-500 text-center mt-0.5">
          በስልክዎ ካሜራ ስካን በማድረግ ሜኑውን ይመልከቱ
        </p>

        {/* 4. Target Direct Menu URL Badge */}
        <div className="w-full mt-3 bg-stone-50 rounded-xl p-2 sm:p-2.5 border border-stone-200 flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1 pl-1">
            <span className="block text-[9px] uppercase font-bold text-stone-400 tracking-wider">
              Menu URL
            </span>
            <span className="block text-[11px] sm:text-xs font-mono font-semibold text-emerald-900 truncate" title={targetUrl}>
              {targetUrl}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={handleCopyLink}
              className="p-1 sm:px-2 sm:py-1 rounded-lg bg-white border border-stone-300 hover:bg-stone-100 text-stone-700 text-[11px] font-bold transition-all flex items-center gap-1 active:scale-95 shadow-2xs cursor-pointer"
              title="Copy Menu URL"
              aria-label="Copy menu link"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-emerald-600" />
                  <span className="text-emerald-600 font-semibold">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3 text-stone-600" />
                  <span>Copy</span>
                </>
              )}
            </button>

            <Link
              to="/menu"
              className="p-1 sm:px-2 sm:py-1 rounded-lg bg-white border border-stone-300 hover:bg-stone-100 text-emerald-700 text-[11px] font-bold transition-all flex items-center gap-1 active:scale-95 shadow-2xs"
              title="Open Menu Page"
            >
              <ExternalLink className="w-3 h-3" />
              <span>Open</span>
            </Link>
          </div>
        </div>

        {/* 5. Primary Download Button */}
        <div className="w-full mt-3.5 space-y-2">
          <button
            onClick={() => handleDownload(2048)}
            disabled={isDownloading}
            className="w-full py-2.5 sm:py-3 px-4 rounded-xl sm:rounded-2xl bg-gradient-to-r from-emerald-800 via-emerald-700 to-emerald-900 hover:from-emerald-900 hover:to-emerald-800 text-white font-bold text-xs sm:text-sm shadow-md hover:shadow-lg active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer border border-emerald-700/50"
            title="Download high-resolution print-ready PNG"
          >
            <Download className="w-4 h-4 text-orange-300" />
            <span>
              {isDownloading ? 'Preparing high-res PNG...' : 'Download QR Code'}
            </span>
          </button>

          {/* Secondary Actions: Print Table Card & Share */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handlePrint}
              className="py-1.5 px-2.5 rounded-lg sm:rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              title="Print QR code card"
            >
              <Printer className="w-3.5 h-3.5 text-stone-500" />
              <span>Print Card</span>
            </button>

            <button
              onClick={handleShare}
              className="py-1.5 px-2.5 rounded-lg sm:rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              title="Share Menu Link"
            >
              <Share2 className="w-3.5 h-3.5 text-stone-500" />
              <span>{isShared ? 'Shared!' : 'Share Link'}</span>
            </button>
          </div>
        </div>

        {/* 6. Quick Direct Links */}
        <div className="mt-3.5 pt-2.5 border-t border-stone-100 w-full flex items-center justify-between text-[11px] text-stone-500">
          <Link
            to="/menu"
            className="font-bold text-emerald-700 hover:text-emerald-900 flex items-center gap-1 transition-colors"
          >
            <Utensils className="w-3 h-3" />
            <span>View Full Menu</span>
          </Link>
          <Link
            to="/branches"
            className="hover:text-stone-800 flex items-center gap-1 transition-colors"
          >
            <MapPin className="w-3 h-3 text-red-600" />
            <span>6 Branches</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
