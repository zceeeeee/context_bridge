/**
 * Create an ImportProgressInfo with computed percent.
 */
export function createProgressInfo(phase, total, processed, skipped, failed, errors, currentFile, platform) {
    const effectiveTotal = Math.max(total, processed + skipped + failed);
    const percent = effectiveTotal > 0
        ? Math.round(((processed + skipped) / effectiveTotal) * 100)
        : 0;
    return {
        phase,
        total,
        processed,
        skipped,
        failed,
        errors,
        currentFile,
        platform,
        percent: Math.min(percent, 100),
    };
}
//# sourceMappingURL=progress.js.map