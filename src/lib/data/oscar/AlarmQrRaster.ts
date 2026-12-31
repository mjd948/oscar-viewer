import QRCode from "qrcode";

export const ALARM_QR_ERROR_CORRECTION_LEVEL = "M" as const;
export const ALARM_QR_QUIET_ZONE_MODULES = 4;
export const ALARM_QR_SOURCE_MODULE_SCALE = 8;
export const ALARM_QR_MAX_DISPLAY_PIXELS = 520;
export const ALARM_QR_MIN_DISPLAY_PIXELS = 220;

export interface AlarmQrRaster {
    sourceDataUrl: string;
    displayDataUrl: string;
    version: number;
    symbolModules: number;
    totalModules: number;
    sourceModuleScale: number;
    sourcePixelSize: number;
    displayModuleScale: number;
    displayPixelSize: number;
}

export type AlarmQrRasterLayout = Omit<AlarmQrRaster, "sourceDataUrl" | "displayDataUrl">;

/**
 * Computes a viewport-bounded display pixel ceiling while keeping the rendered
 * QR strictly integer-scaled per module (never CSS-downscaled). On 1366×768
 * laptops (`viewportHeight <= 820`), caps the ceiling at <= 320 px so Version 10+
 * QRs step cleanly from integer scale 4 (420 px) down to integer scale 3 (315 px)
 * and fit unclipped above the fold.
 */
export function computeViewportBoundedQrMaxPixels(
    viewportHeight?: number,
    viewportWidth?: number,
): number {
    const vh = typeof viewportHeight === "number" && Number.isFinite(viewportHeight)
        ? viewportHeight
        : (typeof window !== "undefined" ? window.innerHeight : 1080);
    const vw = typeof viewportWidth === "number" && Number.isFinite(viewportWidth)
        ? viewportWidth
        : (typeof window !== "undefined" ? window.innerWidth : 1920);
    const heightBound = vh <= 820
        ? Math.min(320, Math.max(ALARM_QR_MIN_DISPLAY_PIXELS, vh - 430))
        : Math.max(ALARM_QR_MIN_DISPLAY_PIXELS, vh - 460);
    const widthBound = Math.max(ALARM_QR_MIN_DISPLAY_PIXELS, vw - 120);
    return Math.min(ALARM_QR_MAX_DISPLAY_PIXELS, heightBound, widthBound);
}

/**
 * Calculates a module-aligned PNG and display layout for an OSCAR alarm QR.
 *
 * A fixed pixel width can split QR modules across fractional pixel boundaries,
 * which introduces aliasing before the image ever reaches a camera. Both the
 * downloadable raster and its normal desktop display therefore use an integer
 * number of pixels for every module, including the four-module quiet zone.
 */
export function alarmQrRasterLayout(
    transport: string,
    maxDisplayPixels: number = ALARM_QR_MAX_DISPLAY_PIXELS,
): AlarmQrRasterLayout {
    if (!transport) throw new Error("Alarm QR transport is empty.");

    const qr = QRCode.create(transport, {errorCorrectionLevel: ALARM_QR_ERROR_CORRECTION_LEVEL});
    const symbolModules = qr.modules.size;
    const totalModules = symbolModules + ALARM_QR_QUIET_ZONE_MODULES * 2;
    const effectiveMaxDisplayPixels =
        typeof maxDisplayPixels === "number" && Number.isFinite(maxDisplayPixels) && maxDisplayPixels > 0
            ? Math.min(ALARM_QR_MAX_DISPLAY_PIXELS, Math.floor(maxDisplayPixels))
            : ALARM_QR_MAX_DISPLAY_PIXELS;
    const displayModuleScale = Math.max(
        1,
        Math.min(
            ALARM_QR_SOURCE_MODULE_SCALE,
            Math.floor(effectiveMaxDisplayPixels / totalModules),
        ),
    );

    return {
        version: qr.version,
        symbolModules,
        totalModules,
        sourceModuleScale: ALARM_QR_SOURCE_MODULE_SCALE,
        sourcePixelSize: totalModules * ALARM_QR_SOURCE_MODULE_SCALE,
        displayModuleScale,
        displayPixelSize: totalModules * displayModuleScale,
    };
}

export async function renderAlarmQrRaster(
    transport: string,
    maxDisplayPixels: number = ALARM_QR_MAX_DISPLAY_PIXELS,
): Promise<AlarmQrRaster> {
    const layout = alarmQrRasterLayout(transport, maxDisplayPixels);
    const options = {
        type: "image/png" as const,
        errorCorrectionLevel: ALARM_QR_ERROR_CORRECTION_LEVEL,
        margin: ALARM_QR_QUIET_ZONE_MODULES,
        color: {dark: "#000000", light: "#ffffff"},
    };
    const [sourceDataUrl, displayDataUrl] = await Promise.all([
        QRCode.toDataURL(transport, {...options, scale: layout.sourceModuleScale}),
        QRCode.toDataURL(transport, {...options, scale: layout.displayModuleScale}),
    ]);
    return {...layout, sourceDataUrl, displayDataUrl};
}
