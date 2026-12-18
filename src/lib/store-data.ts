import { cookies } from 'next/headers';
import {
  type AuthGuardResult,
  hashPassword,
  readCookieSessionPayload,
  verifyNeonManagedAuthSession,
  verifyPassword,
} from './auth';
import type { PrismaClient } from '@prisma/client';
import { getEnv, isDatabaseConfigured, isNeonAuthConfigured } from './env';
import { getPrisma } from './prisma';
import {
  SEED_CATEGORIES,
  SEED_ORDERS,
  SEED_PRODUCTS,
  SEED_REVIEWS,
  SEED_SETTINGS,
} from './seed-data';
import type {
  CategoryDTO,
  FulfillmentStatus,
  OrderDTO,
  PaymentStatus,
  ProductDTO,
  PublicUser,
  ReviewDTO,
  StoreSettingsDTO,
  UserRole,
} from './types';

interface StoredUser extends PublicUser {
  authUserId: string | null;
  passwordHash: string | null;
}

interface DemoStoreState {
  users: StoredUser[];
  categories: CategoryDTO[];
  products: ProductDTO[];
  reviews: ReviewDTO[];
  orders: OrderDTO[];
  webhookEvents: Set<string>;
  settings: StoreSettingsDTO;
  orderCounter: number;
}

const globalForDemo = globalThis as unknown as {
  __koraDemoState?: DemoStoreState;
  __koraDbReadyUntil?: number;
  __koraDbUnavailableUntil?: number;
};

export class DatabasePersistenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabasePersistenceError';
  }
}

async function resolveActivePrisma(): Promise<PrismaClient | null> {
  const client = getPrisma();
  if (!client) return null;

  // In production (Cloudflare Workers), always use the configured Neon database
  // rather than silently falling back to ephemeral worker isolate memory.
  if (process.env.NODE_ENV === 'production' && isDatabaseConfigured()) {
    return client;
  }

  const now = Date.now();
  if (globalForDemo.__koraDbReadyUntil && now < globalForDemo.__koraDbReadyUntil) {
    return client;
  }
  if (
    globalForDemo.__koraDbUnavailableUntil &&
    now < globalForDemo.__koraDbUnavailableUntil
  ) {
    return null;
  }

  try {
    await client.$queryRaw`SELECT 1 FROM "StoreSettings" LIMIT 1`;
    globalForDemo.__koraDbReadyUntil = now + 15_000;
    return client;
  } catch {
    globalForDemo.__koraDbUnavailableUntil = now + 30_000;
    return null;
  }
}

function getDemoState(): DemoStoreState {
  if (!globalForDemo.__koraDemoState) {
    globalForDemo.__koraDemoState = {
      users: [
        {
          id: 'seed_cust_1',
          authUserId: null,
          email: 'amara.okafor@example.com',
          name: 'Amara Okafor',
          passwordHash: null,
          role: 'CUSTOMER',
          phone: '+234 803 412 8890',
          addressLine1: '14 Admiralty Way, Lekki Phase 1',
          city: 'Lagos',
          state: 'Lagos',
          postalCode: '105102',
          country: 'Nigeria',
        },
        {
          id: 'seed_cust_2',
          authUserId: null,
          email: 'tunde.balogun@example.com',
          name: 'Tunde Balogun',
          passwordHash: null,
          role: 'CUSTOMER',
          phone: '+234 809 771 2245',
          addressLine1: '8 Aminu Kano Crescent, Wuse II',
          city: 'Abuja',
          state: 'FCT',
          postalCode: '900288',
          country: 'Nigeria',
        },
        {
          id: 'seed_cust_3',
          authUserId: null,
          email: 'zainab.bello@example.com',
          name: 'Zainab Bello',
          passwordHash: null,
          role: 'CUSTOMER',
          phone: null,
          addressLine1: null,
          city: null,
          state: null,
          postalCode: null,
          country: 'Nigeria',
        },
      ],
      categories: structuredClone(SEED_CATEGORIES),
      products: structuredClone(SEED_PRODUCTS),
      reviews: structuredClone(SEED_REVIEWS),
      orders: structuredClone(SEED_ORDERS),
      webhookEvents: new Set(['kora_seed_1001', 'kora_seed_1002']),
      settings: structuredClone(SEED_SETTINGS),
      orderCounter: 1003,
    };
  }
  return globalForDemo.__koraDemoState;
}

function toPublicUser(u: StoredUser): PublicUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    phone: u.phone,
    addressLine1: u.addressLine1,
    city: u.city,
    state: u.state,
    postalCode: u.postalCode,
    country: u.country,
  };
}

function generateId(prefix: string): string {
  const rand = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  return `${prefix}_${rand}`;
}

function recalculateProductRatingDemo(state: DemoStoreState, productId: string) {
  const visible = state.reviews.filter((r) => r.productId === productId && !r.isHidden);
  const prod = state.products.find((p) => p.id === productId);
  if (!prod) return;
  if (visible.length === 0) {
    prod.ratingAvg = 0;
    prod.reviewCount = 0;
    return;
  }
  const sum = visible.reduce((acc, r) => acc + r.rating, 0);
  prod.ratingAvg = Math.round((sum / visible.length) * 10) / 10;
  prod.reviewCount = visible.length;
}

// -----------------------------------------------------------------------------
// Store Settings
// -----------------------------------------------------------------------------
export async function getStoreSettings(): Promise<StoreSettingsDTO> {
  const prisma = await resolveActivePrisma();
  if (!prisma) {
    return structuredClone(getDemoState().settings);
  }
  const row = await prisma.storeSettings.upsert({
    where: { id: 'default' },
    update: {},
    create: SEED_SETTINGS,
  });
  return {
    id: row.id,
    storeName: row.storeName,
    currency: row.currency,
    flatShippingNgn: row.flatShippingNgn,
    freeShippingThresholdNgn: row.freeShippingThresholdNgn,
    contactEmail: row.contactEmail,
    announcementText: row.announcementText,
    announcementActive: row.announcementActive,
  };
}

export async function updateStoreSettings(
  data: Omit<StoreSettingsDTO, 'id'>
): Promise<StoreSettingsDTO> {
  const prisma = await resolveActivePrisma();
  if (!prisma) {
    const state = getDemoState();
    state.settings = { id: 'default', ...data };
    return structuredClone(state.settings);
  }
  const row = await prisma.storeSettings.upsert({
    where: { id: 'default' },
    update: data,
    create: { id: 'default', ...data },
  });
  return {
    id: row.id,
    storeName: row.storeName,
    currency: row.currency,
    flatShippingNgn: row.flatShippingNgn,
    freeShippingThresholdNgn: row.freeShippingThresholdNgn,
    contactEmail: row.contactEmail,
    announcementText: row.announcementText,
    announcementActive: row.announcementActive,
  };
}

