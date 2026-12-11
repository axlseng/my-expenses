/**
 * Categories and payment methods: add, edit, reorder, archive, restore, delete.
 * Every multi-record change runs in one database transaction (all or nothing).
 */
import type { ExpensesDB } from '../db/database';
import type { Category, PaymentMethod } from '../domain/types';
import { now } from '../lib/clock';
import { newId } from '../lib/ids';
import { UserError } from './errors';
import { reconcileRecurring } from './recurring';

export const MAX_NAME_LENGTH = 40;

export function normaliseName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

const nameKey = (name: string) => normaliseName(name).toLocaleLowerCase();

export function isValidHexColour(c: unknown): c is string {
  return typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c);
}

function checkName(name: string, kind: string): string {
  const n = normaliseName(name);
  if (!n) throw new UserError(`Enter a ${kind} name`);
  if (n.length > MAX_NAME_LENGTH) throw new UserError(`Name is too long (max ${MAX_NAME_LENGTH} characters)`);
  return n;
}

function ensureUnique<T extends { id: string; name: string }>(all: T[], name: string, selfId: string | null, kind: string) {
  const k = nameKey(name);
  const clash = all.find((x) => x.id !== selfId && nameKey(x.name) === k);
  if (clash) throw new UserError(`A ${kind} called “${clash.name}” already exists${'archived' in clash && clash.archived ? ' (archived)' : ''}`);
}

function nextSortOrder(items: Array<{ archived: boolean; sortOrder: number }>): number {
  let max = -1;
  for (const i of items) if (!i.archived && i.sortOrder > max) max = i.sortOrder;
  return max + 1;
}

// ---------------------------------------------------------------- categories

export interface CategoryInput {
  name: string;
  emoji: string;
  colour: string;
}

function checkCategoryInput(input: CategoryInput): CategoryInput {
  const name = checkName(input.name, 'category');
  const emoji = input.emoji.trim() || '📦';
  if ([...emoji].length > 8) throw new UserError('Choose a single emoji');
  if (!isValidHexColour(input.colour)) throw new UserError('Choose a colour');
  return { name, emoji, colour: input.colour.toUpperCase() };
}

export async function addCategory(db: ExpensesDB, input: CategoryInput): Promise<Category> {
  const clean = checkCategoryInput(input);
  return db.transaction('rw', db.categories, async () => {
    const all = await db.categories.toArray();
    ensureUnique(all, clean.name, null, 'category');
    const t = now();
    const cat: Category = { id: newId(), ...clean, sortOrder: nextSortOrder(all), archived: false, createdAt: t, updatedAt: t };
    await db.categories.add(cat);
    return cat;
  });
}

export async function updateCategory(db: ExpensesDB, id: string, input: CategoryInput): Promise<void> {
  const clean = checkCategoryInput(input);
  await db.transaction('rw', db.categories, async () => {
    const all = await db.categories.toArray();
    if (!all.some((c) => c.id === id)) throw new UserError('This category no longer exists');
    ensureUnique(all, clean.name, id, 'category');
    await db.categories.update(id, { ...clean, updatedAt: now() });
  });
}

/** Saves a new order for the active categories (IDs in display order) in one operation. */
export async function reorderCategories(db: ExpensesDB, orderedIds: string[]): Promise<void> {
  await db.transaction('rw', db.categories, async () => {
    const active = (await db.categories.toArray()).filter((c) => !c.archived);
    const known = new Set(active.map((c) => c.id));
    const ids = orderedIds.filter((id) => known.has(id));
    // Anything not mentioned keeps its relative order at the end.
    for (const c of active.sort((a, b) => a.sortOrder - b.sortOrder)) if (!ids.includes(c.id)) ids.push(c.id);
    const t = now();
    await Promise.all(ids.map((id, i) => db.categories.update(id, { sortOrder: i, updatedAt: t })));
  });
}

/**
 * Archives a category. Due recurring expenses are generated first; afterwards recurring
 * expenses and favourites using it are flagged for review. Returns how many templates are affected.
 */
