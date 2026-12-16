const number = (value) => new Intl.NumberFormat("en-KE").format(value);
const price = (value) => `KES ${number(value)}`;

function renderTraffic(days) {
  const maximum = Math.max(1, ...days.flatMap((day) => [day.visits, day.productViews]));
  document.querySelector("#traffic-chart").innerHTML = days.map((day) => {
    const visitsHeight = Math.max(2, (day.visits / maximum) * 125);
    const interestHeight = Math.max(2, (day.productViews / maximum) * 125);
    return `<div class="chart-day" title="${day.date}: ${day.visits} visits, ${day.productViews} product views">
      <div class="chart-bars"><i class="chart-bar chart-visits" style="height:${visitsHeight}px"></i><i class="chart-bar chart-interest" style="height:${interestHeight}px"></i></div>
      <small>${new Date(`${day.date}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</small>
    </div>`;
  }).join("");
}

function renderOrders(orders) {
  const body = document.querySelector("#orders-table");
  if (!orders.length) {
    body.innerHTML = '<tr><td class="empty-table" colspan="5">No orders booked yet. New customer bookings will show up here.</td></tr>';
    return;
  }
  body.innerHTML = orders.map((order) => {
    const summary = order.items.map((item) => `${item.quantity} × ${escapeHtml(item.name)}`).join("<br>");
    const service = escapeHtml(order.fulfillment || "Pickup");
    const location = order.deliveryLocation ? `<small>📍 ${escapeHtml(order.deliveryLocation)}</small>` : "";
    return `<tr>
      <td><strong>${escapeHtml(order.name)}</strong><small>${escapeHtml(order.email)}</small><small>${escapeHtml(order.phone)}</small></td>
      <td>${summary}${order.notes ? `<small>Note: ${escapeHtml(order.notes)}</small>` : ""}</td>
      <td><strong>${service}</strong>${location}</td>
      <td>${escapeHtml(order.pickupDate)}<small>Booked ${new Date(order.createdAt).toLocaleDateString()}</small></td>
      <td><strong>${price(order.total)}</strong></td>
    </tr>`;
  }).join("");
}

function renderCatalog(products) {
  const container = document.querySelector("#admin-products-list");
  if (!container) return;
  if (!products.length) {
    container.innerHTML = '<p class="empty-table">No active menu items found.</p>';
    return;
  }
  container.innerHTML = products.map((item) => `
    <div class="catalog-item">
      <small>${escapeHtml(item.category)}</small>
      <strong>${escapeHtml(item.name)}</strong>
      <span>${price(item.price)}</span>
    </div>
  `).join("");
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

async function loadDashboard() {
  const error = document.querySelector("#dashboard-error");
  error.textContent = "";
  try {
    const [metricsRes, productsRes] = await Promise.all([
      fetch("/api/admin/metrics", { cache: "no-store" }),
      fetch("/api/products", { cache: "no-store" })
    ]);

    if (!metricsRes.ok) {
      throw new Error(
        metricsRes.status === 401
          ? "Sign in with the dashboard administrator credentials to view metrics."
          : "Dashboard data could not be loaded."
      );
    }

    const data = await metricsRes.json();
    const products = productsRes.ok ? await productsRes.json() : [];

    document.querySelector("#metric-visits").textContent = number(data.pageViews);
    document.querySelector("#metric-products").textContent = number(data.productViews);
    document.querySelector("#metric-orders").textContent = number(data.orders);
    document.querySelector("#metric-revenue").textContent = price(data.revenue);
    document.querySelector("#last-updated").textContent = `Updated ${new Date().toLocaleTimeString()}`;

    renderTraffic(data.days);
    renderOrders(data.recentOrders);
    renderCatalog(products);

    document.querySelector("#popular-products").innerHTML = data.popularProducts.length
      ? data.popularProducts.map((item) => `<div class="popular-row"><strong>${escapeHtml(item.product)}</strong><span>${number(item.views)} views</span></div>`).join("")
      : '<p class="empty-table">Product interest will appear here as customers browse.</p>';
  } catch (requestError) {
    error.textContent = requestError.message;
  }
}

document.querySelector("#refresh-button").addEventListener("click", loadDashboard);
loadDashboard();