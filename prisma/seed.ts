import 'dotenv/config';
import { getPrisma } from '../src/lib/prisma';
import { SEED_CATEGORIES, SEED_PRODUCTS, SEED_SETTINGS } from '../src/lib/seed-data';

async function main() {
  const prisma = getPrisma();
  if (!prisma) {
    console.log('DATABASE_URL is not configured. Skipping Postgres seed.');
    return;
  }

  await prisma.storeSettings.upsert({
    where: { id: 'default' },
    update: {},
    create: SEED_SETTINGS,
  });

  for (const cat of SEED_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        sortOrder: cat.sortOrder,
      },
      create: {
        id: cat.id,
        slug: cat.slug,
        name: cat.name,
        description: cat.description,
        sortOrder: cat.sortOrder,
      },
    });
  }

  for (const prod of SEED_PRODUCTS) {
    await prisma.product.upsert({
      where: { slug: prod.slug },
      update: {
        name: prod.name,
        subtitle: prod.subtitle,
        description: prod.description,
        keyIngredients: prod.keyIngredients,
        skinTypes: prod.skinTypes,
        volume: prod.volume,
        priceNgn: prod.priceNgn,
        imageUrl: prod.imageUrl,
        isFeatured: prod.isFeatured,
        categoryId: prod.categoryId,
      },
      create: {
        id: prod.id,
        slug: prod.slug,
        name: prod.name,
        subtitle: prod.subtitle,
        description: prod.description,
        keyIngredients: prod.keyIngredients,
        skinTypes: prod.skinTypes,
        volume: prod.volume,
        priceNgn: prod.priceNgn,
        stock: prod.stock,
        lowStockThreshold: prod.lowStockThreshold,
        imageUrl: prod.imageUrl,
        isFeatured: prod.isFeatured,
        isArchived: prod.isArchived,
        ratingAvg: 0,
        reviewCount: 0,
        categoryId: prod.categoryId,
      },
    });
  }

  console.log('Kora Botanicals database seeded successfully.');
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  });
