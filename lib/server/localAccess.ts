import { promises as fs } from 'node:fs';
import path from 'node:path';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { TravelError, check } from '../domain/itinerary.ts';
const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
export async function bridgeToken() {
    const directory = process.env.TRAVEL_STORY_DATA_DIR || path.join(process.cwd(), 'data');
    await fs.mkdir(directory, { recursive: true });
    const file = path.join(directory, 'mcp-token');
    try {
        await fs.writeFile(file, randomBytes(32).toString('hex'), { flag: 'wx', mode: 0o600 });
    }
    catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'EEXIST')
            throw e;
    }
    return (await fs.readFile(file, 'utf8')).trim();
}
export async function assertLocalRequest(req: Request, options: {
    mcp?: boolean;
} = {}) {
    let host: URL;
    try {
        host = new URL(`http://${req.headers.get('host') || ''}`);
    }
    catch {
        throw new TravelError('ACCESS_DENIED', 'Invalid Host');
    }
    const editorOrigin = process.env.TRAVEL_STORY_EDITOR_ORIGIN;
    const editor = editorOrigin ? new URL(editorOrigin) : null;
    const isLocal = localHosts.has(host.hostname);
    const origin = req.headers.get('origin');
    const editorHostMatches = editor && host.hostname === editor.hostname &&
        (!host.port || host.port === (editor.port || (editor.protocol === 'https:' ? '443' : '80')));
    const referer = req.headers.get('referer');
    let refererOrigin: string | undefined;
    if (referer) {
        try { refererOrigin = new URL(referer).origin; } catch { /* Invalid referer cannot establish the editor origin. */ }
    }
    // The authenticated preview gateway can replace Host with an upstream address.
    const sameOriginBrowser = req.headers.get('sec-fetch-site') === 'same-origin';
    const editorBrowserMatches = editor && sameOriginBrowser &&
        (origin === editor.origin || (!origin && refererOrigin === editor.origin));
    const remoteEditor = !options.mcp && (editorHostMatches || editorBrowserMatches ||
        (isLocal && editor && origin === editor.origin));
    check(remoteEditor || isLocal, 'ACCESS_DENIED', 'Local connections only');
    if (remoteEditor && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
        check(origin === editor?.origin, 'ACCESS_DENIED', 'Editor origin required');
    }
    if (origin) {
        let parsed: URL;
        try {
            parsed = new URL(origin);
        }
        catch {
            throw new TravelError('ACCESS_DENIED', 'Invalid Origin');
        }
        check(remoteEditor ? parsed.origin === editor?.origin : parsed.host === host.host && ['http:', 'https:'].includes(parsed.protocol), 'ACCESS_DENIED', 'Cross-origin access denied');
    }
    if (options.mcp) {
        const expected = Buffer.from(`Bearer ${await bridgeToken()}`), actual = Buffer.from(req.headers.get('authorization') || '');
        check(actual.length === expected.length && timingSafeEqual(actual, expected), 'ACCESS_DENIED', 'MCP bridge token required');
    }
}
export function errorResponse(error: unknown) { const e = error as {
    code?: string;
    message?: string;
}; const code = e.code ?? 'INTERNAL_ERROR'; const status = code === 'ACCESS_DENIED' ? 403 : code === 'REVISION_CONFLICT' || code === 'IMPORT_CONFLICT' ? 409 : code.endsWith('NOT_FOUND') ? 404 : code === 'STORAGE_CORRUPT' || code === 'INTERNAL_ERROR' ? 500 : 400; return Response.json({ error: { code, message: e.message ?? 'Request failed' } }, { status }); }
