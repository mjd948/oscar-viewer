/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import {
    HemdZMapBand,
    UffAnnotationInfo,
    UffCaseMetadata,
    UffDeclarationInfo,
    UffOcrResultInfo,
    UffRadiationFileInfo,
    XRayFileInfo,
    extractUffUuidFromOmniboxInput,
} from '@/lib/data/oscar/CargoUffApi';
import { normalizeVehicleId } from '@/lib/data/oscar/VehicleSearch';

/**
 * Pure client-side random-access `.uff` ZIP + WCO `UFF 2.0` / `UFF 3.0.0` XML parser.
 *
 * Allows an operator to drop or select a `.uff` file directly via the existing `Upload Files`
 * button in Secondary Inspection—even on sites with SMB share integration disabled—extracting
 * embedded `.n42` spectra for WebID, auto-populating Vehicle ID chips, and opening the full
 * 16-bit radiograph viewer with zero server-side preprocessing required.
 */

interface ClientZipEntry {
    name: string;
    method: number;
    compSize: number;
    uncompSize: number;
    localHeaderOffset: number;
    directory: boolean;
}

const EOCD_SIG = 0x06054b50;
const CEN_SIG = 0x02014b50;
const LOC_SIG = 0x04034b50;

export const UFF_MAX_CEN_BYTES = 8 * 1024 * 1024;
export const UFF_MAX_ENTRIES = 2_048;
export const UFF_MAX_ENTRY_BYTES = 256 * 1024 * 1024;
export const UFF_MAX_METADATA_ENTRY_BYTES = 16 * 1024 * 1024;
export const UFF_MAX_COMPRESSION_RATIO = 100;
const UFF_RATIO_CHECK_MIN_BYTES = 1 * 1024 * 1024;

export interface ReadUffEntryOptions {
    maxBytes?: number;
    maxCompressionRatio?: number;
    ratioCheckMinBytes?: number;
}

function sanitizeZipPath(raw: string): string {
    if (raw.includes('\0')) {
        throw new Error('Unsafe null byte in UFF archive entry name');
    }
    const normalized = raw.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '').trim();
    if (!normalized) {
        return '';
    }
    if (/^[a-zA-Z]:/.test(normalized)) {
        throw new Error(`Unsafe drive-qualified UFF archive entry path: ${raw}`);
    }
    for (const seg of normalized.split('/')) {
        if (seg === '.' || seg === '..') {
            throw new Error(`Unsafe relative path segment in UFF archive entry: ${raw}`);
        }
    }
    return normalized;
}

async function readStreamBounded(
    stream: ReadableStream<Uint8Array>,
    maxBytes: number,
    compSize: number,
    maxCompressionRatio: number,
    ratioCheckMinBytes: number,
    entryName: string,
): Promise<Uint8Array> {
    const reader = stream.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (!value || value.byteLength === 0) continue;

            totalBytes += value.byteLength;
            if (totalBytes > maxBytes) {
                await reader.cancel().catch(() => {});
                throw new Error(
                    `UFF archive entry '${entryName}' exceeds maximum permitted decompressed size (${maxBytes} B)`,
                );
            }
            if (
                maxCompressionRatio > 0
                && totalBytes > ratioCheckMinBytes
                && compSize > 0
                && totalBytes > compSize * maxCompressionRatio
            ) {
                await reader.cancel().catch(() => {});
                throw new Error(
                    `UFF archive entry '${entryName}' exceeds maximum permitted compression ratio (${maxCompressionRatio}x)`,
                );
            }
            chunks.push(value);
        }
    } finally {
        reader.releaseLock();
    }

    const out = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
        out.set(chunk, offset);
        offset += chunk.byteLength;
    }
    return out;
}

