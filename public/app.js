const productGrid = document.querySelector("#product-grid");
const pizzaGrid = document.querySelector("#pizza-grid");
const cartItems = document.querySelector("#cart-items");
const inspoGrid = document.querySelector("#inspo-grid");
const cart = new Map();
let allProducts = [];
let currentCategory = "All";
let currentInspoTag = "All";

const formatPrice = (amount) => `KES ${Number(amount).toLocaleString("en-KE")}`;

const REAL_PRODUCT_PHOTOS = {
  cake: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=700&q=80",
  cupcake: "https://images.unsplash.com/photo-1576618148400-f54bed99fcfd?auto=format&fit=crop&w=700&q=80",
  cookie: "https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=700&q=80",
  meatpie: "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=700&q=80",
  chinchin: "https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&w=700&q=80",
  pizza: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=700&q=80",
  default: "https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?auto=format&fit=crop&w=700&q=80"
};

function getProductPhoto(product) {
  if (product.image) return product.image;
  const text = `${product.name} ${product.category}`.toLowerCase();
  if (text.includes("pizza")) return REAL_PRODUCT_PHOTOS.pizza;
  if (text.includes("cupcake")) return REAL_PRODUCT_PHOTOS.cupcake;
  if (text.includes("cookie")) return REAL_PRODUCT_PHOTOS.cookie;
  if (text.includes("meatpie") || text.includes("pie")) return REAL_PRODUCT_PHOTOS.meatpie;
  if (text.includes("chinchin")) return REAL_PRODUCT_PHOTOS.chinchin;
  if (text.includes("cake")) return REAL_PRODUCT_PHOTOS.cake;
  return REAL_PRODUCT_PHOTOS.default;
}

async function recordEvent(type, productId) {
  try {
    await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, productId })
    });
  } catch (error) {
    console.warn("Traffic event could not be recorded.", error);
  }
}

function buildProductCard(product) {
  const photoUrl = getProductPhoto(product);
  return `
    <article class="product-card">
      <div class="product-photo-wrap">
        <img
          src="${photoUrl}"
          alt="${product.name}"
          class="product-photo"
          loading="lazy"
          onerror="this.onerror=null;this.src='${REAL_PRODUCT_PHOTOS.default}';"
        />
        <span class="product-badge">${product.category}</span>
      </div>
      <div class="product-info">
        <h3>${product.name}</h3>
        <p class="product-description">${product.description}</p>
        <div class="product-buy">
          <span class="product-price">${formatPrice(product.price)}</span>
          <button class="add-button" type="button" data-add="${product.id}">Add to order +</button>
        </div>
      </div>
    </article>
  `;
}

function renderProducts() {
  const bakeryItems = allProducts.filter((item) => item.section !== "pizza" && item.category.toLowerCase() !== "pizza");
  const visibleBakery = bakeryItems.filter(
    (product) => currentCategory === "All" || product.category.toLowerCase() === currentCategory.toLowerCase()
  );

  productGrid.innerHTML = visibleBakery.length
    ? visibleBakery.map(buildProductCard).join("")
    : `<p class="empty-cart">No items found in this category right now.</p>`;

  if (pizzaGrid) {
    const pizzaItems = allProducts.filter((item) => item.section === "pizza" || item.category.toLowerCase() === "pizza");
    pizzaGrid.innerHTML = pizzaItems.length
      ? pizzaItems.map(buildProductCard).join("")
      : `<p class="empty-cart">Pizzas are warming up in the oven.</p>`;
  }
}

function renderInspos() {
  if (!inspoGrid) return;
  const list = Array.isArray(window.CAKE_INSPOS) ? window.CAKE_INSPOS : [];
  const visible = list.filter(
    (item) => currentInspoTag === "All" || item.tag.toLowerCase() === currentInspoTag.toLowerCase()
  );

  if (visible.length === 0) {
    inspoGrid.innerHTML = `<p class="empty-cart">No cake inspirations under this tag yet.</p>`;
    return;
  }

  inspoGrid.innerHTML = visible.map((inspo) => `
    <article class="inspo-card">
      <div class="inspo-image-wrap">
        <img src="${inspo.image}" alt="${inspo.title}" class="inspo-image" loading="lazy" onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?auto=format&fit=crop&w=700&q=80';" />
        <span class="inspo-tag">${inspo.tag}</span>
      </div>
      <div class="inspo-body">
        <div class="inspo-meta">
          <span>Serves ${inspo.serves}</span>
          <span>From ${formatPrice(inspo.startingPrice)}</span>
        </div>
        <h3>${inspo.title}</h3>
        <p>${inspo.notes}</p>
        <button type="button" class="inspo-use-btn" data-inspo-title="${inspo.title}">
          Request this design ↗
        </button>
      </div>
    </article>
  `).join("");
}

function renderCart() {
  const entries = [...cart.entries()];
  const quantity = entries.reduce((sum, [, count]) => sum + count, 0);
  const total = entries.reduce((sum, [id, count]) => {
    const product = allProducts.find((item) => item.id === id);
    return sum + (product ? product.price * count : 0);
  }, 0);

  document.querySelector("#cart-count").textContent = quantity;
  document.querySelector("#form-item-count").textContent = `${quantity} ${quantity === 1 ? "item" : "items"}`;
  document.querySelector("#cart-total").textContent = formatPrice(total);

  if (entries.length === 0) {
    cartItems.innerHTML = '<p class="empty-cart">Your basket is waiting for something lovely.</p>';
    return;
  }

  cartItems.innerHTML = entries.map(([id, count]) => {
    const product = allProducts.find((item) => item.id === id);
    if (!product) return "";
    return `<div class="cart-row">
      <span class="cart-product">${product.name}<small>${formatPrice(product.price)} each</small></span>
      <span class="quantity-control"><button type="button" data-change="${id}" data-step="-1" aria-label="Remove one ${product.name}">−</button><span>${count}</span><button type="button" data-change="${id}" data-step="1" aria-label="Add one ${product.name}">+</button></span>
    </div>`;
  }).join("");
}

