import type {RasterExportFormat} from '../types/cropper';

export async function exportImageAsPdf(
    imageBlob: Blob,
    widthPx: number,
    heightPx: number,
    dpi: number,
): Promise<Blob> {
    if (
        !Number.isFinite(widthPx) || widthPx <= 0 ||
        !Number.isFinite(heightPx) || heightPx <= 0 ||
        !Number.isFinite(dpi) || dpi <= 0
    ) {
        throw new Error('Invalid dimensions for PDF export.');
    }

    const widthPt = (widthPx / dpi) * 72;
    const heightPt = (heightPx / dpi) * 72;
    if (widthPt > 14400 || heightPt > 14400) {
        throw new Error('PDF page dimensions exceed the supported 200-inch limit at this DPI.');
    }

    const dataUrl = await blobToDataUrl(imageBlob);
    const format: RasterExportFormat = imageBlob.type === 'image/jpeg' ? 'jpg' : 'png';
    const {jsPDF} = await import('jspdf');
    const pdf = new jsPDF({
        orientation: widthPt > heightPt ? 'landscape' : 'portrait',
        unit: 'pt',
        format: [widthPt, heightPt],
        compress: true,
    });
    pdf.addImage(dataUrl, format === 'jpg' ? 'JPEG' : 'PNG', 0, 0, widthPt, heightPt);
    pdf.setProperties({title: 'Print Photo Studio export'});
    return pdf.output('blob');
}

function blobToDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result !== 'string') {
                reject(new Error('Could not read the exported image for PDF conversion.'));
                return;
            }
            resolve(reader.result);
        };
        reader.onerror = () => reject(new Error('Could not read the exported image for PDF conversion.'));
        reader.readAsDataURL(blob);
    });
}