async function readZipEntriesFromBlob(blob: Blob): Promise<Map<string, ClientZipEntry>> {
    const totalSize = blob.size;
    if (totalSize < 22) {
        throw new Error('Invalid .uff file: smaller than ZIP header');
    }
    const tailLen = Math.min(totalSize, 65_557);
    const tailBuf = await blob.slice(totalSize - tailLen, totalSize).arrayBuffer();
    const tailView = new DataView(tailBuf);

    let eocdPos = -1;
    for (let i = tailLen - 22; i >= 0; i--) {
        if (tailView.getUint32(i, true) === EOCD_SIG) {
            const commentLen = tailView.getUint16(i + 20, true);
            if (i + 22 + commentLen <= tailLen) {
                eocdPos = i;
                break;
            }
        }
    }
    if (eocdPos < 0) {
        throw new Error('Invalid .uff file: ZIP Central Directory not found');
    }

    const cdSize = tailView.getUint32(eocdPos + 12, true);
    const cdOffset = tailView.getUint32(eocdPos + 16, true);
    if (cdSize > UFF_MAX_CEN_BYTES || cdOffset + cdSize > totalSize) {
        throw new Error(`Invalid or oversized UFF Central Directory (size=${cdSize}, offset=${cdOffset})`);
    }
    const cenBuf = await blob.slice(cdOffset, cdOffset + cdSize).arrayBuffer();
    const cenBytes = new Uint8Array(cenBuf);
    const cenView = new DataView(cenBuf);
    const decoder = new TextDecoder('utf-8');

    const map = new Map<string, ClientZipEntry>();
    let pos = 0;
    let entryCount = 0;
    while (pos + 46 <= cenBytes.byteLength) {
        if (cenView.getUint32(pos, true) !== CEN_SIG) break;
        if (++entryCount > UFF_MAX_ENTRIES) {
            throw new Error(`UFF archive exceeds maximum permitted entry count (${UFF_MAX_ENTRIES})`);
        }
        const method = cenView.getUint16(pos + 10, true);
        const compSize = cenView.getUint32(pos + 20, true);
        const uncompSize = cenView.getUint32(pos + 24, true);
        const nameLen = cenView.getUint16(pos + 28, true);
        const extraLen = cenView.getUint16(pos + 30, true);
        const commentLen = cenView.getUint16(pos + 32, true);
        const localHeaderOffset = cenView.getUint32(pos + 42, true);

        if (pos + 46 + nameLen + extraLen + commentLen > cenBytes.byteLength) {
            throw new Error('Truncated UFF Central Directory entry');
        }

        const rawName = decoder.decode(cenBytes.subarray(pos + 46, pos + 46 + nameLen));
        const directory = rawName.endsWith('/') || rawName.endsWith('\\');
        const cleanName = sanitizeZipPath(rawName);
        if (cleanName) {
            map.set(cleanName, {
                name: cleanName,
                method,
                compSize,
                uncompSize,
                localHeaderOffset,
                directory,
            });
        }
        pos += 46 + nameLen + extraLen + commentLen;
    }
    return map;
}

