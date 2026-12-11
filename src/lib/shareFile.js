export function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
export async function shareOrDownload(content, name, type) {
    const blob = new Blob([content], { type });
    let file = null;
    try {
        file = new File([blob], name, { type });
    }
    catch {
        file = null;
    }
    const nav = navigator;
    if (file && typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
        try {
            await nav.share({ files: [file], title: name });
            return 'shared';
        }
        catch (e) {
            const n = e?.name;
            if (n === 'AbortError')
                return 'cancelled';
            // NotAllowedError (tap expired) or unsupported type: fall back to a download.
        }
    }
    download(blob, name);
    return 'downloaded';
}
