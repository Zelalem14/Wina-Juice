import type { IncomingMessage, ServerResponse } from 'http';
import {
  getMenuItems,
  getMenuItemById,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
  getDashboardStats,
  verifyAdminCredentials,
  createToken,
  verifyToken,
} from './db';

function parseRequestBody(req: IncomingMessage): Promise<any> {
  // If Vercel or middleware already parsed the body
  if ((req as any).body !== undefined && (req as any).body !== null) {
    const b = (req as any).body;
    if (typeof b === 'string') {
      try {
        return Promise.resolve(JSON.parse(b));
      } catch {
        return Promise.resolve({ raw: b });
      }
    }
    return Promise.resolve(b);
  }

  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      // 10MB limit for image uploads
      if (body.length > 10 * 1024 * 1024) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        resolve({ raw: body });
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, statusCode: number, data: any) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end(JSON.stringify(data));
}

function getAuthUser(req: IncomingMessage): any | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.substring(7);
  return verifyToken(token);
}

export async function handleApiRequest(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  // Support Vercel rewrite headers or direct req.url
  const rawUrl = (req.headers['x-matched-path'] as string) ||
                 (req.headers['x-real-url'] as string) ||
                 (req.headers['x-invoke-path'] as string) ||
                 req.url || '/';
  const url = new URL(rawUrl, `http://${req.headers.host || 'localhost'}`);
  let pathname = url.pathname;

  // If Vercel rewrote to /api/index or /api, inspect query parameters or x-path
  if (pathname === '/api' || pathname === '/api/index') {
    const q = (req as any).query;
    if (q?.path) {
      const sub = Array.isArray(q.path) ? q.path.join('/') : q.path;
      pathname = `/api/${sub}`;
    }
  }

  // Only handle /api/* requests
  if (!pathname.startsWith('/api')) {
    return false;
  }

  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    });
    res.end();
    return true;
  }

  try {
    // 1. AUTH ROUTES
    if (pathname === '/api/auth/login' && req.method === 'POST') {
      const body = await parseRequestBody(req);
      const { username, password } = body;
      if (!username || !password) {
        sendJson(res, 400, { error: 'Username and password are required' });
        return true;
      }

      if (verifyAdminCredentials(username, password)) {
        const user = { id: 'admin_1', username, role: 'admin' as const };
        const token = createToken(user);
        sendJson(res, 200, { token, user });
      } else {
        sendJson(res, 401, { error: 'Invalid username or password' });
      }
      return true;
    }

    if (pathname === '/api/auth/verify' && req.method === 'GET') {
      const user = getAuthUser(req);
      if (!user) {
        sendJson(res, 401, { error: 'Unauthorized session' });
        return true;
      }
      sendJson(res, 200, { user });
      return true;
    }

    // 2. DASHBOARD STATS
    if (pathname === '/api/stats' && req.method === 'GET') {
      const stats = getDashboardStats();
      sendJson(res, 200, stats);
      return true;
    }

    // 3. MENU ROUTES
    if (pathname === '/api/menu' && req.method === 'GET') {
      const category = url.searchParams.get('category');
      const search = url.searchParams.get('search');
      let items = getMenuItems();

      if (category) {
        items = items.filter((i) => i.categoryId === category);
      }
      if (search) {
        const q = search.toLowerCase().trim();
        items = items.filter(
          (i) =>
            i.nameEn.toLowerCase().includes(q) ||
            i.nameAm.includes(q) ||
            i.aliases?.some((a) => a.toLowerCase().includes(q))
        );
      }
      sendJson(res, 200, items);
      return true;
    }

    if (pathname === '/api/menu' && req.method === 'POST') {
      const user = getAuthUser(req);
      if (!user) {
        sendJson(res, 401, { error: 'Unauthorized: Admin login required' });
        return true;
      }
      const body = await parseRequestBody(req);
      if (!body.nameEn || !body.nameAm || body.price === undefined) {
        sendJson(res, 400, { error: 'English name, Amharic name, and price are required' });
        return true;
      }
      const newItem = createMenuItem(body);
      sendJson(res, 201, newItem);
      return true;
    }

    // Item-specific routes: /api/menu/:id
    const menuItemMatch = pathname.match(/^\/api\/menu\/([^/]+)$/);
    if (menuItemMatch) {
      const id = menuItemMatch[1];

      if (req.method === 'GET') {
        const item = getMenuItemById(id);
        if (!item) {
          sendJson(res, 404, { error: 'Menu item not found' });
          return true;
        }
        sendJson(res, 200, item);
        return true;
      }

      if (req.method === 'PUT') {
        const user = getAuthUser(req);
        if (!user) {
          sendJson(res, 401, { error: 'Unauthorized: Admin login required' });
          return true;
        }
        const body = await parseRequestBody(req);
        const updated = updateMenuItem(id, body);
        if (!updated) {
          sendJson(res, 404, { error: 'Menu item not found' });
          return true;
        }
        sendJson(res, 200, updated);
        return true;
      }

      if (req.method === 'DELETE') {
        const user = getAuthUser(req);
        if (!user) {
          sendJson(res, 401, { error: 'Unauthorized: Admin login required' });
          return true;
        }
        const success = deleteMenuItem(id);
        if (!success) {
          sendJson(res, 404, { error: 'Menu item not found' });
          return true;
        }
        sendJson(res, 200, { success: true, message: 'Item deleted successfully' });
        return true;
      }
    }

    // Quick price patch: /api/menu/:id/price
    const pricePatchMatch = pathname.match(/^\/api\/menu\/([^/]+)\/price$/);
    if (pricePatchMatch && (req.method === 'PATCH' || req.method === 'PUT')) {
      const user = getAuthUser(req);
      if (!user) {
        sendJson(res, 401, { error: 'Unauthorized: Admin login required' });
        return true;
      }
      const id = pricePatchMatch[1];
      const body = await parseRequestBody(req);
      if (body.price === undefined || isNaN(Number(body.price))) {
        sendJson(res, 400, { error: 'Valid price in ETB is required' });
        return true;
      }
      const updated = updateMenuItem(id, { price: Number(body.price) });
      if (!updated) {
        sendJson(res, 404, { error: 'Menu item not found' });
        return true;
      }
      sendJson(res, 200, updated);
      return true;
    }

    // Quick availability patch: /api/menu/:id/availability
    const availPatchMatch = pathname.match(/^\/api\/menu\/([^/]+)\/availability$/);
    if (availPatchMatch && (req.method === 'PATCH' || req.method === 'PUT')) {
      const user = getAuthUser(req);
      if (!user) {
        sendJson(res, 401, { error: 'Unauthorized: Admin login required' });
        return true;
      }
      const id = availPatchMatch[1];
      const body = await parseRequestBody(req);
      if (body.available === undefined) {
        sendJson(res, 400, { error: 'Availability boolean flag is required' });
        return true;
      }
      const updated = updateMenuItem(id, { available: Boolean(body.available) });
      if (!updated) {
        sendJson(res, 404, { error: 'Menu item not found' });
        return true;
      }
      sendJson(res, 200, updated);
      return true;
    }

    // 4. CATEGORIES ROUTES
    if (pathname === '/api/categories' && req.method === 'GET') {
      const categories = getCategories();
      sendJson(res, 200, categories);
      return true;
    }

    if (pathname === '/api/categories' && req.method === 'POST') {
      const user = getAuthUser(req);
      if (!user) {
        sendJson(res, 401, { error: 'Unauthorized: Admin login required' });
        return true;
      }
      const body = await parseRequestBody(req);
      if (!body.nameEn || !body.nameAm) {
        sendJson(res, 400, { error: 'English and Amharic category names are required' });
        return true;
      }
      const newCat = createCategory(body);
      sendJson(res, 201, newCat);
      return true;
    }

    // Category-specific routes: /api/categories/:id
    const categoryMatch = pathname.match(/^\/api\/categories\/([^/]+)$/);
    if (categoryMatch) {
      const id = categoryMatch[1];

      if (req.method === 'GET') {
        const cat = getCategoryById(id);
        if (!cat) {
          sendJson(res, 404, { error: 'Category not found' });
          return true;
        }
        sendJson(res, 200, cat);
        return true;
      }

      if (req.method === 'PUT') {
        const user = getAuthUser(req);
        if (!user) {
          sendJson(res, 401, { error: 'Unauthorized: Admin login required' });
          return true;
        }
        const body = await parseRequestBody(req);
        const updated = updateCategory(id, body);
        if (!updated) {
          sendJson(res, 404, { error: 'Category not found' });
          return true;
        }
        sendJson(res, 200, updated);
        return true;
      }

      if (req.method === 'DELETE') {
        const user = getAuthUser(req);
        if (!user) {
          sendJson(res, 401, { error: 'Unauthorized: Admin login required' });
          return true;
        }
        const result = deleteCategory(id);
        if (!result.success) {
          sendJson(res, 400, { error: result.error, itemCount: result.itemCount });
          return true;
        }
        sendJson(res, 200, { success: true, message: 'Category deleted successfully' });
        return true;
      }
    }

    // 5. IMAGE UPLOAD ROUTE
    if (pathname === '/api/upload' && req.method === 'POST') {
      const user = getAuthUser(req);
      if (!user) {
        sendJson(res, 401, { error: 'Unauthorized: Admin login required' });
        return true;
      }

      const body = await parseRequestBody(req);
      // Support base64 image data or image URL
      if (body.dataUrl) {
        // Return compressed data URL or store locally
        sendJson(res, 200, { url: body.dataUrl });
        return true;
      }

      if (body.imageUrl) {
        sendJson(res, 200, { url: body.imageUrl });
        return true;
      }

      sendJson(res, 400, { error: 'No image data provided' });
      return true;
    }

    // 404 for unknown /api route
    sendJson(res, 404, { error: 'API endpoint not found' });
    return true;
  } catch (error: any) {
    console.error('API Error:', error);
    sendJson(res, 500, { error: error.message || 'Internal Server Error' });
    return true;
  }
}