export async function readLocalUffEntryBytes(
    file: Blob,
    entryName: string,
    options: ReadUffEntryOptions = {},
): Promise<Uint8Array> {
    const maxBytes = options.maxBytes ?? UFF_MAX_ENTRY_BYTES;
    const maxCompressionRatio = options.maxCompressionRatio ?? UFF_MAX_COMPRESSION_RATIO;
    const ratioCheckMinBytes = options.ratioCheckMinBytes ?? UFF_RATIO_CHECK_MIN_BYTES;

    const entries = await readZipEntriesFromBlob(file);
    const target = entries.get(sanitizeZipPath(entryName));
    if (!target || target.directory) {
        throw new Error(`UFF archive entry not found: ${entryName}`);
    }
    if (target.uncompSize > maxBytes) {
        throw new Error(
            `UFF archive entry '${entryName}' (${target.uncompSize} B) exceeds maximum permitted size (${maxBytes} B)`,
        );
    }
    if (target.localHeaderOffset + 30 > file.size) {
        throw new Error(`Out-of-bounds local ZIP header for ${entryName}`);
    }
    const locBuf = await file.slice(target.localHeaderOffset, target.localHeaderOffset + 30).arrayBuffer();
    const locView = new DataView(locBuf);
    if (locView.getUint32(0, true) !== LOC_SIG) {
        throw new Error(`Invalid local ZIP header for ${entryName}`);
    }
    const nameLen = locView.getUint16(26, true);
    const extraLen = locView.getUint16(28, true);
    const dataStart = target.localHeaderOffset + 30 + nameLen + extraLen;
    if (dataStart < 0 || dataStart + target.compSize > file.size) {
        throw new Error(`Out-of-bounds UFF entry payload for ${entryName}`);
    }
    const compBlob = file.slice(dataStart, dataStart + target.compSize);

    if (target.method === 0) {
        if (target.compSize > maxBytes) {
            throw new Error(
                `UFF archive entry '${entryName}' (${target.compSize} B) exceeds maximum permitted size (${maxBytes} B)`,
            );
        }
        return new Uint8Array(await compBlob.arrayBuffer());
    }
    if (target.method === 8) {
        const ds = new DecompressionStream('deflate-raw');
        const stream = compBlob.stream().pipeThrough(ds);
        return readStreamBounded(
            stream,
            maxBytes,
            target.compSize,
            maxCompressionRatio,
            ratioCheckMinBytes,
            entryName,
        );
    }
    throw new Error(`Unsupported ZIP compression method ${target.method} for ${entryName}`);
}

function resolveClientUri(
    entries: Map<string, ClientZipEntry>,
    eventId: string,
    rawUri: string,
): ClientZipEntry | null {
    const clean = sanitizeZipPath(rawUri);
    if (!clean) return null;
    const direct = entries.get(clean);
    if (direct && !direct.directory) return direct;
    if (eventId) {
        const compact = eventId.replace(/-/g, '');
        for (const prefix of [`event${compact}`, `event-${eventId}`, eventId, compact]) {
            const cand = entries.get(`${prefix}/${clean}`);
            if (cand && !cand.directory) return cand;
        }
    }
    const suffix = `/${clean}`;
    for (const entry of entries.values()) {
        if (!entry.directory && (entry.name.toLowerCase() === clean.toLowerCase() || entry.name.endsWith(suffix))) {
            return entry;
        }
    }
    return null;
}

interface XmlNode {
    localName: string;
    namespaceURI: string;
    children: XmlNode[];
    textContent: string;
}

const UFF_MAX_XML_DEPTH = 32;
const UFF_MAX_XML_NODES = 50_000;

function decodeXmlEntities(raw: string): string {
    if (!raw.includes('&')) return raw;
    return raw.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (_m, ent: string) => {
        if (ent === 'amp') return '&';
        if (ent === 'lt') return '<';
        if (ent === 'gt') return '>';
        if (ent === 'quot') return '"';
        if (ent === 'apos') return "'";
        const code = ent.startsWith('#x')
            ? Number.parseInt(ent.slice(2), 16)
            : Number.parseInt(ent.slice(1), 10);
        if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return '';
        try {
            return String.fromCodePoint(code);
        } catch {
            return '';
        }
    });
}

