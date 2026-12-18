import { z } from 'zod';

export type UserRole = 'CUSTOMER' | 'ADMIN';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
export type FulfillmentStatus =
  | 'PENDING'
  | 'PAID'
  | 'PACKED'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  phone: string | null;
  addressLine1: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  country: string;
}

export interface CategoryDTO {
  id: string;
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
}

export interface ProductDTO {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  keyIngredients: string;
  skinTypes: string;
  volume: string;
  priceNgn: number;
  stock: number;
  lowStockThreshold: number;
  imageUrl: string;
  isFeatured: boolean;
  isArchived: boolean;
  ratingAvg: number;
  reviewCount: number;
  categoryId: string;
  category: CategoryDTO;
}

export interface ReviewDTO {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  isVerifiedPurchase: boolean;
  isHidden: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItemDTO {
  id: string;
  productId: string;
  productName: string;
  productVolume: string;
  unitPriceNgn: number;
  quantity: number;
}

export interface OrderDTO {
  id: string;
  orderNumber: string;
  txRef: string;
  paystackTxId: string | null;
  userId: string | null;
  customerEmail: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingState: string;
  shippingPostal: string | null;
  shippingCountry: string;
  subtotalNgn: number;
  shippingNgn: number;
  totalNgn: number;
  currency: string;
  paymentStatus: PaymentStatus;
  fulfillmentStatus: FulfillmentStatus;
  paidAt: string | null;
  createdAt: string;
  items: OrderItemDTO[];
}

export interface StoreSettingsDTO {
  id: string;
  storeName: string;
  currency: string;
  flatShippingNgn: number;
  freeShippingThresholdNgn: number;
  contactEmail: string;
  announcementText: string;
  announcementActive: boolean;
}

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Enter a valid email address').max(140),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(140),
  password: z.string().min(1, 'Password is required').max(100),
});

export const adminClaimSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(140),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(30).optional().default(''),
  addressLine1: z.string().trim().max(180).optional().default(''),
  city: z.string().trim().max(80).optional().default(''),
  state: z.string().trim().max(80).optional().default(''),
  postalCode: z.string().trim().max(24).optional().default(''),
  country: z.string().trim().min(2).max(60).default('Nigeria'),
});

export const checkoutSchema = z.object({
  customerName: z.string().trim().min(2, 'Full name is required').max(100),
  customerEmail: z.string().trim().email('Valid email is required').max(140),
  customerPhone: z.string().trim().min(7, 'Phone number is required').max(30),
  shippingAddress: z.string().trim().min(5, 'Street address is required').max(200),
  shippingCity: z.string().trim().min(2, 'City is required').max(80),
  shippingState: z.string().trim().min(2, 'State is required').max(80),
  shippingPostal: z.string().trim().max(24).optional().default(''),
  shippingCountry: z.string().trim().min(2).max(60).default('Nigeria'),
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        quantity: z.number().int().min(1).max(25),
      })
    )
    .min(1, 'Your shopping bag is empty')
    .max(30),
});

export const reviewInputSchema = z.object({
  rating: z.number().int().min(1, 'Select 1 to 5 stars').max(5),
  comment: z
    .string()
    .trim()
    .min(8, 'Please share at least 8 characters about your experience')
    .max(1000, 'Review must be 1000 characters or fewer'),
});

export function isSafeAssetOrHttpUrl(value: string): boolean {
  if (value.startsWith('/images/') || value.startsWith('/src/assets/')) {
    return true;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const productInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens'),
  subtitle: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(2500),
  keyIngredients: z.string().trim().min(3).max(600),
  skinTypes: z.string().trim().min(2).max(200),
  volume: z.string().trim().min(2).max(40),
  priceNgn: z.number().int().min(500).max(5000000),
  stock: z.number().int().min(0).max(100000),
  lowStockThreshold: z.number().int().min(1).max(100).default(5),
  imageUrl: z
    .string()
    .trim()
    .refine(isSafeAssetOrHttpUrl, 'Provide a valid http/https image URL or /images/ path'),
  categoryId: z.string().trim().min(1),
  isFeatured: z.boolean().default(false),
  isArchived: z.boolean().default(false),
});

export const orderStatusUpdateSchema = z.object({
  fulfillmentStatus: z.enum([
    'PENDING',
    'PAID',
    'PACKED',
    'SHIPPED',
    'DELIVERED',
    'CANCELLED',
  ]),
});

export const reviewModerationSchema = z.object({
  isHidden: z.boolean(),
});

export const storeSettingsSchema = z.object({
  storeName: z.string().trim().min(2).max(80),
  currency: z.enum(['NGN', 'USD', 'GBP', 'KES']).default('NGN'),
  flatShippingNgn: z.number().int().min(0).max(500000),
  freeShippingThresholdNgn: z.number().int().min(0).max(2000000),
  contactEmail: z.string().trim().email().max(140),
  announcementText: z.string().trim().max(180),
  announcementActive: z.boolean(),
});

export function formatNgn(amount: number, currency = 'NGN'): string {
  const symbol =
    currency === 'NGN'
      ? '₦'
      : currency === 'USD'
        ? '$'
        : currency === 'GBP'
          ? '£'
          : 'KSh ';
  return `${symbol}${Math.round(amount).toLocaleString('en-NG')}`;
}