// -----------------------------------------------------------------------------
// Auth & User Management
// -----------------------------------------------------------------------------
export async function hasClaimedAdmin(): Promise<boolean> {
  const env = getEnv();
  if (env.ADMIN_PASSCODE && env.ADMIN_PASSCODE.length > 0) {
    return true;
  }
  const prisma = await resolveActivePrisma();
  if (!prisma) {
    return getDemoState().users.some((u) => u.role === 'ADMIN');
  }
  const count = await prisma.user.count({ where: { role: 'ADMIN' } });
  return count > 0;
}

export async function claimInitialAdmin(input: {
  name: string;
  email: string;
  password: string;
}): Promise<PublicUser> {
  const env = getEnv();
  if (env.ADMIN_PASSCODE && env.ADMIN_PASSCODE.length > 0) {
    throw new Error('Admin account is managed via environment passcode.');
  }
  const emailNorm = input.email.trim().toLowerCase();
  const passwordHash = await hashPassword(input.password);
  const prisma = await resolveActivePrisma();

  if (!prisma) {
    const state = getDemoState();
    if (state.users.some((u) => u.role === 'ADMIN')) {
      throw new Error('An admin account has already been claimed.');
    }
    const existing = state.users.find((u) => u.email === emailNorm);
    if (existing) {
      existing.role = 'ADMIN';
      existing.name = input.name;
      existing.passwordHash = passwordHash;
      return toPublicUser(existing);
    }
    const created: StoredUser = {
      id: generateId('usr'),
      authUserId: null,
      email: emailNorm,
      name: input.name,
      passwordHash,
      role: 'ADMIN',
      phone: null,
      addressLine1: null,
      city: null,
      state: null,
      postalCode: null,
      country: 'Nigeria',
    };
    state.users.push(created);
    return toPublicUser(created);
  }

  const createdOrUpdated = await prisma.$transaction(async (tx) => {
    const existingAdmin = await tx.user.findFirst({ where: { role: 'ADMIN' } });
    if (existingAdmin) {
      throw new Error('An admin account has already been claimed.');
    }
    return tx.user.upsert({
      where: { email: emailNorm },
      update: { name: input.name, passwordHash, role: 'ADMIN' },
      create: {
        email: emailNorm,
        name: input.name,
        passwordHash,
        role: 'ADMIN',
      },
    });
  });

  return {
    id: createdOrUpdated.id,
    email: createdOrUpdated.email,
    name: createdOrUpdated.name,
    role: createdOrUpdated.role as UserRole,
    phone: createdOrUpdated.phone,
    addressLine1: createdOrUpdated.addressLine1,
    city: createdOrUpdated.city,
    state: createdOrUpdated.state,
    postalCode: createdOrUpdated.postalCode,
    country: createdOrUpdated.country,
  };
}

export async function registerCustomer(input: {
  name: string;
  email: string;
  password: string;
}): Promise<PublicUser> {
  const emailNorm = input.email.trim().toLowerCase();
  const passwordHash = await hashPassword(input.password);
  const prisma = await resolveActivePrisma();

  if (!prisma) {
    const state = getDemoState();
    const exists = state.users.find((u) => u.email === emailNorm);
    if (exists) {
      throw new Error('An account with this email already exists.');
    }
    const created: StoredUser = {
      id: generateId('usr'),
      authUserId: null,
      email: emailNorm,
      name: input.name,
      passwordHash,
      role: 'CUSTOMER',
      phone: null,
      addressLine1: null,
      city: null,
      state: null,
      postalCode: null,
      country: 'Nigeria',
    };
    state.users.push(created);
    return toPublicUser(created);
  }

  const existing = await prisma.user.findUnique({ where: { email: emailNorm } });
  if (existing) {
    throw new Error('An account with this email already exists.');
  }

  const created = await prisma.user.create({
    data: {
      email: emailNorm,
      name: input.name,
      passwordHash,
      role: 'CUSTOMER',
    },
  });

  return {
    id: created.id,
    email: created.email,
    name: created.name,
    role: created.role as UserRole,
    phone: created.phone,
    addressLine1: created.addressLine1,
    city: created.city,
    state: created.state,
    postalCode: created.postalCode,
    country: created.country,
  };
}

export async function authenticateWithPassword(
  email: string,
  password: string
): Promise<PublicUser | null> {
  const emailNorm = email.trim().toLowerCase();
  const env = getEnv();

  // Optional environment-configured admin passcode override
  if (
    env.ADMIN_PASSCODE &&
    env.ADMIN_PASSCODE.length > 0 &&
    password === env.ADMIN_PASSCODE &&
    (!env.ADMIN_EMAIL || env.ADMIN_EMAIL.toLowerCase() === emailNorm)
  ) {
    const prisma = await resolveActivePrisma();
    if (!prisma) {
      const state = getDemoState();
      let admin = state.users.find((u) => u.email === emailNorm);
      if (!admin) {
        admin = {
          id: generateId('usr'),
          authUserId: null,
          email: emailNorm,
          name: 'Store Vendor',
          passwordHash: null,
          role: 'ADMIN',
          phone: null,
          addressLine1: null,
          city: null,
          state: null,
          postalCode: null,
          country: 'Nigeria',
        };
        state.users.push(admin);
      } else {
        admin.role = 'ADMIN';
      }
      return toPublicUser(admin);
    }

    const admin = await prisma.user.upsert({
      where: { email: emailNorm },
      update: { role: 'ADMIN' },
      create: {
        email: emailNorm,
        name: 'Store Vendor',
        role: 'ADMIN',
      },
    });
    return {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: 'ADMIN',
      phone: admin.phone,
      addressLine1: admin.addressLine1,
      city: admin.city,
      state: admin.state,
      postalCode: admin.postalCode,
      country: admin.country,
    };
  }

  const prisma = await resolveActivePrisma();
  if (!prisma) {
    const user = getDemoState().users.find((u) => u.email === emailNorm);
    if (!user || !user.passwordHash) return null;
    const valid = await verifyPassword(password, user.passwordHash);
    return valid ? toPublicUser(user) : null;
  }

  const user = await prisma.user.findUnique({ where: { email: emailNorm } });
  if (!user || !user.passwordHash) return null;
  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as UserRole,
    phone: user.phone,
    addressLine1: user.addressLine1,
    city: user.city,
    state: user.state,
    postalCode: user.postalCode,
    country: user.country,
  };
}

