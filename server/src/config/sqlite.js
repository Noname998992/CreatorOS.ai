import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { env } from './env.js';

export const SERVER_TIMESTAMP_SENTINEL = Object.freeze({ __op: 'serverTimestamp' });

export function makeArrayUnion(values) {
  return { __op: 'arrayUnion', values };
}

export function makeArrayRemove(values) {
  return { __op: 'arrayRemove', values };
}

let sqliteInstance = null;

function openSqlite(dbPath = env.sqlitePath) {
  if (sqliteInstance && dbPath === env.sqlitePath) return sqliteInstance;
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS documents (
      collection TEXT NOT NULL,
      id TEXT NOT NULL,
      data TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (collection, id)
    );
    CREATE INDEX IF NOT EXISTS idx_documents_collection ON documents(collection);
  `);
  if (dbPath === env.sqlitePath) sqliteInstance = db;
  return db;
}

function getField(obj, fieldPath) {
  if (!obj) return undefined;
  return fieldPath.split('.').reduce((acc, part) => (acc != null ? acc[part] : undefined), obj);
}

function applyFieldValue(existingValue, newValue) {
  if (newValue && typeof newValue === 'object' && !Array.isArray(newValue)) {
    if (newValue.__op === 'serverTimestamp') {
      return new Date().toISOString();
    }
    if (newValue.__op === 'arrayUnion') {
      const base = Array.isArray(existingValue) ? [...existingValue] : [];
      for (const v of newValue.values || []) {
        if (!base.includes(v)) base.push(v);
      }
      return base;
    }
    if (newValue.__op === 'arrayRemove') {
      const base = Array.isArray(existingValue) ? [...existingValue] : [];
      const toRemove = new Set(newValue.values || []);
      return base.filter((item) => !toRemove.has(item));
    }
  }
  return newValue;
}

function resolveDocumentValues(base, patch) {
  const result = { ...(base || {}) };
  for (const [key, val] of Object.entries(patch || {})) {
    if (val && typeof val === 'object' && !Array.isArray(val) && !val.__op) {
      result[key] = resolveDocumentValues(result[key], val);
    } else {
      result[key] = applyFieldValue(result[key], val);
    }
  }
  return result;
}

class LocalDocSnapshot {
  constructor(id, data) {
    this.id = id;
    this._data = data;
    this.exists = data !== null && data !== undefined;
  }

  data() {
    return this.exists ? JSON.parse(JSON.stringify(this._data)) : undefined;
  }
}

class LocalQuerySnapshot {
  constructor(docs) {
    this.docs = docs;
    this.size = docs.length;
    this.empty = docs.length === 0;
  }
}

class LocalDocRef {
  constructor(db, collectionName, id) {
    this.db = db;
    this.collectionName = collectionName;
    this.id = id;
  }

  async get() {
    const row = this.db
      .prepare('SELECT data FROM documents WHERE collection = ? AND id = ?')
      .get(this.collectionName, this.id);
    if (!row) return new LocalDocSnapshot(this.id, null);
    return new LocalDocSnapshot(this.id, JSON.parse(row.data));
  }

  async set(data, options = {}) {
    let nextData;
    if (options?.merge) {
      const current = await this.get();
      nextData = resolveDocumentValues(current.exists ? current.data() : {}, data);
    } else {
      nextData = resolveDocumentValues({}, data);
    }
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO documents (collection, id, data, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(collection, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`
      )
      .run(this.collectionName, this.id, JSON.stringify(nextData), now);
    return this;
  }

  async update(patch) {
    const current = await this.get();
    if (!current.exists) {
      throw new Error(`Document ${this.collectionName}/${this.id} not found`);
    }
    const nextData = resolveDocumentValues(current.data(), patch);
    const now = new Date().toISOString();
    this.db
      .prepare('UPDATE documents SET data = ?, updated_at = ? WHERE collection = ? AND id = ?')
      .run(JSON.stringify(nextData), now, this.collectionName, this.id);
    return this;
  }

  async delete() {
    this.db
      .prepare('DELETE FROM documents WHERE collection = ? AND id = ?')
      .run(this.collectionName, this.id);
    return this;
  }
}