function attachGridListeners(gridElement) {
  if (!gridElement) return;
  gridElement.addEventListener("click", (event) => {
    const button = event.target.closest("[data-add]");
    if (button) {
      const id = button.dataset.add;
      cart.set(id, Math.min(20, (cart.get(id) || 0) + 1));
      renderCart();
      recordEvent("order_started");
      button.textContent = "Added ✓";
      window.setTimeout(() => { button.textContent = "Add to order +"; }, 1000);
      return;
    }

    const card = event.target.closest(".product-card");
    if (card) {
      const product = allProducts.find((item) => item.name === card.querySelector("h3").textContent);
      if (product) recordEvent("product_view", product.id);
    }
  });
}

attachGridListeners(productGrid);
attachGridListeners(pizzaGrid);

cartItems.addEventListener("click", (event) => {
  const button = event.target.closest("[data-change]");
  if (!button) return;
  const id = button.dataset.change;
  const next = (cart.get(id) || 0) + Number(button.dataset.step);
  if (next <= 0) cart.delete(id);
  else if (next <= 20) cart.set(id, next);
  renderCart();
});

document.querySelector(".filters").addEventListener("click", (event) => {
  const button = event.target.closest("[data-category]");
  if (!button) return;
  currentCategory = button.dataset.category;
  document.querySelectorAll(".filter").forEach((filter) => filter.classList.toggle("active", filter === button));
  renderProducts();
});

// Toggle Kitale Delivery Address & Date Label based on Pickup / Delivery / Sit-In
document.querySelectorAll('input[name="fulfillment"]').forEach((radio) => {
  radio.addEventListener("change", (event) => {
    const mode = event.target.value;
    const locationGroup = document.querySelector("#delivery-location-group");
    const locationInput = document.querySelector("#delivery-location");
    const dateLabel = document.querySelector("#date-label");

    if (mode === "Delivery (Kitale)") {
      locationGroup.classList.remove("hidden");
      locationInput.required = true;
      dateLabel.textContent = "Delivery Date";
    } else if (mode === "Sit-In") {
      locationGroup.classList.add("hidden");
      locationInput.required = false;
      dateLabel.textContent = "Visit Date";
    } else {
      locationGroup.classList.add("hidden");
      locationInput.required = false;
      dateLabel.textContent = "Pickup Date";
    }
  });
});

if (document.querySelector(".inspo-filters")) {
  document.querySelector(".inspo-filters").addEventListener("click", (event) => {
    const button = event.target.closest("[data-inspo-tag]");
    if (!button) return;
    currentInspoTag = button.dataset.inspoTag;
    document.querySelectorAll(".inspo-filter").forEach((btn) => btn.classList.toggle("active", btn === button));
    renderInspos();
  });
}

if (inspoGrid) {
  inspoGrid.addEventListener("click", (event) => {
    const button = event.target.closest("[data-inspo-title]");
    if (!button) return;
    const title = button.dataset.inspoTitle;
    const notesField = document.querySelector("#order-notes");
    const existing = notesField.value.trim();
    const tagText = `Custom Cake Inspo: ${title}`;
    if (!existing.includes(tagText)) {
      notesField.value = existing ? `${existing}\n${tagText}` : tagText;
    }
    document.querySelector("#order-panel").scrollIntoView({ behavior: "smooth" });
    notesField.focus();
  });
}

document.querySelector("#order-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const orderForm = event.currentTarget;
  const message = document.querySelector("#form-message");
  message.classList.remove("error");
  if (cart.size === 0) {
    message.textContent = "Add a treat or pizza to your order before booking.";
    message.classList.add("error");
    return;
  }
  const form = new FormData(orderForm);
  const submit = orderForm.querySelector(".order-submit");
  submit.disabled = true;
  submit.textContent = "Booking your order...";
  try {
    const response = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.get("name"),
        email: form.get("email"),
        phone: form.get("phone"),
        fulfillment: form.get("fulfillment"),
        deliveryLocation: form.get("deliveryLocation"),
        pickupDate: form.get("pickupDate"),
        notes: form.get("notes"),
        items: [...cart.entries()].map(([productId, quantity]) => ({ productId, quantity }))
      })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Your order could not be booked.");
    message.textContent = `Thanks! Your order ${result.orderId.slice(0, 8).toUpperCase()} is booked. We'll be in touch to confirm.`;
    orderForm?.reset();
    document.querySelector("#delivery-location-group").classList.add("hidden");
    document.querySelector("#date-label").textContent = "Pickup Date";
    cart.clear();
    renderCart();
  } catch (error) {
    message.textContent = error.message || "We couldn't reach the bakery. Please try again.";
    message.classList.add("error");
  } finally {
    submit.disabled = false;
    submit.innerHTML = 'Book my order <span aria-hidden="true">↗</span>';
  }
});

async function startStorefront() {
  document.querySelector("#year").textContent = new Date().getFullYear();
  const dateInput = document.querySelector("#pickup-date");
  dateInput.min = new Date().toLocaleDateString("en-CA");
  renderInspos();
  recordEvent("page_view");
  try {
    const response = await fetch("/api/products");
    if (!response.ok) throw new Error("Products could not be loaded.");
    allProducts = await response.json();
    renderProducts();
    renderCart();
  } catch (error) {
    productGrid.textContent = "Our treats are taking a little break. Please refresh the page.";
    console.error(error);
  }
}

startStorefront();