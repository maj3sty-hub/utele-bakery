const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID, timingSafeEqual } = require("node:crypto");

const PORT = Number(process.env.PORT || 3000);
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const PUBLIC_DIR = path.join(__dirname, "public");
const DATA_DIR = process.env.VERCEL
  ? path.join("/tmp","utele-bakery-data")
  : path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "store.json");
// ============================================================================
// DEVELOPER MENU & PHOTO GUIDE:
// - To use your own photos, save them in `public/images/menu/` and change
//   the `image` value below to e.g. "images/menu/bbq-chicken.jpg"
// ============================================================================
const products = [
  // --- BAKERY & SNACKS ---
  {
   id: "cake-1kg",
   section: "bakery",
   name: "1kg Cake",
   category: "Cakes",
   price: 2000,
   description: "Moist, layered cake with your choice of flavor and frosting.",
   image: "https://drive.google.com/thumbnail?id=1RXLR7xx7YCsQwd-Hc8PYRDrHpuszEZ3a&sz=w1000"
  },
  {
    id: "cupcakes",
    section: "bakery",
    name: "Cupcakes",
    category: "Cakes",
    price: 50,
    description: "Soft, fluffy single-serve cupcakes topped with swirled vanilla cream.",
    image: "https://drive.google.com/thumbnail?id=19NZv5479xO5JHgo2nKbklI58hYtZrjyy&sz=w1000"
  },
  {
    id: "cookies",
    section: "bakery",
    name: "Cookies",
    category: "Cookies",
    price: 20,
    description: "Crisp-edged, golden-baked butter cookies made fresh daily.",
    image: "https://drive.google.com/thumbnail?id=1jUgLgE3MR5cwS6PB2v9sfNTctac3SvfQ&sz=w1000"
  },
  {
    id: "meatpie",
    section: "bakery",
    name: "Meatpie",
    category: "Savory",
    price: 100,
    description: "Flaky golden meatpie pocket filled with seasoned minced beef and herbs.",
    image: "https://drive.google.com/thumbnail?id=1M9u4KfyOClX47VGOcELHkPKQr7ZRXCO6&sz=w1000"
  },
  {
    id: "chinchin",
    section: "bakery",
    name: "Chinchin",
    category: "Snacks",
    price: 70,
    description: "Crunchy, lightly sweetened fried pastry bites—perfect for snacking.",
    image: "https://drive.google.com/thumbnail?id=1BX6W-l65Wud4jpYnpm1O0fI911DiNMb-&sz=w1000"
  },

  // --- FRESH OVEN PIZZAS ---
  {
    id: "bbq-chicken-pizza",
    section: "pizza",
    name: "BBQ Chicken Pizza",
    category: "Pizza",
    price: 1100,
    description: "Tender grilled chicken, smoky BBQ sauce, red onions, and melted mozzarella.",
    image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=800&q=80"
  },
  {
    id: "chicken-bacon-pizza",
    section: "pizza",
    name: "Chicken & Bacon Pizza",
    category: "Pizza",
    price: 1200,
    description: "Savory roast chicken strips, crispy bacon bits, sweetcorn, and extra cheese.",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80"
  },
  {
    id: "hawaiian-pizza",
    section: "pizza",
    name: "Hawaiian Pizza",
    category: "Pizza",
    price: 1050,
    description: "Juicy pineapple chunks, smoky ham, rich tomato sauce, and golden mozzarella.",
    image: "https://drive.google.com/thumbnail?id=1k3Xx_EYYqknueVg2J9DHOW9j-UXEZFu3&sz=w1000"
  },
  {
    id: "sausage-bacon-pizza",
    section: "pizza",
    name: "Sausage & Bacon Pizza",
    category: "Pizza",
    price: 1150,
    description: "Spiced beef sausage slices, crispy bacon, green peppers, and mozzarella.",
    image: "https://drive.google.com/thumbnail?id=168BmFI80qUaP-Xvo-5Zx_1iFvtgMox7Z&sz=w1000"
  },
  {
    id: "meat-deluxe-pizza",
    section: "pizza",
    name: "Meat Deluxe Pizza",
    category: "Pizza",
    price: 1350,
    description: "Loaded with seasoned minced beef, pepperoni, sausage, bacon, and mozzarella.",
    image: "https://drive.google.com/thumbnail?id=1ZunKJnQvqiDNOxsd6mk1hDZaLAiyWRd7&sz=w1000"
  }
];

