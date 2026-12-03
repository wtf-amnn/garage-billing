export type StoreName = 'customers' | 'garageProfile' | 'documents' | 'drafts';

export interface BaseRecord {
  id: string;
  updatedAt?: string;
}

export * from './models';