export function extractXmlnsFromAttributes(attrSource: string, rawTagName = ''): string {
    if (!attrSource) return '';
    const colonIdx = rawTagName.indexOf(':');
    const tagPrefix = colonIdx > 0 ? rawTagName.slice(0, colonIdx) : '';

    let defaultXmlns: string | null = null;
    const prefixedXmlns = new Map<string, string>();
    let firstNonXsiFallback: string | null = null;
    let firstAnyFallback: string | null = null;

    const attrRe = /([A-Za-z_][\w.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let match: RegExpExecArray | null;
    while ((match = attrRe.exec(attrSource)) !== null) {
        const attrName = match[1]!;
        const value = decodeXmlEntities(match[2] ?? match[3] ?? '');
        if (attrName === 'xmlns') {
            if (defaultXmlns === null) {
                defaultXmlns = value;
            }
        } else if (attrName.startsWith('xmlns:')) {
            const prefix = attrName.slice(6);
            if (prefix && !prefixedXmlns.has(prefix)) {
                prefixedXmlns.set(prefix, value);
            }
            if (firstAnyFallback === null) {
                firstAnyFallback = value;
            }
            if (
                firstNonXsiFallback === null &&
                prefix.toLowerCase() !== 'xsi' &&
                value !== 'http://www.w3.org/2001/XMLSchema-instance'
            ) {
                firstNonXsiFallback = value;
            }
        }
    }

    if (tagPrefix) {
        const bound = prefixedXmlns.get(tagPrefix);
        if (bound !== undefined) {
            return bound;
        }
        if (defaultXmlns !== null) {
            return defaultXmlns;
        }
    } else if (defaultXmlns !== null) {
        return defaultXmlns;
    }

    return firstNonXsiFallback ?? firstAnyFallback ?? '';
}

function stripXmlNamespacePrefix(tagName: string): string {
    const colonIdx = tagName.indexOf(':');
    return colonIdx >= 0 ? tagName.slice(colonIdx + 1) : tagName;
}

/**
 * Pure TypeScript, depth-bounded, zero-DOM XML tree parser for WCO UFF manifests.
 * Rejects DOCTYPE/ENTITY declarations and avoids browser DOMParser sinks completely.
 */
function parseUffXmlSafely(xml: string, fileName: string): XmlNode {
    const src = xml.charCodeAt(0) === 0xfeff ? xml.slice(1) : xml;
    if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(src)) {
        throw new Error(`Rejected unsafe XML declaration in '${fileName}'`);
    }

    const len = src.length;
    let pos = 0;
    let nodeCount = 0;
    let root: XmlNode | null = null;
    const stack: { node: XmlNode; textParts: string[] }[] = [];

    const appendText = (text: string) => {
        if (stack.length > 0 && text.length > 0) {
            stack[stack.length - 1]!.textParts.push(text);
        }
    };

    while (pos < len) {
        const lt = src.indexOf('<', pos);
        if (lt < 0) {
            appendText(decodeXmlEntities(src.slice(pos)));
            break;
        }
        if (lt > pos) {
            appendText(decodeXmlEntities(src.slice(pos, lt)));
        }

        if (src.startsWith('<!--', lt)) {
            const end = src.indexOf('-->', lt + 4);
            if (end < 0) throw new Error(`Unterminated XML comment in '${fileName}'`);
            pos = end + 3;
            continue;
        }
        if (src.startsWith('<![CDATA[', lt)) {
            const end = src.indexOf(']]>', lt + 9);
            if (end < 0) throw new Error(`Unterminated CDATA section in '${fileName}'`);
            appendText(src.slice(lt + 9, end));
            pos = end + 3;
            continue;
        }
        if (src.startsWith('<?', lt)) {
            const end = src.indexOf('?>', lt + 2);
            if (end < 0) throw new Error(`Unterminated processing instruction in '${fileName}'`);
            pos = end + 2;
            continue;
        }
        if (src.startsWith('<!', lt)) {
            throw new Error(`Rejected unsupported XML markup declaration in '${fileName}'`);
        }

        // Locate tag close `>` while respecting quoted attribute values
        let i = lt + 1;
        let quote = 0;
        while (i < len) {
            const ch = src.charCodeAt(i);
            if (quote !== 0) {
                if (ch === quote) quote = 0;
            } else if (ch === 34 || ch === 39) {
                quote = ch;
            } else if (ch === 62) {
                break;
            }
            i++;
        }
        if (i >= len) {
            throw new Error(`Unterminated XML tag in '${fileName}'`);
        }

        const inner = src.slice(lt + 1, i).trim();
        pos = i + 1;
        if (!inner) continue;

        if (inner.startsWith('/')) {
            const closingLocal = stripXmlNamespacePrefix(inner.slice(1).trim());
            const top = stack.pop();
            if (!top || top.node.localName !== closingLocal) {
                throw new Error(`Mismatched XML closing tag </${closingLocal}> in '${fileName}'`);
            }
            top.node.textContent = top.textParts.join('');
            continue;
        }

        const selfClosing = inner.endsWith('/');
        const tagBody = selfClosing ? inner.slice(0, -1).trim() : inner;
        const spaceIdx = tagBody.search(/\s/);
        const rawTagName = spaceIdx >= 0 ? tagBody.slice(0, spaceIdx) : tagBody;
        const attrPart = spaceIdx >= 0 ? tagBody.slice(spaceIdx + 1) : '';
        if (!rawTagName) continue;

        nodeCount++;
        if (nodeCount > UFF_MAX_XML_NODES) {
            throw new Error(`XML element count limit exceeded in '${fileName}'`);
        }
        if (stack.length >= UFF_MAX_XML_DEPTH) {
            throw new Error(`XML nesting depth limit (${UFF_MAX_XML_DEPTH}) exceeded in '${fileName}'`);
        }

        const node: XmlNode = {
            localName: stripXmlNamespacePrefix(rawTagName),
            namespaceURI: extractXmlnsFromAttributes(attrPart, rawTagName),
            children: [],
            textContent: '',
        };
        if (stack.length === 0) {
            if (root !== null) {
                throw new Error(`Multiple root XML elements in '${fileName}'`);
            }
            root = node;
        } else {
            stack[stack.length - 1]!.node.children.push(node);
        }
        if (!selfClosing) {
            stack.push({ node, textParts: [] });
        }
    }

    if (stack.length !== 0 || !root) {
        throw new Error(`Malformed or empty XML document in '${fileName}'`);
    }
    return root;
}

function localTagName(el: XmlNode): string {
    return el.localName;
}

function firstChildEl(parent: XmlNode | null | undefined, localName: string): XmlNode | null {
    if (!parent) return null;
    const target = localName.toLowerCase();
    for (let i = 0; i < parent.children.length; i++) {
        const c = parent.children[i]!;
        if (localTagName(c).toLowerCase() === target) return c;
    }
    return null;
}

function childEls(parent: XmlNode | null | undefined, localName: string): XmlNode[] {
    if (!parent) return [];
    const target = localName.toLowerCase();
    const out: XmlNode[] = [];
    for (let i = 0; i < parent.children.length; i++) {
        const c = parent.children[i]!;
        if (localTagName(c).toLowerCase() === target) out.push(c);
    }
    return out;
}

function childText(parent: XmlNode | null | undefined, localName: string): string {
    const el = firstChildEl(parent, localName);
    return el?.textContent?.trim() ?? '';
}

function numOrNull(raw: string): number | null {
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
}

export async function parseLocalUffFile(file: File): Promise<{
    metadata: UffCaseMetadata;
    embeddedN42File: File | null;
}> {
    const entries = await readZipEntriesFromBlob(file);
    const decoder = new TextDecoder('utf-8');

    let uffVersion = '';
    if (entries.has('version')) {
        uffVersion = decoder.decode(
            await readLocalUffEntryBytes(file, 'version', { maxBytes: 1024 }),
        ).trim();
    }

    let rootXmlEntry: ClientZipEntry | null = null;
    for (const e of entries.values()) {
        if (!e.directory && !e.name.includes('/') && e.name.toLowerCase().endsWith('.xml') && !e.name.toLowerCase().endsWith('.n42')) {
            rootXmlEntry = e;
            break;
        }
    }
    if (!rootXmlEntry) {
        throw new Error(`Invalid .uff package '${file.name}': missing root <uuid>.xml`);
    }

    const xmlString = decoder.decode(
        await readLocalUffEntryBytes(file, rootXmlEntry.name, { maxBytes: UFF_MAX_METADATA_ENTRY_BYTES }),
    );
    const root = parseUffXmlSafely(xmlString, file.name);
    if (!root || localTagName(root).toLowerCase() !== 'uff') {
        throw new Error(`Invalid WCO UFF XML root element in '${file.name}'`);
    }

    const xmlId = childText(root, 'Id');
    if (!uffVersion) {
        uffVersion = (root.namespaceURI?.includes('UFF3') || xmlId) ? '3.0' : '2.0';
    }
    const uffUuid =
        xmlId.toLowerCase() ||
        extractUffUuidFromOmniboxInput(rootXmlEntry.name) ||
        extractUffUuidFromOmniboxInput(file.name) ||
        rootXmlEntry.name.replace(/\.xml$/i, '').toLowerCase();

    const targetEl = firstChildEl(root, 'Target');
    const scanEl = firstChildEl(root, 'Scan');
    const analysisEl = firstChildEl(root, 'Analysis');
    const targetEventId = childText(targetEl, 'EventId');
    const scanEventId = childText(scanEl, 'EventId');

    const xraySys = firstChildEl(scanEl, 'XraySystem');
    const inspSys = firstChildEl(targetEl, 'InspectionSystem');
    const scannerId = childText(xraySys, 'Identifier') || childText(inspSys, 'Identifier');
    const scannerManufacturer = childText(xraySys, 'Manufacturer') || childText(inspSys, 'Manufacturer');
    const scannerModel = childText(xraySys, 'ModelName') || childText(inspSys, 'ModelName');
    const scannerSerial = childText(xraySys, 'SerialNumber') || childText(inspSys, 'SerialNumber');
    const country = childText(xraySys, 'Country');
    const locEl = firstChildEl(xraySys, 'Location');
    const latitude = numOrNull(childText(locEl, 'Latitude'));
    const longitude = numOrNull(childText(locEl, 'Longitude'));
    const scannerCaseId = childText(scanEl, 'ScannerCaseId');
    const scanTimestamp = childText(scanEl, 'TimeStamp') || childText(targetEl, 'TimeStamp');
    const parsedEpoch = Date.parse(scanTimestamp);
    const scanEpochMillis = Number.isFinite(parsedEpoch) ? parsedEpoch : file.lastModified || Date.now();
    const scanDurationMs = numOrNull(childText(scanEl, 'Duration'));

    const vehicleEl = firstChildEl(targetEl, 'Vehicle');
    const containerEl = firstChildEl(vehicleEl, 'Container');
    const containerNum = childText(containerEl, 'ContainerNum');
    const containerWeightKg = numOrNull(childText(containerEl, 'Weight'));
    const containerLengthFt = numOrNull(childText(containerEl, 'Length'));
    const frontPlateNum = childText(vehicleEl, 'FrontPlateNum');
    const vehicleType = childText(vehicleEl, 'VehicleType');
    const vehicleWeightKg = numOrNull(childText(vehicleEl, 'Weight'));

    let declaration: UffDeclarationInfo | null = null;
    const declEl = firstChildEl(containerEl, 'Declaration');
    if (declEl) {
        const consignorCo = firstChildEl(firstChildEl(declEl, 'Consignor'), 'Company');
        const consigneeCo = firstChildEl(firstChildEl(declEl, 'Consignee'), 'Company');
        const goodsEl = firstChildEl(declEl, 'GoodsDescription');
        const addrSummary = (addr: XmlNode | null) =>
            [childText(addr, 'City'), childText(addr, 'State'), childText(addr, 'Country')].filter(Boolean).join(', ');
        declaration = {
            customsId: childText(declEl, 'CustomsId'),
            consignorName: childText(consignorCo, 'Name'),
            consignorLocation: addrSummary(firstChildEl(consignorCo, 'Address')),
            consigneeName: childText(consigneeCo, 'Name'),
            consigneeLocation: addrSummary(firstChildEl(consigneeCo, 'Address')),
            hsCode: childText(goodsEl, 'HSCode'),
            goodsDescription: childText(goodsEl, 'Description'),
            unit: childText(goodsEl, 'Unit'),
            quantity: numOrNull(childText(goodsEl, 'Quantity')),
        };
    }

    let manifestEntryPath = '';
    let manifestSizeBytes = 0;
    for (const docEl of childEls(targetEl, 'Document')) {
        const uri = childText(docEl, 'URI');
        const docType = childText(docEl, 'Type');
        if (uri && (docType.toLowerCase() === 'manifest' || uri.toLowerCase().endsWith('.pdf'))) {
            const res = resolveClientUri(entries, targetEventId, uri);
            if (res) {
                manifestEntryPath = res.name;
                manifestSizeBytes = res.uncompSize;
                break;
            }
        }
    }

    const normSet = new Set<string>();
    const dispSet = new Set<string>();
    const addVeh = (v: string) => {
        const t = v.trim();
        if (!t) return;
        const n = normalizeVehicleId(t);
        if (n) {
            normSet.add(n);
            dispSet.add(t);
        }
    };
    addVeh(containerNum);
    addVeh(frontPlateNum);

    const ocrResults: UffOcrResultInfo[] = [];
    for (const ocrEl of childEls(scanEl, 'OcrResult')) {
        const val = childText(ocrEl, 'Value');
        addVeh(val);
        const outEl = firstChildEl(ocrEl, 'OutputFile');
        const imgUri = childText(outEl, 'URI');
        const imgRes = imgUri ? resolveClientUri(entries, scanEventId, imgUri) : null;
        ocrResults.push({
            ocrType: childText(ocrEl, 'OcrType'),
            value: val,
            normalizedValue: normalizeVehicleId(val),
            confidence: numOrNull(childText(ocrEl, 'Confidence')),
            plateLocation: childText(ocrEl, 'PlateLocation'),
            view: childText(outEl, 'View'),
            imageEntryPath: imgRes ? imgRes.name : '',
            containerType: childText(firstChildEl(ocrEl, 'CcrDetail'), 'ContainerType'),
        });
    }

    const radiationFiles: UffRadiationFileInfo[] = [];
    for (const outEl of childEls(scanEl, 'OutputFile')) {
        const t = childText(outEl, 'Type');
        const uri = childText(outEl, 'URI');
        if (uri && (t.toLowerCase() === 'radiationdetection' || uri.toLowerCase().endsWith('.n42'))) {
            const r = resolveClientUri(entries, scanEventId, uri);
            if (r) {
                radiationFiles.push({
                    fileId: childText(outEl, 'FileId'),
                    entryPath: r.name,
                    sizeBytes: r.uncompSize,
                    type: t || 'RadiationDetection',
                });
            }
        }
    }

    const xrayFiles: XRayFileInfo[] = [];
    for (const xrEl of childEls(scanEl, 'XRayFile')) {
        const uri = childText(xrEl, 'URI');
        const xrMeta = resolveClientUri(entries, scanEventId, uri);
        if (!xrMeta) continue;
        const energiesMeV = childEls(xrEl, 'Energy')
            .map((e) => numOrNull(e.textContent?.trim() ?? ''))
            .filter((n): n is number => n !== null);
        const speeds = childEls(xrEl, 'Speed')
            .map((e) => numOrNull(e.textContent?.trim() ?? ''))
            .filter((n): n is number => n !== null);
        const avgSpeed = speeds.length > 0 ? Math.round((speeds.reduce((a, b) => a + b, 0) / speeds.length) * 10) / 10 : null;

        const hemdInfoEl = firstChildEl(xrEl, 'HEMDInfo');
        const hemdUri = childText(hemdInfoEl, 'HEMDFileURI');
        const hmMeta = hemdUri ? resolveClientUri(entries, scanEventId, hemdUri) : null;
        const zMaps: HemdZMapBand[] = [];
        const hemdMapEl = firstChildEl(hemdInfoEl, 'HEMDMap');
        for (const zmEl of childEls(hemdMapEl, 'ZMap')) {
            const ps = numOrNull(childText(zmEl, 'PaletteStart'));
            const pe = numOrNull(childText(zmEl, 'PaletteEnd'));
            if (ps !== null && pe !== null) {
                zMaps.push({
                    name: childText(zmEl, 'Name'),
                    paletteStart: ps,
                    paletteEnd: pe,
                    effectiveZStart: numOrNull(childText(zmEl, 'EffectiveZStart')) ?? 0,
                    effectiveZEnd: numOrNull(childText(zmEl, 'EffectiveZEnd')) ?? 0,
                });
            }
        }
        xrayFiles.push({
            fileId: childText(xrEl, 'FileId'),
            entryPath: xrMeta.name,
            sizeBytes: xrMeta.uncompSize,
            view: childText(xrEl, 'View'),
            modality: childText(xrEl, 'Modality'),
            scanningMode: childText(xrEl, 'ScanningMode'),
            energiesMeV,
            horizontalPixelSizeMm: numOrNull(childText(xrEl, 'HorizontalPixelSize')),
            verticalPixelSizeMm: numOrNull(childText(xrEl, 'VerticalPixelSize')),
            averageSpeedMmPerSec: avgSpeed,
            hemdEntryPath: hmMeta ? hmMeta.name : '',
            hemdSizeBytes: hmMeta ? hmMeta.uncompSize : 0,
            zMaps,
        });
    }

    const annotations: UffAnnotationInfo[] = [];
    for (const annEl of childEls(analysisEl, 'Annotation')) {
        const bbEl = firstChildEl(annEl, 'BoundingBox');
        if (!bbEl) continue;
        const top = numOrNull(childText(bbEl, 'Top'));
        const left = numOrNull(childText(bbEl, 'Left'));
        const bottom = numOrNull(childText(bbEl, 'Bottom'));
        const right = numOrNull(childText(bbEl, 'Right'));
        if (top === null || left === null || bottom === null || right === null) continue;
        annotations.push({
            annotationId: childText(annEl, 'AnnotationId'),
            description: childText(annEl, 'Description'),
            comment: childText(annEl, 'Comment'),
            confidence: numOrNull(childText(annEl, 'Confidence')),
            fileUri: childText(annEl, 'FileURI'),
            shape: childText(annEl, 'Shape') || 'Rectangle',
            top,
            left,
            bottom,
            right,
        });
    }

    const previewEntry = entries.get('preview.jpg') ?? null;

    let embeddedN42File: File | null = null;
    if (radiationFiles.length > 0) {
        const rad = radiationFiles[0]!;
        const n42Bytes = await readLocalUffEntryBytes(file, rad.entryPath, { maxBytes: UFF_MAX_METADATA_ENTRY_BYTES });
        const shortName = `uff-spectrum-${uffUuid}.n42`;
        embeddedN42File = new File([n42Bytes as unknown as BlobPart], shortName, { type: 'application/xml' });
    }

    return {
        metadata: {
            uffUuid,
            uffVersion,
            archiveFileName: file.name,
            relativePath: file.name,
            archiveSizeBytes: file.size,
            archiveMtimeMillis: file.lastModified || Date.now(),
            scannerId,
            scannerManufacturer,
            scannerModel,
            scannerSerial,
            scannerCaseId,
            country,
            latitude,
            longitude,
            scanTimestamp,
            scanEpochMillis,
            scanDurationMs,
            containerNum,
            frontPlateNum,
            vehicleType,
            containerWeightKg,
            vehicleWeightKg,
            containerLengthFt,
            allNormalizedVehicleIds: Array.from(normSet),
            allDisplayVehicleIds: Array.from(dispSet),
            ocrResults,
            declaration,
            manifestEntryPath,
            manifestSizeBytes,
            radiationFiles,
            xrayFiles,
            analysisAssessment: childText(analysisEl, 'Assessment'),
            analysisResult: childText(analysisEl, 'Result'),
            analysisAlgorithmName: childText(firstChildEl(analysisEl, 'Algorithm'), 'Name'),
            analysisVendor: childText(firstChildEl(analysisEl, 'Algorithm'), 'Vendor'),
            annotations,
            previewEntryPath: previewEntry ? previewEntry.name : '',
            previewSizeBytes: previewEntry ? previewEntry.uncompSize : 0,
        },
        embeddedN42File,
    };
}
