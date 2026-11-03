import { Injectable } from '@angular/core';
import type { PendingGarment } from '../pages/wardrobe-form/wardrobe-form';

type DraftItem = Omit<PendingGarment, 'thumbnail'>;

interface GarmentDraft {
  accountId: string;
  expiresAt: number;
  items: DraftItem[];
}

const DRAFT_LIFETIME = 24 * 60 * 60 * 1000;
const STORE = 'drafts';

@Injectable({providedIn: 'root'})
export class GarmentDraftStore {
  private database?: Promise<IDBDatabase>;

  async load(accountId: string): Promise<DraftItem[]> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readwrite');
      const store = transaction.objectStore(STORE);
      const request = store.get(accountId);
      let items: DraftItem[] = [];
      request.onsuccess = () => {
        const draft = request.result as GarmentDraft | undefined;
        if (!draft) return;
        if (draft.expiresAt <= Date.now()) store.delete(accountId);
        else items = draft.items;
      };
      transaction.oncomplete = () => resolve(items);
      transaction.onabort = () => reject(transaction.error);
    });
  }

  async save(accountId: string, items: DraftItem[]): Promise<void> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readwrite');
      const store = transaction.objectStore(STORE);
      if (items.length) {
        store.put({accountId, expiresAt: Date.now() + DRAFT_LIFETIME, items} satisfies GarmentDraft);
      } else {
        store.delete(accountId);
      }
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
  }

  private open(): Promise<IDBDatabase> {
    return this.database ??= new Promise((resolve, reject) => {
      const request = indexedDB.open('drixer-garment-drafts', 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE, {keyPath: 'accountId'});
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
}
