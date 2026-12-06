import type { IncomingMessage, ServerResponse } from 'http';
import {
  ApiError,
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
  getDatabaseHealth,
  verifyAdminCredentials,
  createToken,
  verifyToken,
} from './db.js';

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

  // If GET or HEAD, or stream already ended, return empty object
  if (req.method === 'GET' || req.method === 'HEAD' || (req as any).readableEnded || req.complete) {
    return Promise.resolve({});
  }

  return new Promise((resolve) => {
    let body = '';
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      resolve({});
    }, 4000); // Safety timeout so serverless handlers never hang

    req.on('data', (chunk) => {
      if (timedOut) return;
      body += chunk;
      // 10MB limit for image uploads
      if (body.length > 10 * 1024 * 1024) {
        clearTimeout(timeout);
        req.destroy();
        resolve({});
      }
    });

    req.on('end', () => {
      if (timedOut) return;
      clearTimeout(timeout);
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        resolve({ raw: body });
      }
    });

    req.on('error', () => {
      clearTimeout(timeout);
      resolve({});
    });
  });
}

function sendJson(res: ServerResponse, statusCode: number, data: any) {
  if (res.writableEnded) return;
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

function resolveRequestUrl(req: IncomingMessage): { url: URL; pathname: string } {
  const host = (req.headers.host as string) || 'localhost';
  const reqUrl = req.url || '/';

  // Prefer req.url when it directly contains a concrete /api/... path
  const candidateUrls = [
    reqUrl,
    req.headers['x-real-url'] as string,
    req.headers['x-invoke-path'] as string,
    req.headers['x-matched-path'] as string,
  ].filter(Boolean);

  let chosenUrl = reqUrl;
  for (const cand of candidateUrls) {
    if (
      cand.startsWith('/api/') &&
      !cand.includes('[...path]') &&
      !cand.includes('[path]') &&
      cand !== '/api/index'
    ) {
      chosenUrl = cand;
      break;
    }
  }

  let url: URL;
  try {
    url = new URL(chosenUrl, `http://${host}`);
  } catch {
    url = new URL('/', 'http://localhost');
  }

  let pathname = url.pathname;

  const q = (req as any).query;
  if (
    pathname.includes('[...path]') ||
    pathname.includes('[path]') ||
    pathname === '/api' ||
    pathname === '/api/index' ||
    pathname === '/api/'
  ) {
    if (q?.path) {
      const sub = Array.isArray(q.path) ? q.path.join('/') : String(q.path);
      pathname = `/api/${sub.replace(/^\/+/, '')}`;
    } else if (url.searchParams.get('path')) {
      const sub = url.searchParams.get('path') || '';
      pathname = `/api/${sub.replace(/^\/+/, '')}`;
    }
  }

  if (pathname.length > 4 && pathname.endsWith('/')) {
    pathname = pathname.slice(0, -1);
  }

  return { url, pathname };
}

export async function handleApiRequest(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  try {
    const { url, pathname } = resolveRequestUrl(req);

    // Only handle /api/* requests
    if (!pathname.startsWith('/api')) {
      return false;
    }

    // Handle CORS preflight
    if (req.method === 'OPTIONS') {
      if (!res.writableEnded) {
        res.writeHead(204, {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        });
        res.end();
      }
      return true;
    }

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

    // 2. HEALTH & DASHBOARD STATS
    if (pathname === '/api/health' && req.method === 'GET') {
      const health = await getDatabaseHealth();
      sendJson(res, 200, { ok: true, ...health });
      return true;
    }

    if (pathname === '/api/stats' && req.method === 'GET') {
      const stats = await getDashboardStats();
      sendJson(res, 200, stats);
      return true;
    }

    // 3. MENU ROUTES
    if (pathname === '/api/menu' && req.method === 'GET') {
      const category = url.searchParams.get('category');
      const search = url.searchParams.get('search');
      let items = await getMenuItems();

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
      const newItem = await createMenuItem(body);
      sendJson(res, 201, newItem);
      return true;
    }

    // Item-specific routes: /api/menu/:id
    const menuItemMatch = pathname.match(/^\/api\/menu\/([^/]+)$/);
    if (menuItemMatch) {
      const id = decodeURIComponent(menuItemMatch[1]);

      if (req.method === 'GET') {
        const item = await getMenuItemById(id);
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
        const updated = await updateMenuItem(id, body);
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
        const success = await deleteMenuItem(id);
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
      const id = decodeURIComponent(pricePatchMatch[1]);
      const body = await parseRequestBody(req);
      if (body.price === undefined || isNaN(Number(body.price))) {
        sendJson(res, 400, { error: 'Valid price in ETB is required' });
        return true;
      }
      const updated = await updateMenuItem(id, { price: Number(body.price) });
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
      const id = decodeURIComponent(availPatchMatch[1]);
      const body = await parseRequestBody(req);
      if (body.available === undefined) {
        sendJson(res, 400, { error: 'Availability boolean flag is required' });
        return true;
      }
      const updated = await updateMenuItem(id, { available: Boolean(body.available) });
      if (!updated) {
        sendJson(res, 404, { error: 'Menu item not found' });
        return true;
      }
      sendJson(res, 200, updated);
      return true;
    }

    // 4. CATEGORIES ROUTES
    if (pathname === '/api/categories' && req.method === 'GET') {
      const categories = await getCategories();
      sendJson(res, 200, categories);
      return true;
    }

    if (pathname === '/api/categories' && req.method === 'POST') {
      const user = getAuthUser(req);
      if (!user) {
        sendJson(res, 401, { error: 'Unauthorized: Admin login session expired or required' });
        return true;
      }
      const body = await parseRequestBody(req);
      const nameEn = (body.nameEn ?? body.name_en ?? '').toString().trim();
      const nameAm = (body.nameAm ?? body.name_am ?? '').toString().trim();
      if (!nameEn && !nameAm) {
        sendJson(res, 400, { error: 'Category name is required. Please enter an English or Amharic name.' });
        return true;
      }

      const newCat = await createCategory({
        ...body,
        nameEn,
        nameAm,
        description: (body.description ?? '').toString().trim(),
        image: (body.image ?? '').toString().trim(),
        themeColor: body.themeColor || 'green',
        side: body.side ? (Number(body.side) as 1 | 2) : 1,
        iconName: body.iconName || 'Utensils',
      });
      sendJson(res, 201, newCat);
      return true;
    }

    // Category-specific routes: /api/categories/:id
    const categoryMatch = pathname.match(/^\/api\/categories\/([^/]+)$/);
    if (categoryMatch) {
      const id = decodeURIComponent(categoryMatch[1]);

      if (req.method === 'GET') {
        const cat = await getCategoryById(id);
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
        const updated = await updateCategory(id, body);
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
        const result = await deleteCategory(id);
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
      if (body.dataUrl) {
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
    sendJson(res, 404, { error: `API endpoint not found: ${pathname}` });
    return true;
  } catch (error: any) {
    console.error('API Error:', error);
    const status = error instanceof ApiError ? error.statusCode : 500;
    sendJson(res, status, { error: error?.message || 'Internal Server Error' });
    return true;
  }
}