class LocalQuery {
  constructor(db, collectionName, filters = [], orders = [], maxCount = null, takeFromEnd = false) {
    this.db = db;
    this.collectionName = collectionName;
    this.filters = filters;
    this.orders = orders;
    this.maxCount = maxCount;
    this.takeFromEnd = takeFromEnd;
  }

  where(field, op, value) {
    return new LocalQuery(
      this.db,
      this.collectionName,
      [...this.filters, { field, op, value }],
      this.orders,
      this.maxCount,
      this.takeFromEnd
    );
  }

  orderBy(field, direction = 'asc') {
    return new LocalQuery(
      this.db,
      this.collectionName,
      this.filters,
      [...this.orders, { field, direction }],
      this.maxCount,
      this.takeFromEnd
    );
  }

  limit(n) {
    return new LocalQuery(this.db, this.collectionName, this.filters, this.orders, n, false);
  }

  limitToLast(n) {
    return new LocalQuery(this.db, this.collectionName, this.filters, this.orders, n, true);
  }

  async get() {
    const rows = this.db
      .prepare('SELECT id, data FROM documents WHERE collection = ?')
      .all(this.collectionName);

    let items = rows.map((r) => ({ id: r.id, data: JSON.parse(r.data) }));

    for (const f of this.filters) {
      items = items.filter((item) => {
        const val = getField(item.data, f.field);
        if (f.op === '==') return val === f.value;
        if (f.op === '!=') return val !== f.value;
        if (f.op === 'array-contains') return Array.isArray(val) && val.includes(f.value);
        if (f.op === '>=') return val >= f.value;
        if (f.op === '<=') return val <= f.value;
        if (f.op === '>') return val > f.value;
        if (f.op === '<') return val < f.value;
        return false;
      });
    }

    if (this.orders.length > 0) {
      items.sort((a, b) => {
        for (const o of this.orders) {
          const av = getField(a.data, o.field) ?? '';
          const bv = getField(b.data, o.field) ?? '';
          if (av < bv) return o.direction === 'desc' ? 1 : -1;
          if (av > bv) return o.direction === 'desc' ? -1 : 1;
        }
        return 0;
      });
    }

    if (this.maxCount !== null) {
      items = this.takeFromEnd ? items.slice(-this.maxCount) : items.slice(0, this.maxCount);
    }

    const docs = items.map((item) => {
      const snap = new LocalDocSnapshot(item.id, item.data);
      snap.ref = new LocalDocRef(this.db, this.collectionName, item.id);
      return snap;
    });

    return new LocalQuerySnapshot(docs);
  }
}

class LocalCollectionRef extends LocalQuery {
  constructor(db, collectionName) {
    super(db, collectionName);
  }

  doc(id = null) {
    return new LocalDocRef(this.db, this.collectionName, id || crypto.randomUUID());
  }

  async add(data) {
    const id = crypto.randomUUID();
    const ref = this.doc(id);
    await ref.set(data);
    return ref;
  }
}

class LocalBatch {
  constructor() {
    this.ops = [];
  }

  update(ref, patch) {
    this.ops.push(() => ref.update(patch));
  }

  set(ref, data, options) {
    this.ops.push(() => ref.set(data, options));
  }

  delete(ref) {
    this.ops.push(() => ref.delete());
  }

  async commit() {
    for (const op of this.ops) {
      await op();
    }
  }
}

export class LocalFirestoreAdapter {
  constructor(dbPath = env.sqlitePath) {
    this.db = openSqlite(dbPath);
  }

  collection(name) {
    return new LocalCollectionRef(this.db, name);
  }

  batch() {
    return new LocalBatch();
  }
}

let adapter = null;

export function getLocalDb() {
  if (!adapter) {
    adapter = new LocalFirestoreAdapter();
  }
  return adapter;
}
