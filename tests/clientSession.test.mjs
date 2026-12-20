import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getStoredActiveRole,
  getStoredCurrentUser,
  setStoredActiveRole,
  setStoredCurrentUser,
} from '@/lib/clientSession';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
}

test('clientSession mengelola user aktif dan peran demo di storage tanpa skrip legacy', () => {
  const prevWindow = globalThis.window;
  globalThis.window = {
    sessionStorage: createMemoryStorage(),
    localStorage: createMemoryStorage(),
    dispatchEvent: () => true,
  };

  try {
    assert.equal(getStoredCurrentUser(), null);
    setStoredCurrentUser({
      kujangId: 'KJG-991024',
      nip: 'PK-2024-8841',
      name: 'Budi Pratama, S.T.',
      department: 'Rekayasa',
      role: 'Karyawan',
      roleKey: 'karyawan',
    });
    const loaded = getStoredCurrentUser();
    assert.equal(loaded?.nip, 'PK-2024-8841');

    setStoredActiveRole('admin');
    assert.equal(getStoredActiveRole(), 'admin');

    setStoredCurrentUser(null);
    setStoredActiveRole(null);
    assert.equal(getStoredCurrentUser(), null);
    assert.equal(getStoredActiveRole(), null);
  } finally {
    globalThis.window = prevWindow;
  }
});
