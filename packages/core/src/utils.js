import { randomUUID } from 'crypto';
export function generateId() {
    return randomUUID();
}
export function formatDate(date = new Date()) {
    return date.toISOString();
}
export function safeJsonParse(json, fallback) {
    try {
        return JSON.parse(json);
    }
    catch {
        return fallback;
    }
}
//# sourceMappingURL=utils.js.map