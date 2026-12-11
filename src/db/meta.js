export async function getMeta(db, key) {
    const rec = await db.meta.get(key);
    return rec?.value;
}
export async function setMeta(db, key, value) {
    await db.meta.put({ key, value });
}
