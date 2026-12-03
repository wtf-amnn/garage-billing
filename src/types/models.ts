export interface BankDetails {
  accountName: string;
  accountNumber: string;
  ifsc: string;
  bankName: string;
  branch?: string;
}

export interface GarageProfile {
  id: 'default';
  name: string;
  address: string;
  phone: string;
  email: string | null;
  logoUrl: string | null;
  bankDetails: BankDetails;
  upiIds: string[];
  includeAmountInQr: boolean;
  paymentNotes: string | null;
  updatedAt: string;
}

export interface GarageProfileInput {
  name: string;
  address: string;
  phone: string;
  email?: string | null;
  logoUrl?: string | null;
  bankDetails?: Partial<BankDetails>;
  upiIds?: string[];
  includeAmountInQr?: boolean;
  paymentNotes?: string | null;
}

export interface Customer {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  vehicleMake: string | null;
  vehicleModel: string | null;
  vehicleRegistration: string | null;
  address: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerInput {
  name: string;
  phone?: string | null;
  email?: string | null;
  vehicleMake?: string | null;
  vehicleModel?: string | null;
  vehicleRegistration?: string | null;
  address?: string | null;
}

export type DocumentType = 'estimate' | 'invoice';
export type DocumentStatus = 'draft' | 'final';
export type DocumentFilter = 'all' | DocumentType;

export interface DocumentItem {
  id: string;
  documentId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  sortOrder: number;
}

export interface DocumentItemInput {
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal?: number;
  sortOrder?: number;
}

export interface BillingDocument {
  id: string;
  type: DocumentType;
  customerId: string;
  documentNumber: string;
  status: DocumentStatus;
  issueDate: string;
  subtotal: number;
  tax: number;
  total: number;
  notes: string | null;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BillingDocumentWithItems extends BillingDocument {
  items: DocumentItem[];
}

export interface CreateDocumentInput {
  type: DocumentType;
  customerId: string;
  documentNumber?: string;
  status?: DocumentStatus;
  issueDate?: string;
  tax?: number;
  notes?: string | null;
  isPinned?: boolean;
  items: DocumentItemInput[];
}

export interface UpdateDocumentInput {
  customerId?: string;
  documentNumber?: string;
  status?: DocumentStatus;
  issueDate?: string;
  tax?: number;
  notes?: string | null;
  isPinned?: boolean;
  items?: DocumentItemInput[];
}
