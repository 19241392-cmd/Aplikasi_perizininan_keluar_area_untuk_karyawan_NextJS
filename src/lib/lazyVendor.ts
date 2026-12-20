'use client';

// [PANDUAN:TAHAP2-LAZY-VENDOR] Pemuatan on-demand (lazy loading) pustaka vendor berukuran besar agar halaman awal ringan.

declare global {
  interface Window {
    QRCode?: {
      new (
        el: HTMLElement,
        opts: {
          text: string;
          width?: number;
          height?: number;
          colorDark?: string;
          colorLight?: string;
          correctLevel?: number;
        }
      ): { clear?: () => void; makeCode?: (text: string) => void };
      CorrectLevel?: { L?: number; M?: number; Q?: number; H?: number };
    };
    Html5Qrcode?: {
      new (elementId: string): {
        start: (
          cameraIdOrConfig: string | { facingMode: string },
          config: { fps?: number; qrbox?: { width: number; height: number } | number; aspectRatio?: number },
          onSuccess: (decodedText: string) => void,
          onFailure?: (errorMessage: string) => void
        ) => Promise<void>;
        stop: () => Promise<void>;
        clear: () => void;
        scanFile: (imageFile: File, showImage?: boolean) => Promise<string>;
      };
    };
    html2pdf?: () => {
      set: (opts: Record<string, unknown>) => {
        from: (el: HTMLElement) => { save: () => Promise<void> };
      };
    };
    XLSX?: {
      utils: {
        json_to_sheet: (data: Record<string, unknown>[]) => unknown;
        book_new: () => unknown;
        book_append_sheet: (wb: unknown, ws: unknown, name: string) => void;
      };
      writeFile: (wb: unknown, filename: string) => void;
    };
  }
}

const scriptLoadPromises = new Map<string, Promise<void>>();

/**
 * Memuat satu skrip vendor statis dari /public hanya sekali dengan deduplikasi promise.
 */
export function loadVendorScript(src: string): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('loadVendorScript hanya dapat dijalankan di browser'));
  }

  const cached = scriptLoadPromises.get(src);
  if (cached) return cached;

  const existing = document.querySelector<HTMLScriptElement>(
    `script[data-kujang-src="${src}"], script[src="${src}"]`
  );
  if (existing && existing.dataset.loaded === 'true') {
    return Promise.resolve();
  }

  const promise = new Promise<void>((resolve, reject) => {
    const script = existing || document.createElement('script');
    if (!existing) {
      script.src = src;
      script.async = true;
      script.dataset.kujangSrc = src;
    }

    const onLoad = () => {
      script.dataset.loaded = 'true';
      resolve();
    };
    const onError = () => {
      scriptLoadPromises.delete(src);
      reject(new Error(`Gagal memuat pustaka vendor: ${src}`));
    };

    script.addEventListener('load', onLoad, { once: true });
    script.addEventListener('error', onError, { once: true });

    if (!existing) {
      document.body.appendChild(script);
    }
  });

  scriptLoadPromises.set(src, promise);
  return promise;
}

export async function loadQrCodeLib() {
  if (typeof window !== 'undefined' && window.QRCode) return window.QRCode;
  await loadVendorScript('/qrcode.min.js');
  if (!window.QRCode) throw new Error('Pustaka QRCode tidak tersedia setelah dimuat.');
  return window.QRCode;
}

export async function loadHtml5QrcodeLib() {
  if (typeof window !== 'undefined' && window.Html5Qrcode) return window.Html5Qrcode;
  await loadVendorScript('/html5-qrcode.min.js');
  if (!window.Html5Qrcode) throw new Error('Pustaka Html5Qrcode tidak tersedia setelah dimuat.');
  return window.Html5Qrcode;
}

export async function loadHtml2PdfLib() {
  if (typeof window !== 'undefined' && window.html2pdf) return window.html2pdf;
  await loadVendorScript('/html2pdf.bundle.min.js');
  if (!window.html2pdf) throw new Error('Pustaka html2pdf tidak tersedia setelah dimuat.');
  return window.html2pdf;
}

export async function loadXlsxLib() {
  if (typeof window !== 'undefined' && window.XLSX) return window.XLSX;
  await loadVendorScript('/xlsx.full.min.js');
  if (!window.XLSX) throw new Error('Pustaka XLSX tidak tersedia setelah dimuat.');
  return window.XLSX;
}

export async function exportRowsToExcel(
  rows: Record<string, unknown>[],
  filename: string,
  sheetName = 'Data Izin'
): Promise<void> {
  const XLSX = await loadXlsxLib();
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export async function exportElementToPdf(
  element: HTMLElement,
  filename: string,
  options: Record<string, unknown> = {}
): Promise<void> {
  const html2pdf = await loadHtml2PdfLib();
  const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  await html2pdf()
    .set({
      margin: 8,
      filename: safeName,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      ...options,
    })
    .from(element)
    .save();
}
