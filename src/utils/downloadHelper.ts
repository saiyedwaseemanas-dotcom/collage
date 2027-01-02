import jsPDF from 'jspdf';

/**
 * Mobile-compatible PDF downloader that supports WebShare API (Save/Share on Android/iOS)
 * and robust Blob download fallbacks.
 */
export async function downloadPdfFile(doc: jsPDF, fileName: string): Promise<boolean> {
  try {
    const blob = doc.output('blob');
    const blobUrl = URL.createObjectURL(blob);

    // 1. Try Mobile Web Share API with File (allows saving to device storage / Files / WhatsApp / Google Drive on Android)
    if (
      navigator.canShare &&
      navigator.canShare({ files: [new File([blob], fileName, { type: 'application/pdf' })] })
    ) {
      try {
        await navigator.share({
          files: [new File([blob], fileName, { type: 'application/pdf' })],
          title: fileName,
          text: 'Official School Report PDF',
        });
        setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
        return true;
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          console.warn('Web Share API failed, falling back to direct download:', err);
        } else {
          // User aborted share sheet
          URL.revokeObjectURL(blobUrl);
          return false;
        }
      }
    }

    // 2. Standard anchor download (Desktop and compatible mobile browsers)
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Clean up blob URL after delay
    setTimeout(() => {
      try {
        URL.revokeObjectURL(blobUrl);
      } catch {}
    }, 15000);

    return true;
  } catch (err) {
    console.error('Primary PDF download method failed:', err);
    // 3. Fallback to jsPDF built-in save
    try {
      doc.save(fileName);
      return true;
    } catch (fallbackErr) {
      console.error('jsPDF save fallback also failed:', fallbackErr);
      return false;
    }
  }
}