async function syncNeonAuthUser(authUser: {
  authUserId: string;
  email: string;
  name: string;
}): Promise<PublicUser> {
  const emailNorm = authUser.email.toLowerCase();
  const env = getEnv();
  const isEnvAdmin = Boolean(env.ADMIN_EMAIL && env.ADMIN_EMAIL.toLowerCase() === emailNorm);
  const prisma = await resolveActivePrisma();

  if (!prisma) {
    const state = getDemoState();
    let user = state.users.find(
      (u) => u.authUserId === authUser.authUserId || u.email === emailNorm
    );
    if (!user) {
      user = {
        id: generateId('usr'),
        authUserId: authUser.authUserId,
        email: emailNorm,
        name: authUser.name,
        passwordHash: null,
        role: isEnvAdmin ? 'ADMIN' : 'CUSTOMER',
        phone: null,
        addressLine1: null,
        city: null,
        state: null,
        postalCode: null,
        country: 'Nigeria',
      };
      state.users.push(user);
    } else {
      user.authUserId = authUser.authUserId;
      if (isEnvAdmin) user.role = 'ADMIN';
    }
    return toPublicUser(user);
  }

  const user = await prisma.user.upsert({
    where: { email: emailNorm },
    update: {
      authUserId: authUser.authUserId,
      name: authUser.name,
      ...(isEnvAdmin ? { role: 'ADMIN' } : {}),
    },
    create: {
      authUserId: authUser.authUserId,
      email: emailNorm,
      name: authUser.name,
      role: isEnvAdmin ? 'ADMIN' : 'CUSTOMER',
    },
  });

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as UserRole,
    phone: user.phone,
    addressLine1: user.addressLine1,
    city: user.city,
    state: user.state,
    postalCode: user.postalCode,
    country: user.country,
  };
}

export async function getSessionUser(request?: Request): Promise<PublicUser | null> {
  // 1. Check Neon Managed Auth when configured
  if (isNeonAuthConfigured()) {
    const cookieHeader = request
      ? request.headers.get('cookie') || ''
      : (await cookies()).toString();
    const neonUser = await verifyNeonManagedAuthSession(cookieHeader);
    if (neonUser) {
      return syncNeonAuthUser(neonUser);
    }
  }

  // 2. Check signed HttpOnly session cookie
  const payload = await readCookieSessionPayload(request);
  if (!payload) return null;

  const prisma = await resolveActivePrisma();
  if (!prisma) {
    const user = getDemoState().users.find((u) => u.id === payload.userId);
    return user ? toPublicUser(user) : null;
  }

  const user = await prisma.user.findUnique({ where: { id: payload.userId } });
  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as UserRole,
    phone: user.phone,
    addressLine1: user.addressLine1,
    city: user.city,
    state: user.state,
    postalCode: user.postalCode,
    country: user.country,
  };
}

export async function requireUser(request?: Request): Promise<AuthGuardResult> {
  const user = await getSessionUser(request);
  if (!user) {
    return { ok: false, status: 401, error: 'Authentication required' };
  }
  return { ok: true, user };
}

export async function requireCustomer(request?: Request): Promise<AuthGuardResult> {
  const auth = await requireUser(request);
  if (!auth.ok) return auth;
  if (auth.user.role !== 'CUSTOMER') {
    return { ok: false, status: 403, error: 'Customer account required' };
  }
  return auth;
}

export async function requireAdmin(request?: Request): Promise<AuthGuardResult> {
  const auth = await requireUser(request);
  if (!auth.ok) return auth;
  if (auth.user.role !== 'ADMIN') {
    return { ok: false, status: 403, error: 'Vendor administrator access required' };
  }
  return auth;
}

export async function updateUserProfile(
  userId: string,
  input: {
    name: string;
    phone: string;
    addressLine1: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  }
): Promise<PublicUser> {
  const prisma = await resolveActivePrisma();
  if (!prisma) {
    const user = getDemoState().users.find((u) => u.id === userId);
    if (!user) throw new Error('User not found');
    user.name = input.name;
    user.phone = input.phone || null;
    user.addressLine1 = input.addressLine1 || null;
    user.city = input.city || null;
    user.state = input.state || null;
    user.postalCode = input.postalCode || null;
    user.country = input.country;
    return toPublicUser(user);
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      name: input.name,
      phone: input.phone || null,
      addressLine1: input.addressLine1 || null,
      city: input.city || null,
      state: input.state || null,
      postalCode: input.postalCode || null,
      country: input.country,
    },
  });

  return {
    id: updated.id,
    email: updated.email,
    name: updated.name,
    role: updated.role as UserRole,
    phone: updated.phone,
    addressLine1: updated.addressLine1,
    city: updated.city,
    state: updated.state,
    postalCode: updated.postalCode,
    country: updated.country,
  };
}

// -----------------------------------------------------------------------------
// Catalog: Categories & Products
// -----------------------------------------------------------------------------
export async function listCategories(): Promise<CategoryDTO[]> {
  const prisma = await resolveActivePrisma();
  if (!prisma) {
    return [...getDemoState().categories].sort((a, b) => a.sortOrder - b.sortOrder);
  }
  const rows = await prisma.category.findMany({ orderBy: { sortOrder: 'asc' } });
  return rows.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    sortOrder: c.sortOrder,
  }));
}

export async function listProducts(options?: {
  category?: string;
  search?: string;
  sort?: string;
  includeArchived?: boolean;
}): Promise<ProductDTO[]> {
  const category = options?.category?.trim().toLowerCase() || '';
  const search = options?.search?.trim().toLowerCase() || '';
  const sort = options?.sort || 'featured';
  const includeArchived = Boolean(options?.includeArchived);

  const prisma = await resolveActivePrisma();
  let list: ProductDTO[];

  if (!prisma) {
    list = structuredClone(getDemoState().products);
  } else {
    const rows = await prisma.product.findMany({
      where: includeArchived ? undefined : { isArchived: false },
      include: { category: true },
    });
    list = rows.map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      subtitle: p.subtitle,
      description: p.description,
      keyIngredients: p.keyIngredients,
      skinTypes: p.skinTypes,
      volume: p.volume,
      priceNgn: p.priceNgn,
      stock: p.stock,
      lowStockThreshold: p.lowStockThreshold,
      imageUrl: p.imageUrl,
      isFeatured: p.isFeatured,
      isArchived: p.isArchived,
      ratingAvg: p.ratingAvg,
      reviewCount: p.reviewCount,
      categoryId: p.categoryId,
      category: {
        id: p.category.id,
        slug: p.category.slug,
        name: p.category.name,
        description: p.category.description,
        sortOrder: p.category.sortOrder,
      },
    }));
  }

  if (!includeArchived) {
    list = list.filter((p) => !p.isArchived);
  }

  if (category && category !== 'all') {
    list = list.filter((p) => p.category.slug === category);
  }

  if (search) {
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(search) ||
        p.subtitle.toLowerCase().includes(search) ||
        p.keyIngredients.toLowerCase().includes(search) ||
        p.skinTypes.toLowerCase().includes(search) ||
        p.category.name.toLowerCase().includes(search)
    );
  }

  list.sort((a, b) => {
    switch (sort) {
      case 'price-asc':
        return a.priceNgn - b.priceNgn;
      case 'price-desc':
        return b.priceNgn - a.priceNgn;
      case 'rating':
        return b.ratingAvg - a.ratingAvg || b.reviewCount - a.reviewCount;
      case 'featured':
      default:
        return Number(b.isFeatured) - Number(a.isFeatured) || b.ratingAvg - a.ratingAvg;
    }
  });

  return list;
}

