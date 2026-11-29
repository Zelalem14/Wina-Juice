import QRCode from 'qrcode';

export interface QRCodeRenderOptions {
  size?: number;
  margin?: number;
  primaryColor?: string; // Emerald green
  secondaryColor?: string; // Citrus orange
  bgColor?: string; // White
  logoUrl?: string;
  logoRatio?: number; // Ratio of QR code width for the center logo (default 0.22)
}

/**
 * Loads an image reliably across desktop and mobile.
 */
function loadLogoImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
    if (img.complete && img.naturalWidth > 0) {
      resolve(img);
    }
  });
}

/**
 * Renders a high-resolution, branded Wina Juice QR code onto a canvas.
 * - Error correction level 'H' (30% recovery) ensures 100% scannability with the central logo.
 * - Branded in Wina Juice emerald green (#064e3b / #047857) and citrus orange (#ea580c).
 * - Exact center logo placed inside a crisp white circular background.
 */
export async function renderBrandedQRCode(
  canvas: HTMLCanvasElement,
  text: string,
  options: QRCodeRenderOptions = {}
): Promise<void> {
  const {
    size = 1024,
    margin = 3,
    primaryColor = '#064e3b', // Deep Wina emerald green
    secondaryColor = '#ea580c', // Wina citrus orange
    bgColor = '#ffffff',
    logoUrl = '/wina-logo.png',
    logoRatio = 0.22,
  } = options;

  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. Generate QR code matrix with Error Correction Level 'H' (High)
  const qr = QRCode.create(text, { errorCorrectionLevel: 'H' });
  const moduleCount = qr.modules.size;
  const totalGrid = moduleCount + margin * 2;
  const moduleSize = size / totalGrid;

  // 2. Clear background to pure white
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, size, size);

  // 3. Create rich gradient for data modules
  const dataGradient = ctx.createLinearGradient(0, 0, size, size);
  dataGradient.addColorStop(0, primaryColor); // Emerald green at top-left
  dataGradient.addColorStop(0.5, '#047857'); // Vibrant green in middle
  dataGradient.addColorStop(1, '#c2410c'); // Deep orange at bottom-right

  // Helper: check if a module is inside one of the three 7x7 corner finder patterns
  const isFinderPattern = (row: number, col: number) => {
    if (row < 7 && col < 7) return true; // Top-left
    if (row < 7 && col >= moduleCount - 7) return true; // Top-right
    if (row >= moduleCount - 7 && col < 7) return true; // Bottom-left
    return false;
  };

  // 4. Draw data modules (excluding finder patterns)
  ctx.fillStyle = dataGradient;
  const cornerRadius = moduleSize * 0.25;

  for (let row = 0; row < moduleCount; row++) {
    for (let col = 0; col < moduleCount; col++) {
      if (isFinderPattern(row, col)) continue;

      if (qr.modules.get(row, col)) {
        const x = (col + margin) * moduleSize;
        const y = (row + margin) * moduleSize;

        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(x, y, moduleSize, moduleSize, cornerRadius);
        } else {
          ctx.rect(x, y, moduleSize, moduleSize);
        }
        ctx.fill();
      }
    }
  }

  // 5. Draw the 3 Position Detection Finder Patterns (Eyes)
  const finderPositions = [
    { row: 0, col: 0 }, // Top-Left
    { row: 0, col: moduleCount - 7 }, // Top-Right
    { row: moduleCount - 7, col: 0 }, // Bottom-Left
  ];

  finderPositions.forEach(({ row, col }) => {
    const x = (col + margin) * moduleSize;
    const y = (row + margin) * moduleSize;
    const eyeSize = 7 * moduleSize;

    // Outer 7x7 Box in Wina Emerald Green
    ctx.fillStyle = primaryColor;
    ctx.beginPath();
    const outerRadius = moduleSize * 1.2;
    if (ctx.roundRect) {
      ctx.roundRect(x, y, eyeSize, eyeSize, outerRadius);
    } else {
      ctx.rect(x, y, eyeSize, eyeSize);
    }
    ctx.fill();

    // Inner White 5x5 Space
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    const midRadius = moduleSize * 0.8;
    const midX = x + moduleSize;
    const midY = y + moduleSize;
    const midSize = 5 * moduleSize;
    if (ctx.roundRect) {
      ctx.roundRect(midX, midY, midSize, midSize, midRadius);
    } else {
      ctx.rect(midX, midY, midSize, midSize);
    }
    ctx.fill();

    // Central 3x3 Core in Wina Citrus Orange
    ctx.fillStyle = secondaryColor;
    ctx.beginPath();
    const coreRadius = moduleSize * 0.7;
    const coreX = x + 2 * moduleSize;
    const coreY = y + 2 * moduleSize;
    const coreSize = 3 * moduleSize;
    if (ctx.roundRect) {
      ctx.roundRect(coreX, coreY, coreSize, coreSize, coreRadius);
    } else {
      ctx.rect(coreX, coreY, coreSize, coreSize);
    }
    ctx.fill();
  });

  // 6. Center Logo in a small white circular background
  const centerX = size / 2;
  const centerY = size / 2;
  const circleRadius = (size * logoRatio) / 2;

  // Draw white circular background badge
  ctx.save();
  ctx.beginPath();
  ctx.arc(centerX, centerY, circleRadius, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.15)';
  ctx.shadowBlur = size * 0.015;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = size * 0.005;
  ctx.fill();

  // Draw dual accent ring (orange and emerald hairline) around white circle
  ctx.lineWidth = size * 0.008;
  ctx.strokeStyle = secondaryColor; // Orange ring
  ctx.stroke();

  ctx.lineWidth = size * 0.003;
  ctx.strokeStyle = primaryColor; // Inner green hairline
  ctx.stroke();
  ctx.restore();

  // 7. Load and draw the Wina Juice logo inside the white circle
  if (logoUrl) {
    try {
      const img = await loadLogoImage(logoUrl);
      const innerRadius = circleRadius * 0.88;
      const logoDrawSize = innerRadius * 1.6;

      ctx.save();
      ctx.beginPath();
      ctx.arc(centerX, centerY, innerRadius, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(
        img,
        centerX - logoDrawSize / 2,
        centerY - logoDrawSize / 2,
        logoDrawSize,
        logoDrawSize
      );
      ctx.restore();
    } catch {
      // Graceful fallback: render "Wina" monogram inside circle
      ctx.save();
      ctx.font = `bold ${Math.round(circleRadius * 0.55)}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = primaryColor;
      ctx.fillText('Wina', centerX, centerY - circleRadius * 0.12);
      ctx.font = `bold ${Math.round(circleRadius * 0.35)}px sans-serif`;
      ctx.fillStyle = secondaryColor;
      ctx.fillText('Juice', centerX, centerY + circleRadius * 0.32);
      ctx.restore();
    }
  }
}

/**
 * Generates a branded QR code Data URL (PNG base64) directly from an offscreen canvas.
 */
export async function generateBrandedQRDataUrl(
  text: string,
  options: QRCodeRenderOptions = {}
): Promise<string> {
  const offscreen = document.createElement('canvas');
  await renderBrandedQRCode(offscreen, text, options);
  return offscreen.toDataURL('image/png');
}

/**
 * Generates and triggers high-resolution PNG download for printing.
 */
export async function downloadBrandedQRCode(
  text: string,
  resolution: number = 2048,
  filename: string = 'wina-juice-menu-qr.png'
): Promise<void> {
  const dataUrl = await generateBrandedQRDataUrl(text, {
    size: resolution,
    logoUrl: '/wina-logo.png',
  });

  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
