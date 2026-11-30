// Seed script for Supabase cloud database
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Error: Please provide VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY environment variables.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function seed() {
  console.log(`Connecting to Supabase at: ${supabaseUrl}`);

  // 1. Read categories
  const categoriesFile = path.join(projectRoot, 'data', 'categories.json');
  const categories = JSON.parse(fs.readFileSync(categoriesFile, 'utf8'));

  console.log(`Seeding ${categories.length} categories...`);
  for (const cat of categories) {
    const { error } = await supabase.from('categories').upsert({
      id: cat.id,
      name_am: cat.nameAm,
      name_en: cat.nameEn,
      icon_name: cat.iconName,
      theme_color: cat.themeColor,
      side: cat.side || 1,
      description: cat.description || '',
      image: cat.image || '',
      sort_order: cat.sortOrder || 0,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      console.warn(`Warning upserting category ${cat.id}:`, error.message);
    }
  }

  // 2. Read menu items
  const menuFile = path.join(projectRoot, 'data', 'menu.json');
  const menuItems = JSON.parse(fs.readFileSync(menuFile, 'utf8'));

  console.log(`Seeding ${menuItems.length} menu items...`);
  for (const item of menuItems) {
    const { error } = await supabase.from('menu_items').upsert({
      id: item.id,
      name_am: item.nameAm,
      name_en: item.nameEn,
      price: Number(item.price),
      price_note: item.priceNote || null,
      category_id: item.categoryId,
      description_am: item.descriptionAm || '',
      description_en: item.descriptionEn || '',
      ingredients_am: item.ingredientsAm || [],
      dietary: item.dietary || [],
      featured: Boolean(item.featured),
      image: item.image || '',
      available: item.available !== undefined ? Boolean(item.available) : true,
      aliases: item.aliases || [],
      sort_order: item.sortOrder || 0,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      console.warn(`Warning upserting item ${item.id}:`, error.message);
    }
  }

  console.log('Seeding completed successfully!');
}

seed().catch(console.error);