export async function archiveCategory(db: ExpensesDB, id: string): Promise<number> {
  await reconcileRecurring(db);
  await db.transaction('rw', db.categories, async () => {
    const c = await db.categories.get(id);
    if (!c) throw new UserError('This category no longer exists');
    await db.categories.update(id, { archived: true, updatedAt: now() });
    await normaliseCategoryOrder(db);
  });
  await reconcileRecurring(db); // flags affected schedules
  const [s, f] = await Promise.all([
    db.schedules.filter((x) => x.status !== 'deleted' && x.categoryId === id).count(),
    db.favourites.filter((x) => x.categoryId === id).count(),
  ]);
  return s + f;
}

export async function restoreCategory(db: ExpensesDB, id: string): Promise<void> {
  await db.transaction('rw', db.categories, async () => {
    const all = await db.categories.toArray();
    const c = all.find((x) => x.id === id);
    if (!c) throw new UserError('This category no longer exists');
    await db.categories.update(id, { archived: false, sortOrder: nextSortOrder(all), updatedAt: now() });
  });
}

async function normaliseCategoryOrder(db: ExpensesDB) {
  const active = (await db.categories.toArray()).filter((c) => !c.archived).sort((a, b) => a.sortOrder - b.sortOrder);
  await Promise.all(active.map((c, i) => (c.sortOrder === i ? null : db.categories.update(c.id, { sortOrder: i }))));
}

export interface ReferenceCounts {
  transactions: number;
  favourites: number;
  schedules: number;
  total: number;
}

export async function categoryReferences(db: ExpensesDB, id: string): Promise<ReferenceCounts> {
  const [transactions, favourites, schedules] = await Promise.all([
    db.transactions.where('categoryId').equals(id).count(),
    db.favourites.filter((f) => f.categoryId === id).count(),
    db.schedules.filter((s) => s.categoryId === id || s.revisions.some((r) => r.categoryId === id)).count(),
  ]);
  return { transactions, favourites, schedules, total: transactions + favourites + schedules };
}

/** Deletes a category that nothing refers to. Refuses if anything still uses it. */
export async function deleteCategory(db: ExpensesDB, id: string): Promise<void> {
  await db.transaction('rw', [db.categories, db.transactions, db.favourites, db.schedules], async () => {
    const refs = await categoryReferences(db, id);
    if (refs.total > 0) throw new UserError('This category is still used, so it cannot be deleted');
    await db.categories.delete(id);
    await normaliseCategoryOrder(db);
  });
}

/**
 * Moves every expense, favourite and recurring schedule from one category to another,
 * then deletes the old category. One atomic operation: either everything moves or nothing does.
 * Amounts and dates are never changed.
 */
export async function moveAndDeleteCategory(db: ExpensesDB, fromId: string, toId: string): Promise<number> {
  if (fromId === toId) throw new UserError('Choose a different category to move expenses to');
  return db.transaction('rw', [db.categories, db.transactions, db.favourites, db.schedules], async () => {
    const [from, to] = await Promise.all([db.categories.get(fromId), db.categories.get(toId)]);
    if (!from) throw new UserError('This category no longer exists');
    if (!to || to.archived) throw new UserError('Choose an active category to move expenses to');
    const t = now();
    const moved = await db.transactions.where('categoryId').equals(fromId).modify({ categoryId: toId });
    await db.favourites.filter((f) => f.categoryId === fromId).modify({ categoryId: toId, updatedAt: t });
    await db.schedules
      .filter((s) => s.categoryId === fromId || s.revisions.some((r) => r.categoryId === fromId))
      .modify((s) => {
        if (s.categoryId === fromId) s.categoryId = toId;
        s.revisions = s.revisions.map((r) => (r.categoryId === fromId ? { ...r, categoryId: toId } : r));
        s.updatedAt = t;
      });
    await db.categories.delete(fromId);
    await normaliseCategoryOrder(db);
    return moved;
  });
}

// ---------------------------------------------------------------- payment methods