export async function getProductBySlug(
  slug: string,
  includeArchived = false
): Promise<ProductDTO | null> {
  const cleanSlug = slug.trim().toLowerCase();
  const prisma = await resolveActivePrisma();
  if (!prisma) {
    const found = getDemoState().products.find(
      (p) => p.slug === cleanSlug && (includeArchived || !p.isArchived)
    );
    return found ? structuredClone(found) : null;
  }

  const p = await prisma.product.findFirst({
    where: { slug: cleanSlug, ...(includeArchived ? {} : { isArchived: false }) },
    include: { category: true },
  });
  if (!p) return null;

  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    subtitle: p.subtitle,
    description: p.description,
    keyIngredients: p.keyIngredients,
    skinTypes: p.skinTypes,
    volume: p.volume,
    priceNgn: p.priceNgn,
    stock: p.stock,
    lowStockThreshold: p.lowStockThreshold,
    imageUrl: p.imageUrl,
    isFeatured: p.isFeatured,
    isArchived: p.isArchived,
    ratingAvg: p.ratingAvg,
    reviewCount: p.reviewCount,
    categoryId: p.categoryId,
    category: {
      id: p.category.id,
      slug: p.category.slug,
      name: p.category.name,
      description: p.category.description,
      sortOrder: p.category.sortOrder,
    },
  };
}

export async function createProduct(input: {
  name: string;
  slug: string;
  subtitle: string;
  description: string;
  keyIngredients: string;
  skinTypes: string;
  volume: string;
  priceNgn: number;
  stock: number;
  lowStockThreshold: number;
  imageUrl: string;
  categoryId: string;
  isFeatured: boolean;
  isArchived: boolean;
}): Promise<ProductDTO> {
  const prisma = await resolveActivePrisma();
  if (!prisma) {
    const state = getDemoState();
    if (state.products.some((p) => p.slug === input.slug)) {
      throw new Error('A product with this slug already exists.');
    }
    const cat = state.categories.find((c) => c.id === input.categoryId);
    if (!cat) throw new Error('Category not found.');
    const created: ProductDTO = {
      id: generateId('prod'),
      ...input,
      ratingAvg: 0,
      reviewCount: 0,
      category: structuredClone(cat),
    };
    state.products.unshift(created);
    return structuredClone(created);
  }

  const created = await prisma.product.create({
    data: input,
    include: { category: true },
  });
  return {
    id: created.id,
    slug: created.slug,
    name: created.name,
    subtitle: created.subtitle,
    description: created.description,
    keyIngredients: created.keyIngredients,
    skinTypes: created.skinTypes,
    volume: created.volume,
    priceNgn: created.priceNgn,
    stock: created.stock,
    lowStockThreshold: created.lowStockThreshold,
    imageUrl: created.imageUrl,
    isFeatured: created.isFeatured,
    isArchived: created.isArchived,
    ratingAvg: created.ratingAvg,
    reviewCount: created.reviewCount,
    categoryId: created.categoryId,
    category: {
      id: created.category.id,
      slug: created.category.slug,
      name: created.category.name,
      description: created.category.description,
      sortOrder: created.category.sortOrder,
    },
  };
}

export async function updateProduct(
  productId: string,
  input: Partial<{
    name: string;
    slug: string;
    subtitle: string;
    description: string;
    keyIngredients: string;
    skinTypes: string;
    volume: string;
    priceNgn: number;
    stock: number;
    lowStockThreshold: number;
    imageUrl: string;
    categoryId: string;
    isFeatured: boolean;
    isArchived: boolean;
  }>
): Promise<ProductDTO> {
  const prisma = await resolveActivePrisma();
  if (!prisma) {
    const state = getDemoState();
    const target = state.products.find((p) => p.id === productId);
    if (!target) throw new Error('Product not found.');
    if (input.categoryId) {
      const cat = state.categories.find((c) => c.id === input.categoryId);
      if (!cat) throw new Error('Category not found.');
      target.category = structuredClone(cat);
    }
    Object.assign(target, input);
    return structuredClone(target);
  }

  const updated = await prisma.product.update({
    where: { id: productId },
    data: input,
    include: { category: true },
  });
  return {
    id: updated.id,
    slug: updated.slug,
    name: updated.name,
    subtitle: updated.subtitle,
    description: updated.description,
    keyIngredients: updated.keyIngredients,
    skinTypes: updated.skinTypes,
    volume: updated.volume,
    priceNgn: updated.priceNgn,
    stock: updated.stock,
    lowStockThreshold: updated.lowStockThreshold,
    imageUrl: updated.imageUrl,
    isFeatured: updated.isFeatured,
    isArchived: updated.isArchived,
    ratingAvg: updated.ratingAvg,
    reviewCount: updated.reviewCount,
    categoryId: updated.categoryId,
    category: {
      id: updated.category.id,
      slug: updated.category.slug,
      name: updated.category.name,
      description: updated.category.description,
      sortOrder: updated.category.sortOrder,
    },
  };
}

export async function archiveOrDeleteProduct(productId: string): Promise<{ archived: boolean }> {
  const prisma = await resolveActivePrisma();
  if (!prisma) {
    const state = getDemoState();
    const target = state.products.find((p) => p.id === productId);
    if (!target) throw new Error('Product not found.');
    const hasOrders = state.orders.some((o) => o.items.some((i) => i.productId === productId));
    if (hasOrders) {
      target.isArchived = true;
      return { archived: true };
    }
    state.products = state.products.filter((p) => p.id !== productId);
    return { archived: false };
  }

  const orderItemCount = await prisma.orderItem.count({ where: { productId } });
  if (orderItemCount > 0) {
    await prisma.product.update({ where: { id: productId }, data: { isArchived: true } });
    return { archived: true };
  }
  await prisma.product.delete({ where: { id: productId } });
  return { archived: false };
}