let store;
let writeQueue = Promise.resolve();

async function loadStore() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    store = JSON.parse(await fs.readFile(DATA_FILE, "utf8"));
    if (!Array.isArray(store.orders) || !Array.isArray(store.events)) throw new Error("Invalid store data");
  } catch (error) {
    if (error.code !== "ENOENT" && !(error instanceof SyntaxError)) throw error;
    store = { orders: [], events: [] };
    await persistStore();
  }
}

function persistStore() {
  const snapshot = JSON.stringify(store, null, 2);
  writeQueue = writeQueue.then(() => fs.writeFile(DATA_FILE, snapshot, "utf8"));
  return writeQueue;
}

function sendJson(response, status, value) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(JSON.stringify(value));
}

async function readJson(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 32_768) {
      const error = new Error("Request body is too large");
      error.status = 413;
      throw error;
    }
  }
  try {
    return JSON.parse(body);
  } catch {
    const error = new Error("Please send valid JSON");
    error.status = 400;
    throw error;
  }
}

function isAdmin(request) {
  const header = request.headers.authorization || "";
  const [scheme, encoded] = header.split(" ");
  if (scheme !== "Basic" || !encoded) return false;
  let credentials;
  try {
    credentials = Buffer.from(encoded, "base64").toString("utf8");
  } catch {
    return false;
  }
  const separator = credentials.indexOf(":");
  const username = credentials.slice(0, separator);
  const password = credentials.slice(separator + 1);
  const expected = Buffer.from(ADMIN_PASSWORD);
  const supplied = Buffer.from(password);
  return username === "admin" &&
    supplied.length === expected.length &&
    timingSafeEqual(supplied, expected);
}

function requireAdmin(request, response) {
  if (isAdmin(request)) return true;
  response.writeHead(401, {
    "WWW-Authenticate": 'Basic realm="Utele Bakery dashboard"',
    "Cache-Control": "no-store"
  });
  response.end("Administrator sign-in required");
  return false;
}

function validText(value, maxLength) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= maxLength;
}

function makeMetrics() {
  const now = new Date();
  const start = new Date(now);
  start.setDate(start.getDate() - 13);
  start.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 14 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return { date: date.toISOString().slice(0, 10), visits: 0, productViews: 0 };
  });
  const dayLookup = new Map(days.map((day) => [day.date, day]));
  const productViews = {};
  for (const event of store.events) {
    const day = dayLookup.get(event.createdAt.slice(0, 10));
    if (event.type === "page_view") {
      if (day) day.visits += 1;
    } else if (event.type === "product_view") {
      if (day) day.productViews += 1;
      productViews[event.productId] = (productViews[event.productId] || 0) + 1;
    }
  }
  return {
    pageViews: store.events.filter((event) => event.type === "page_view").length,
    productViews: store.events.filter((event) => event.type === "product_view").length,
    orders: store.orders.length,
    revenue: store.orders.reduce((sum, order) => sum + order.total, 0),
    days,
    popularProducts: Object.entries(productViews)
      .map(([id, views]) => ({ product: products.find((item) => item.id === id)?.name || id, views }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 5),
    recentOrders: [...store.orders].reverse().slice(0, 10)
  };
}