export async function addPaymentMethod(db: ExpensesDB, name: string): Promise<PaymentMethod> {
  const clean = checkName(name, 'payment method');
  return db.transaction('rw', db.paymentMethods, async () => {
    const all = await db.paymentMethods.toArray();
    ensureUnique(all, clean, null, 'payment method');
    const t = now();
    const pm: PaymentMethod = { id: newId(), name: clean, sortOrder: nextSortOrder(all), archived: false, createdAt: t, updatedAt: t };
    await db.paymentMethods.add(pm);
    return pm;
  });
}

export async function renamePaymentMethod(db: ExpensesDB, id: string, name: string): Promise<void> {
  const clean = checkName(name, 'payment method');
  await db.transaction('rw', db.paymentMethods, async () => {
    const all = await db.paymentMethods.toArray();
    if (!all.some((p) => p.id === id)) throw new UserError('This payment method no longer exists');
    ensureUnique(all, clean, id, 'payment method');
    await db.paymentMethods.update(id, { name: clean, updatedAt: now() });
  });
}

export async function reorderPaymentMethods(db: ExpensesDB, orderedIds: string[]): Promise<void> {
  await db.transaction('rw', db.paymentMethods, async () => {
    const active = (await db.paymentMethods.toArray()).filter((p) => !p.archived);
    const known = new Set(active.map((p) => p.id));
    const ids = orderedIds.filter((id) => known.has(id));
    for (const p of active.sort((a, b) => a.sortOrder - b.sortOrder)) if (!ids.includes(p.id)) ids.push(p.id);
    const t = now();
    await Promise.all(ids.map((id, i) => db.paymentMethods.update(id, { sortOrder: i, updatedAt: t })));
  });
}

async function normalisePaymentOrder(db: ExpensesDB) {
  const active = (await db.paymentMethods.toArray()).filter((p) => !p.archived).sort((a, b) => a.sortOrder - b.sortOrder);
  await Promise.all(active.map((p, i) => (p.sortOrder === i ? null : db.paymentMethods.update(p.id, { sortOrder: i }))));
}

/** Archives a payment method (see archiveCategory). Returns how many templates are affected. */
export async function archivePaymentMethod(db: ExpensesDB, id: string): Promise<number> {
  await reconcileRecurring(db);
  await db.transaction('rw', db.paymentMethods, async () => {
    if (!(await db.paymentMethods.get(id))) throw new UserError('This payment method no longer exists');
    await db.paymentMethods.update(id, { archived: true, updatedAt: now() });
    await normalisePaymentOrder(db);
  });
  await reconcileRecurring(db);
  const [s, f] = await Promise.all([
    db.schedules.filter((x) => x.status !== 'deleted' && x.paymentMethodId === id).count(),
    db.favourites.filter((x) => x.paymentMethodId === id).count(),
  ]);
  return s + f;
}

export async function restorePaymentMethod(db: ExpensesDB, id: string): Promise<void> {
  await db.transaction('rw', db.paymentMethods, async () => {
    const all = await db.paymentMethods.toArray();
    if (!all.some((p) => p.id === id)) throw new UserError('This payment method no longer exists');
    await db.paymentMethods.update(id, { archived: false, sortOrder: nextSortOrder(all), updatedAt: now() });
  });
}

export async function paymentMethodReferences(db: ExpensesDB, id: string): Promise<ReferenceCounts> {
  const [transactions, favourites, schedules] = await Promise.all([
    db.transactions.where('paymentMethodId').equals(id).count(),
    db.favourites.filter((f) => f.paymentMethodId === id).count(),
    db.schedules.filter((s) => s.paymentMethodId === id || s.revisions.some((r) => r.paymentMethodId === id)).count(),
  ]);
  return { transactions, favourites, schedules, total: transactions + favourites + schedules };
}

/** Deletes an unused payment method. Used ones must be archived instead (history is never removed). */
export async function deletePaymentMethod(db: ExpensesDB, id: string): Promise<void> {
  await db.transaction('rw', [db.paymentMethods, db.transactions, db.favourites, db.schedules], async () => {
    const refs = await paymentMethodReferences(db, id);
    if (refs.total > 0) throw new UserError('This payment method is still used, so it cannot be deleted. Archive it instead.');
    await db.paymentMethods.delete(id);
    await normalisePaymentOrder(db);
  });
}
