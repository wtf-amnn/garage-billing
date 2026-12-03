import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  BaseRecord,
  BillingDocumentWithItems,
  Customer,
  GarageProfile,
} from '../../types';

export const LOCAL_DB_NAME = 'garage-billing-db';
export const LOCAL_DB_VERSION = 1;

export interface GarageLocalDBSchema extends DBSchema {
  customers: {
    key: string;
    value: Customer;
  };
  garageProfile: {
    key: string;
    value: GarageProfile;
  };
  documents: {
    key: string;
    value: BillingDocumentWithItems;
  };
  drafts: {
    key: string;
    value: BaseRecord & Record<string, unknown>;
  };
}

let dbPromise: Promise<IDBPDatabase<GarageLocalDBSchema>> | null = null;

/**
 * Opens (and initializes/migrates if needed) the IndexedDB database
 * with the four required object stores: customers, garageProfile, documents, drafts.
 */
export function getLocalDb(): Promise<IDBPDatabase<GarageLocalDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<GarageLocalDBSchema>(LOCAL_DB_NAME, LOCAL_DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('customers')) {
          db.createObjectStore('customers', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('garageProfile')) {
          db.createObjectStore('garageProfile', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('documents')) {
          db.createObjectStore('documents', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('drafts')) {
          db.createObjectStore('drafts', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}