async function serveStatic(pathname, response) {
  const requested = pathname === "/" ? "index.html" : pathname.slice(1);
  const filename = path.resolve(PUBLIC_DIR, requested);
  if (!filename.startsWith(`${PUBLIC_DIR}${path.sep}`)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }
  let content;
  try {
    content = await fs.readFile(filename);
  } catch {
    response.writeHead(404);
    response.end("Not found");
    return;
  }
  const contentType = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp"
  }[path.extname(filename).toLowerCase()] || "application/octet-stream";
  response.writeHead(200, {
    "Content-Type": contentType,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin"
  });
  response.end(content);
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  try {
    if (request.method === "GET" && url.pathname === "/api/products") {
      return sendJson(response, 200, products);
    }
    if (request.method === "POST" && url.pathname === "/api/events") {
      const data = await readJson(request);
      if (!["page_view", "product_view", "order_started", "order_completed"].includes(data.type)) {
        return sendJson(response, 400, { error: "Unsupported event type" });
      }
      if (data.type === "product_view" && !products.some((product) => product.id === data.productId)) {
        return sendJson(response, 400, { error: "Unknown product" });
      }
      store.events.push({
        type: data.type,
        ...(data.type === "product_view" ? { productId: data.productId } : {}),
        createdAt: new Date().toISOString()
      });
      await persistStore();
      return sendJson(response, 202, { recorded: true });
    }
    if (request.method === "POST" && url.pathname === "/api/orders") {
      const data = await readJson(request);
      const allowedFulfillment = ["Pickup", "Delivery (Kitale)", "Sit-In"];
      const fulfillment = allowedFulfillment.includes(data.fulfillment) ? data.fulfillment : "Pickup";

      if (!validText(data.name, 100) || !validText(data.email, 254) ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) ||
          !validText(data.phone, 40) || !validText(data.pickupDate, 10) ||
          !Array.isArray(data.items) || data.items.length < 1 || data.items.length > products.length) {
        return sendJson(response, 400, { error: "Complete the contact, date, and order details." });
      }
      if (fulfillment === "Delivery (Kitale)" && !validText(data.deliveryLocation, 200)) {
        return sendJson(response, 400, { error: "Please enter your delivery location within Kitale." });
      }
      const pickupDate = new Date(`${data.pickupDate}T00:00:00`);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (Number.isNaN(pickupDate.getTime()) || pickupDate < today) {
        return sendJson(response, 400, { error: "Choose a date that is today or later." });
      }
      const items = [];
      for (const item of data.items) {
        const product = products.find((entry) => entry.id === item.productId);
        if (!product || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) {
          return sendJson(response, 400, { error: "One or more order items are invalid." });
        }
        items.push({ productId: product.id, name: product.name, quantity: item.quantity, unitPrice: product.price });
      }
      const order = {
        id: randomUUID(),
        name: data.name.trim(),
        email: data.email.trim(),
        phone: data.phone.trim(),
        fulfillment,
        deliveryLocation: fulfillment === "Delivery (Kitale)" ? data.deliveryLocation.trim() : "",
        pickupDate: data.pickupDate,
        notes: typeof data.notes === "string" ? data.notes.trim().slice(0, 500) : "",
        items,
        total: items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
        createdAt: new Date().toISOString()
      };
      store.orders.push(order);
      store.events.push({ type: "order_completed", createdAt: order.createdAt });
      await persistStore();
      return sendJson(response, 201, { orderId: order.id, total: order.total });
    }
    if (request.method === "GET" && url.pathname === "/api/admin/metrics") {
      if (!requireAdmin(request, response)) return;
      return sendJson(response, 200, makeMetrics());
    }
    if (request.method === "GET" && url.pathname === "/admin") {
      return serveStatic("/admin.html", response);
    }
    if (request.method === "GET" && !url.pathname.startsWith("/api/")) {
      return serveStatic(decodeURIComponent(url.pathname), response);
    }
    return sendJson(response, 404, { error: "Not found" });
  } catch (error) {
    console.error(error);
    return sendJson(response, error.status || 500, {
      error: error.status ? error.message : "Something went wrong. Please try again."
    });
  }
});

if (!ADMIN_PASSWORD) {
  console.error("Set ADMIN_PASSWORD before starting the server.");
  process.exit(1);
}

loadStore()
  .then(() => server.listen(PORT, () => {
    console.log(`Utele Bakery is running at http://localhost:${PORT}`);
  }))
  .catch((error) => {
    console.error("Could not load bakery data:", error);
    process.exit(1);
  });