// -----------------------------------------------------------------------------
// Reviews & Aggregate Rating Calculation
// -----------------------------------------------------------------------------
export async function listReviewsForProduct(
  productId: string,
  includeHidden = false
): Promise<ReviewDTO[]> {
  const prisma = await resolveActivePrisma();
  if (!prisma) {
    return getDemoState()
      .reviews.filter((r) => r.productId === productId && (includeHidden || !r.isHidden))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  const rows = await prisma.review.findMany({
    where: { productId, ...(includeHidden ? {} : { isHidden: false }) },
    include: { user: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
  });

  return rows.map((r) => ({
    id: r.id,
    productId: r.productId,
    userId: r.userId,
    authorName: r.user.name,
    rating: r.rating,
    comment: r.comment,
    isVerifiedPurchase: r.isVerifiedPurchase,
    isHidden: r.isHidden,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function listAllReviewsForAdmin(): Promise<
  Array<ReviewDTO & { productName: string; productSlug: string }>
> {
  const prisma = await resolveActivePrisma();
  if (!prisma) {
    const state = getDemoState();
    return state.reviews
      .map((r) => {
        const prod = state.products.find((p) => p.id === r.productId);
        return {
          ...r,
          productName: prod?.name || 'Product',
          productSlug: prod?.slug || '',
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  const rows = await prisma.review.findMany({
    include: {
      user: { select: { name: true } },
      product: { select: { name: true, slug: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return rows.map((r) => ({
    id: r.id,
    productId: r.productId,
    userId: r.userId,
    authorName: r.user.name,
    rating: r.rating,
    comment: r.comment,
    isVerifiedPurchase: r.isVerifiedPurchase,
    isHidden: r.isHidden,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    productName: r.product.name,
    productSlug: r.product.slug,
  }));
}

export async function upsertCustomerReview(input: {
  productId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
}): Promise<ReviewDTO> {
  const prisma = await resolveActivePrisma();
  if (!prisma) {
    const state = getDemoState();
    const product = state.products.find((p) => p.id === input.productId && !p.isArchived);
    if (!product) throw new Error('Product not found.');

    const verifiedPurchase = state.orders.some(
      (o) =>
        o.userId === input.userId &&
        o.paymentStatus === 'PAID' &&
        o.items.some((i) => i.productId === input.productId)
    );

    const existing = state.reviews.find(
      (r) => r.productId === input.productId && r.userId === input.userId
    );
    const now = new Date().toISOString();

    if (existing) {
      existing.rating = input.rating;
      existing.comment = input.comment;
      existing.isVerifiedPurchase = existing.isVerifiedPurchase || verifiedPurchase;
      existing.updatedAt = now;
      recalculateProductRatingDemo(state, input.productId);
      return structuredClone(existing);
    }

    const created: ReviewDTO = {
      id: generateId('rev'),
      productId: input.productId,
      userId: input.userId,
      authorName: input.userName,
      rating: input.rating,
      comment: input.comment,
      isVerifiedPurchase: verifiedPurchase,
      isHidden: false,
      createdAt: now,
      updatedAt: now,
    };
    state.reviews.unshift(created);
    recalculateProductRatingDemo(state, input.productId);
    return structuredClone(created);
  }

  const saved = await prisma.$transaction(async (tx) => {
    const product = await tx.product.findFirst({
      where: { id: input.productId, isArchived: false },
    });
    if (!product) throw new Error('Product not found.');

    const paidOrder = await tx.order.findFirst({
      where: {
        userId: input.userId,
        paymentStatus: 'PAID',
        items: { some: { productId: input.productId } },
      },
      select: { id: true },
    });

    const review = await tx.review.upsert({
      where: {
        productId_userId: { productId: input.productId, userId: input.userId },
      },
      update: {
        rating: input.rating,
        comment: input.comment,
        ...(paidOrder ? { isVerifiedPurchase: true } : {}),
      },
      create: {
        productId: input.productId,
        userId: input.userId,
        rating: input.rating,
        comment: input.comment,
        isVerifiedPurchase: Boolean(paidOrder),
      },
      include: { user: { select: { name: true } } },
    });

    const agg = await tx.review.aggregate({
      where: { productId: input.productId, isHidden: false },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await tx.product.update({
      where: { id: input.productId },
      data: {
        ratingAvg: Math.round((agg._avg.rating ?? 0) * 10) / 10,
        reviewCount: agg._count.rating,
      },
    });

    return review;
  });

  return {
    id: saved.id,
    productId: saved.productId,
    userId: saved.userId,
    authorName: saved.user.name,
    rating: saved.rating,
    comment: saved.comment,
    isVerifiedPurchase: saved.isVerifiedPurchase,
    isHidden: saved.isHidden,
    createdAt: saved.createdAt.toISOString(),
    updatedAt: saved.updatedAt.toISOString(),
  };
}

export async function deleteOwnReview(productId: string, userId: string): Promise<void> {
  const prisma = await resolveActivePrisma();
  if (!prisma) {
    const state = getDemoState();
    const before = state.reviews.length;
    state.reviews = state.reviews.filter(
      (r) => !(r.productId === productId && r.userId === userId)
    );
    if (state.reviews.length === before) throw new Error('Review not found.');
    recalculateProductRatingDemo(state, productId);
    return;
  }

  await prisma.$transaction(async (tx) => {
    const existing = await tx.review.findUnique({
      where: { productId_userId: { productId, userId } },
    });
    if (!existing) throw new Error('Review not found.');
    await tx.review.delete({ where: { id: existing.id } });
    const agg = await tx.review.aggregate({
      where: { productId, isHidden: false },
      _avg: { rating: true },
      _count: { rating: true },
    });
    await tx.product.update({
      where: { id: productId },
      data: {
        ratingAvg: Math.round((agg._avg.rating ?? 0) * 10) / 10,
        reviewCount: agg._count.rating,
      },
    });
  });
}

export async function moderateReview(
  reviewId: string,
  action: { isHidden?: boolean; delete?: boolean }
): Promise<void> {
  const prisma = await resolveActivePrisma();
  if (!prisma) {
    const state = getDemoState();
    const target = state.reviews.find((r) => r.id === reviewId);
    if (!target) throw new Error('Review not found.');
    const productId = target.productId;
    if (action.delete) {
      state.reviews = state.reviews.filter((r) => r.id !== reviewId);
    } else if (typeof action.isHidden === 'boolean') {
      target.isHidden = action.isHidden;
    }
    recalculateProductRatingDemo(state, productId);
    return;
  }

  await prisma.$transaction(async (tx) => {
    const existing = await tx.review.findUnique({ where: { id: reviewId } });
    if (!existing) throw new Error('Review not found.');
    if (action.delete) {
      await tx.review.delete({ where: { id: reviewId } });
    } else if (typeof action.isHidden === 'boolean') {
      await tx.review.update({
        where: { id: reviewId },
        data: { isHidden: action.isHidden },
      });
    }
    const agg = await tx.review.aggregate({
      where: { productId: existing.productId, isHidden: false },
      _avg: { rating: true },
      _count: { rating: true },
    });
    await tx.product.update({
      where: { id: existing.productId },
      data: {
        ratingAvg: Math.round((agg._avg.rating ?? 0) * 10) / 10,
        reviewCount: agg._count.rating,
      },
    });
  });
}

// -----------------------------------------------------------------------------
// Orders, Server-Side Pricing, Idempotent Confirmation & Atomic Stock Decrement
// -----------------------------------------------------------------------------
export async function createPendingOrderFromServerCatalog(input: {
  userId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingState: string;
  shippingPostal: string;
  shippingCountry: string;
  items: Array<{ productId: string; quantity: number }>;
}): Promise<OrderDTO> {
  const settings = await getStoreSettings();
  // Deduplicate requested items by productId
  const consolidated = new Map<string, number>();
  for (const item of input.items) {
    consolidated.set(item.productId, (consolidated.get(item.productId) || 0) + item.quantity);
  }
  const productIds = Array.from(consolidated.keys());

  const prisma = await resolveActivePrisma();
  const txRef = `kora_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;

  if (!prisma) {
    if (process.env.NODE_ENV === 'production' && isDatabaseConfigured()) {
      throw new DatabasePersistenceError(
        'Database unavailable: failed to save pending order to Neon.'
      );
    }

    const state = getDemoState();
    const orderItems = productIds.map((pid) => {
      const qty = consolidated.get(pid) || 0;
      const prod = state.products.find((p) => p.id === pid && !p.isArchived);
      if (!prod) throw new Error('One or more selected products are unavailable.');
      if (prod.stock < qty) {
        throw new Error(`Insufficient stock for ${prod.name}. Available: ${prod.stock}.`);
      }
      return {
        id: generateId('oi'),
        productId: prod.id,
        productName: prod.name,
        productVolume: prod.volume,
        unitPriceNgn: prod.priceNgn,
        quantity: qty,
      };
    });

    const subtotalNgn = orderItems.reduce((sum, i) => sum + i.unitPriceNgn * i.quantity, 0);
    const shippingNgn =
      subtotalNgn >= settings.freeShippingThresholdNgn ? 0 : settings.flatShippingNgn;
    const totalNgn = subtotalNgn + shippingNgn;
    const orderNumber = `KB-2026-${state.orderCounter++}`;

    const order: OrderDTO = {
      id: generateId('ord'),
      orderNumber,
      txRef,
      paystackTxId: null,
      userId: input.userId,
      customerEmail: input.customerEmail,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      shippingAddress: input.shippingAddress,
      shippingCity: input.shippingCity,
      shippingState: input.shippingState,
      shippingPostal: input.shippingPostal || null,
      shippingCountry: input.shippingCountry,
      subtotalNgn,
      shippingNgn,
      totalNgn,
      currency: settings.currency,
      paymentStatus: 'PENDING',
      fulfillmentStatus: 'PENDING',
      paidAt: null,
      createdAt: new Date().toISOString(),
      items: orderItems,
    };

    state.orders.unshift(order);
    return structuredClone(order);
  }

  let dbProducts;
  try {
    dbProducts = await prisma.product.findMany({
      where: { id: { in: productIds }, isArchived: false },
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Database query failed';
    throw new DatabasePersistenceError(
      `Failed to verify product catalog in database before checkout: ${detail}`
    );
  }

  if (dbProducts.length !== productIds.length) {
    throw new Error('One or more selected products are no longer available.');
  }

  const lineItems = dbProducts.map((prod) => {
    const qty = consolidated.get(prod.id) || 0;
    if (prod.stock < qty) {
      throw new Error(`Insufficient stock for ${prod.name}. Available: ${prod.stock}.`);
    }
    return {
      productId: prod.id,
      productName: prod.name,
      productVolume: prod.volume,
      unitPriceNgn: prod.priceNgn,
      quantity: qty,
    };
  });

  const subtotalNgn = lineItems.reduce((sum, i) => sum + i.unitPriceNgn * i.quantity, 0);
  const shippingNgn =
    subtotalNgn >= settings.freeShippingThresholdNgn ? 0 : settings.flatShippingNgn;
  const totalNgn = subtotalNgn + shippingNgn;
  const orderNumber = `KB-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  let created;
  try {
    created = await prisma.order.create({
      data: {
        orderNumber,
        txRef,
        userId: input.userId,
        customerEmail: input.customerEmail,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        shippingAddress: input.shippingAddress,
        shippingCity: input.shippingCity,
        shippingState: input.shippingState,
        shippingPostal: input.shippingPostal || null,
        shippingCountry: input.shippingCountry,
        subtotalNgn,
        shippingNgn,
        totalNgn,
        currency: settings.currency,
        paymentStatus: 'PENDING',
        fulfillmentStatus: 'PENDING',
        items: { create: lineItems },
      },
      include: { items: true },
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Order insert failed';
    throw new DatabasePersistenceError(
      `Failed to persist pending order to Neon database: ${detail}`
    );
  }

  return {
    id: created.id,
    orderNumber: created.orderNumber,
    txRef: created.txRef,
    paystackTxId: created.paystackTxId,
    userId: created.userId,
    customerEmail: created.customerEmail,
    customerName: created.customerName,
    customerPhone: created.customerPhone,
    shippingAddress: created.shippingAddress,
    shippingCity: created.shippingCity,
    shippingState: created.shippingState,
    shippingPostal: created.shippingPostal,
    shippingCountry: created.shippingCountry,
    subtotalNgn: created.subtotalNgn,
    shippingNgn: created.shippingNgn,
    totalNgn: created.totalNgn,
    currency: created.currency,
    paymentStatus: created.paymentStatus as PaymentStatus,
    fulfillmentStatus: created.fulfillmentStatus as FulfillmentStatus,
    paidAt: created.paidAt ? created.paidAt.toISOString() : null,
    createdAt: created.createdAt.toISOString(),
    items: created.items.map((i) => ({
      id: i.id,
      productId: i.productId,
      productName: i.productName,
      productVolume: i.productVolume,
      unitPriceNgn: i.unitPriceNgn,
      quantity: i.quantity,
    })),
  };
}

export async function getOrderByTxRef(txRef: string): Promise<OrderDTO | null> {
  const prisma = await resolveActivePrisma();
  if (!prisma) {
    const found = getDemoState().orders.find((o) => o.txRef === txRef);
    return found ? structuredClone(found) : null;
  }
  const o = await prisma.order.findUnique({
    where: { txRef },
    include: { items: true },
  });
  if (!o) return null;
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    txRef: o.txRef,
    paystackTxId: o.paystackTxId,
    userId: o.userId,
    customerEmail: o.customerEmail,
    customerName: o.customerName,
    customerPhone: o.customerPhone,
    shippingAddress: o.shippingAddress,
    shippingCity: o.shippingCity,
    shippingState: o.shippingState,
    shippingPostal: o.shippingPostal,
    shippingCountry: o.shippingCountry,
    subtotalNgn: o.subtotalNgn,
    shippingNgn: o.shippingNgn,
    totalNgn: o.totalNgn,
    currency: o.currency,
    paymentStatus: o.paymentStatus as PaymentStatus,
    fulfillmentStatus: o.fulfillmentStatus as FulfillmentStatus,
    paidAt: o.paidAt ? o.paidAt.toISOString() : null,
    createdAt: o.createdAt.toISOString(),
    items: o.items.map((i) => ({
      id: i.id,
      productId: i.productId,
      productName: i.productName,
      productVolume: i.productVolume,
      unitPriceNgn: i.unitPriceNgn,
      quantity: i.quantity,
    })),
  };
}

export async function confirmOrderPaymentIdempotently(input: {
  txRef: string;
  paystackTxId: string;
  chargedAmount: number;
  chargedCurrency: string;
  eventKey: string;
}): Promise<{ order: OrderDTO; alreadyProcessed: boolean }> {
  const prisma = await resolveActivePrisma();

  if (!prisma) {
    const state = getDemoState();
    const order = state.orders.find((o) => o.txRef === input.txRef);
    if (!order) throw new Error('Order not found for transaction reference.');

    if (
      order.paymentStatus === 'PAID' ||
      state.webhookEvents.has(input.eventKey)
    ) {
      return { order: structuredClone(order), alreadyProcessed: true };
    }

    if (
      input.chargedCurrency !== order.currency ||
      input.chargedAmount < order.totalNgn
    ) {
      order.paymentStatus = 'FAILED';
      throw new Error('Verified payment amount or currency mismatch.');
    }

    // Atomic pre-check across all line items before decrementing stock
    for (const item of order.items) {
      const prod = state.products.find((p) => p.id === item.productId);
      if (!prod || prod.stock < item.quantity) {
        throw new Error(`Insufficient stock remaining for ${item.productName}.`);
      }
    }
    for (const item of order.items) {
      const prod = state.products.find((p) => p.id === item.productId);
      if (prod) prod.stock -= item.quantity;
    }

    order.paymentStatus = 'PAID';
    order.fulfillmentStatus = 'PAID';
    order.paystackTxId = input.paystackTxId;
    order.paidAt = new Date().toISOString();
    state.webhookEvents.add(input.eventKey);

    return { order: structuredClone(order), alreadyProcessed: false };
  }

  return prisma.$transaction(async (tx) => {
    const existingEvent = await tx.webhookEvent.findUnique({
      where: { eventKey: input.eventKey },
    });

    const order = await tx.order.findUnique({
      where: { txRef: input.txRef },
      include: { items: true },
    });

    if (!order) {
      throw new Error('Order not found for transaction reference.');
    }

    if (order.paymentStatus === 'PAID' || existingEvent) {
      return {
        order: {
          id: order.id,
          orderNumber: order.orderNumber,
          txRef: order.txRef,
          paystackTxId: order.paystackTxId,
          userId: order.userId,
          customerEmail: order.customerEmail,
          customerName: order.customerName,
          customerPhone: order.customerPhone,
          shippingAddress: order.shippingAddress,
          shippingCity: order.shippingCity,
          shippingState: order.shippingState,
          shippingPostal: order.shippingPostal,
          shippingCountry: order.shippingCountry,
          subtotalNgn: order.subtotalNgn,
          shippingNgn: order.shippingNgn,
          totalNgn: order.totalNgn,
          currency: order.currency,
          paymentStatus: order.paymentStatus as PaymentStatus,
          fulfillmentStatus: order.fulfillmentStatus as FulfillmentStatus,
          paidAt: order.paidAt ? order.paidAt.toISOString() : null,
          createdAt: order.createdAt.toISOString(),
          items: order.items.map((i) => ({
            id: i.id,
            productId: i.productId,
            productName: i.productName,
            productVolume: i.productVolume,
            unitPriceNgn: i.unitPriceNgn,
            quantity: i.quantity,
          })),
        },
        alreadyProcessed: true,
      };
    }

    if (
      input.chargedCurrency !== order.currency ||
      input.chargedAmount < order.totalNgn
    ) {
      await tx.order.update({
        where: { id: order.id },
        data: { paymentStatus: 'FAILED' },
      });
      throw new Error('Verified payment amount or currency mismatch.');
    }

    // Atomic conditional stock decrements prevent race-condition overselling
    for (const item of order.items) {
      const result = await tx.product.updateMany({
        where: {
          id: item.productId,
          stock: { gte: item.quantity },
        },
        data: {
          stock: { decrement: item.quantity },
        },
      });
      if (result.count !== 1) {
        throw new Error(`Insufficient stock remaining for ${item.productName}.`);
      }
    }

    await tx.webhookEvent.create({
      data: {
        eventKey: input.eventKey,
        txRef: input.txRef,
        payloadHash: input.paystackTxId,
      },
    });

    const updated = await tx.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: 'PAID',
        fulfillmentStatus: 'PAID',
        paystackTxId: input.paystackTxId,
        paidAt: new Date(),
      },
      include: { items: true },
    });

    return {
      order: {
        id: updated.id,
        orderNumber: updated.orderNumber,
        txRef: updated.txRef,
        paystackTxId: updated.paystackTxId,
        userId: updated.userId,
        customerEmail: updated.customerEmail,
        customerName: updated.customerName,
        customerPhone: updated.customerPhone,
        shippingAddress: updated.shippingAddress,
        shippingCity: updated.shippingCity,
        shippingState: updated.shippingState,
        shippingPostal: updated.shippingPostal,
        shippingCountry: updated.shippingCountry,
        subtotalNgn: updated.subtotalNgn,
        shippingNgn: updated.shippingNgn,
        totalNgn: updated.totalNgn,
        currency: updated.currency,
        paymentStatus: updated.paymentStatus as PaymentStatus,
        fulfillmentStatus: updated.fulfillmentStatus as FulfillmentStatus,
        paidAt: updated.paidAt ? updated.paidAt.toISOString() : null,
        createdAt: updated.createdAt.toISOString(),
        items: updated.items.map((i) => ({
          id: i.id,
          productId: i.productId,
          productName: i.productName,
          productVolume: i.productVolume,
          unitPriceNgn: i.unitPriceNgn,
          quantity: i.quantity,
        })),
      },
      alreadyProcessed: false,
    };
  });
}

export async function markOrderPaymentFailed(txRef: string): Promise<void> {
  const prisma = await resolveActivePrisma();
  if (!prisma) {
    const order = getDemoState().orders.find((o) => o.txRef === txRef);
    if (order && order.paymentStatus === 'PENDING') {
      order.paymentStatus = 'FAILED';
    }
    return;
  }
  await prisma.order.updateMany({
    where: { txRef, paymentStatus: 'PENDING' },
    data: { paymentStatus: 'FAILED' },
  });
}

export async function listOrdersForCustomer(userId: string): Promise<OrderDTO[]> {
  const prisma = await resolveActivePrisma();
  if (!prisma) {
    return getDemoState()
      .orders.filter((o) => o.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  const rows = await prisma.order.findMany({
    where: { userId },
    include: { items: true },
    orderBy: { createdAt: 'desc' },
  });

  return rows.map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    txRef: o.txRef,
    paystackTxId: o.paystackTxId,
    userId: o.userId,
    customerEmail: o.customerEmail,
    customerName: o.customerName,
    customerPhone: o.customerPhone,
    shippingAddress: o.shippingAddress,
    shippingCity: o.shippingCity,
    shippingState: o.shippingState,
    shippingPostal: o.shippingPostal,
    shippingCountry: o.shippingCountry,
    subtotalNgn: o.subtotalNgn,
    shippingNgn: o.shippingNgn,
    totalNgn: o.totalNgn,
    currency: o.currency,
    paymentStatus: o.paymentStatus as PaymentStatus,
    fulfillmentStatus: o.fulfillmentStatus as FulfillmentStatus,
    paidAt: o.paidAt ? o.paidAt.toISOString() : null,
    createdAt: o.createdAt.toISOString(),
    items: o.items.map((i) => ({
      id: i.id,
      productId: i.productId,
      productName: i.productName,
      productVolume: i.productVolume,
      unitPriceNgn: i.unitPriceNgn,
      quantity: i.quantity,
    })),
  }));
}

export async function listAllOrdersForAdmin(): Promise<OrderDTO[]> {
  const prisma = await resolveActivePrisma();
  if (!prisma) {
    return [...getDemoState().orders].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  const rows = await prisma.order.findMany({
    include: { items: true },
    orderBy: { createdAt: 'desc' },
  });

  return rows.map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    txRef: o.txRef,
    paystackTxId: o.paystackTxId,
    userId: o.userId,
    customerEmail: o.customerEmail,
    customerName: o.customerName,
    customerPhone: o.customerPhone,
    shippingAddress: o.shippingAddress,
    shippingCity: o.shippingCity,
    shippingState: o.shippingState,
    shippingPostal: o.shippingPostal,
    shippingCountry: o.shippingCountry,
    subtotalNgn: o.subtotalNgn,
    shippingNgn: o.shippingNgn,
    totalNgn: o.totalNgn,
    currency: o.currency,
    paymentStatus: o.paymentStatus as PaymentStatus,
    fulfillmentStatus: o.fulfillmentStatus as FulfillmentStatus,
    paidAt: o.paidAt ? o.paidAt.toISOString() : null,
    createdAt: o.createdAt.toISOString(),
    items: o.items.map((i) => ({
      id: i.id,
      productId: i.productId,
      productName: i.productName,
      productVolume: i.productVolume,
      unitPriceNgn: i.unitPriceNgn,
      quantity: i.quantity,
    })),
  }));
}

export async function updateOrderFulfillmentStatus(
  orderId: string,
  fulfillmentStatus: FulfillmentStatus
): Promise<OrderDTO> {
  const prisma = await resolveActivePrisma();
  if (!prisma) {
    const order = getDemoState().orders.find((o) => o.id === orderId);
    if (!order) throw new Error('Order not found.');
    order.fulfillmentStatus = fulfillmentStatus;
    return structuredClone(order);
  }

  const updated = await prisma.order.update({
    where: { id: orderId },
    data: { fulfillmentStatus },
    include: { items: true },
  });

  return {
    id: updated.id,
    orderNumber: updated.orderNumber,
    txRef: updated.txRef,
    paystackTxId: updated.paystackTxId,
    userId: updated.userId,
    customerEmail: updated.customerEmail,
    customerName: updated.customerName,
    customerPhone: updated.customerPhone,
    shippingAddress: updated.shippingAddress,
    shippingCity: updated.shippingCity,
    shippingState: updated.shippingState,
    shippingPostal: updated.shippingPostal,
    shippingCountry: updated.shippingCountry,
    subtotalNgn: updated.subtotalNgn,
    shippingNgn: updated.shippingNgn,
    totalNgn: updated.totalNgn,
    currency: updated.currency,
    paymentStatus: updated.paymentStatus as PaymentStatus,
    fulfillmentStatus: updated.fulfillmentStatus as FulfillmentStatus,
    paidAt: updated.paidAt ? updated.paidAt.toISOString() : null,
    createdAt: updated.createdAt.toISOString(),
    items: updated.items.map((i) => ({
      id: i.id,
      productId: i.productId,
      productName: i.productName,
      productVolume: i.productVolume,
      unitPriceNgn: i.unitPriceNgn,
      quantity: i.quantity,
    })),
  };
}

export async function getAdminOverviewMetrics() {
  const [products, orders, reviews, settings] = await Promise.all([
    listProducts({ includeArchived: true }),
    listAllOrdersForAdmin(),
    listAllReviewsForAdmin(),
    getStoreSettings(),
  ]);

  const paidOrders = orders.filter((o) => o.paymentStatus === 'PAID');
  const totalRevenueNgn = paidOrders.reduce((sum, o) => sum + o.totalNgn, 0);
  const lowStockProducts = products.filter(
    (p) => !p.isArchived && p.stock <= p.lowStockThreshold
  );

  const activePrisma = await resolveActivePrisma();

  return {
    totalRevenueNgn,
    totalOrders: orders.length,
    paidOrdersCount: paidOrders.length,
    pendingFulfillmentCount: paidOrders.filter(
      (o) => o.fulfillmentStatus === 'PAID' || o.fulfillmentStatus === 'PACKED'
    ).length,
    lowStockCount: lowStockProducts.length,
    lowStockProducts,
    recentOrders: orders.slice(0, 6),
    totalProducts: products.filter((p) => !p.isArchived).length,
    totalReviews: reviews.length,
    settings,
    databaseMode: activePrisma ? 'neon-postgres' : 'demo-fallback',
  };
}
