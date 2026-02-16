// ═══════════════════════════════════════════════════════
// 📝 SCRIPT.JS — Customer Website Logic
// ═══════════════════════════════════════════════════════
// Handles: Loading menu, Cart operations, WhatsApp ordering

// --- WhatsApp Number (change this to your own number) ---
const WHATSAPP_NUMBER = '923001234567';

// --- Cart State: array of {item, quantity} ---
let cart = [];

// --- All menu items loaded from API ---
let menuItems = [];

// --- Current category filter ---
let activeCategory = 'All';

// ═══════════════════════════════════════
// 🚀 ON PAGE LOAD
// ═══════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  loadMenu();
  setupCartUI();
  loadCartFromStorage();
});

// ═══════════════════════════════════════
// 📡 LOAD MENU FROM API
// ═══════════════════════════════════════
async function loadMenu() {
  const grid = document.getElementById('menuGrid');
  const filterContainer = document.getElementById('categoryFilter');

  // Show loading spinner
  grid.innerHTML = `
    <div class="loading" style="grid-column: 1/-1;">
      <div class="spinner"></div>
      <p>Loading delicious items...</p>
    </div>
  `;

  try {
    const response = await fetch('/api/items');
    menuItems = await response.json();

    if (menuItems.length === 0) {
      grid.innerHTML = `
        <div class="no-items" style="grid-column: 1/-1;">
          <div class="no-icon">🍽️</div>
          <p>No items on the menu yet. Check back soon!</p>
        </div>
      `;
      return;
    }

    // Build category filter buttons
    buildCategoryFilter(menuItems, filterContainer);

    // Render all items
    renderMenuItems(menuItems);

  } catch (error) {
    console.error('Failed to load menu:', error);
    grid.innerHTML = `
      <div class="no-items" style="grid-column: 1/-1;">
        <div class="no-icon">⚠️</div>
        <p>Could not load menu. Make sure the server is running!</p>
      </div>
    `;
  }
}

// ═══════════════════════════════════════
// 🏷️ BUILD CATEGORY FILTER
// ═══════════════════════════════════════
function buildCategoryFilter(items, container) {
  // Get unique categories
  const categories = ['All', ...new Set(items.map(i => i.category))];

  container.innerHTML = categories.map(cat => `
    <button class="cat-btn ${cat === 'All' ? 'active' : ''}" onclick="filterByCategory('${cat}')">
      ${cat}
    </button>
  `).join('');
}

// Filter menu by category
function filterByCategory(category) {
  activeCategory = category;

  // Update active button style
  document.querySelectorAll('.cat-btn').forEach(btn => {
    btn.classList.toggle('active', btn.textContent.trim() === category);
  });

  // Filter and render
  const filtered = category === 'All'
    ? menuItems
    : menuItems.filter(i => i.category === category);

  renderMenuItems(filtered);
}

// ═══════════════════════════════════════
// 🍔 RENDER MENU ITEMS
// ═══════════════════════════════════════
function renderMenuItems(items) {
  const grid = document.getElementById('menuGrid');

  if (items.length === 0) {
    grid.innerHTML = `
      <div class="no-items" style="grid-column: 1/-1;">
        <div class="no-icon">🔍</div>
        <p>No items in this category.</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = items.map(item => `
    <div class="food-card">
      <div class="card-img-wrap">
        <img src="${item.image}" alt="${item.name}" 
             onerror="this.src='https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&h=300&fit=crop'" loading="lazy">
        <span class="category-badge">${item.category}</span>
      </div>
      <div class="card-body">
        <div class="card-name">${item.name}</div>
        <div class="card-price">Rs. ${item.price.toLocaleString()}</div>
        <button class="add-btn" onclick="addToCart(${item.id})">
          🛒 Add to Cart
        </button>
      </div>
    </div>
  `).join('');
}

// ═══════════════════════════════════════
// 🛒 CART OPERATIONS
// ═══════════════════════════════════════

// Add item to cart
function addToCart(itemId) {
  const item = menuItems.find(i => i.id === itemId);
  if (!item) return;

  const existing = cart.find(c => c.item.id === itemId);
  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({ item, quantity: 1 });
  }

  updateCartUI();
  saveCartToStorage();
  showToast(`${item.name} added to cart!`, 'success');
}

// Increase quantity
function increaseQty(itemId) {
  const entry = cart.find(c => c.item.id === itemId);
  if (entry) {
    entry.quantity += 1;
    updateCartUI();
    saveCartToStorage();
  }
}

// Decrease quantity
function decreaseQty(itemId) {
  const entry = cart.find(c => c.item.id === itemId);
  if (entry) {
    entry.quantity -= 1;
    if (entry.quantity <= 0) {
      removeFromCart(itemId);
    } else {
      updateCartUI();
      saveCartToStorage();
    }
  }
}

// Remove item from cart
function removeFromCart(itemId) {
  cart = cart.filter(c => c.item.id !== itemId);
  updateCartUI();
  saveCartToStorage();
}

// Clear entire cart
function clearCart() {
  cart = [];
  updateCartUI();
  saveCartToStorage();
}

// ═══════════════════════════════════════
// 🖥️ CART UI
// ═══════════════════════════════════════
function setupCartUI() {
  // Float button click → open cart
  document.getElementById('cartFloatBtn').addEventListener('click', () => {
    document.getElementById('cartOverlay').classList.add('open');
    document.getElementById('cartPanel').classList.add('open');
  });

  // Overlay click → close cart
  document.getElementById('cartOverlay').addEventListener('click', () => {
    closeCart();
  });

  // Close button
  document.getElementById('cartCloseBtn').addEventListener('click', () => {
    closeCart();
  });
}

function closeCart() {
  document.getElementById('cartOverlay').classList.remove('open');
  document.getElementById('cartPanel').classList.remove('open');
}

function updateCartUI() {
  const cartBody = document.getElementById('cartBody');
  const badge = document.getElementById('cartBadge');
  const totalEl = document.getElementById('cartTotal');
  const whatsappBtn = document.getElementById('whatsappBtn');

  // Update badge count
  const totalItems = cart.reduce((sum, c) => sum + c.quantity, 0);
  badge.textContent = totalItems;
  badge.style.display = totalItems > 0 ? 'flex' : 'none';

  // If cart is empty
  if (cart.length === 0) {
    cartBody.innerHTML = `
      <div class="cart-empty">
        <div class="empty-icon">🛒</div>
        <p>Your cart is empty</p>
        <p style="font-size:0.85rem; margin-top:4px; opacity:0.7;">Add some delicious items!</p>
      </div>
    `;
    totalEl.textContent = 'Rs. 0';
    whatsappBtn.disabled = true;
    return;
  }

  whatsappBtn.disabled = false;

  // Render cart items
  cartBody.innerHTML = cart.map(c => `
    <div class="cart-item">
      <img src="${c.item.image}" alt="${c.item.name}"
           onerror="this.src='https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&h=300&fit=crop'">
      <div class="cart-item-info">
        <div class="cart-item-name">${c.item.name}</div>
        <div class="cart-item-price">Rs. ${(c.item.price * c.quantity).toLocaleString()}</div>
      </div>
      <div class="cart-qty">
        <button onclick="decreaseQty(${c.item.id})">−</button>
        <span class="qty-num">${c.quantity}</span>
        <button onclick="increaseQty(${c.item.id})">+</button>
      </div>
      <button class="remove-btn" onclick="removeFromCart(${c.item.id})" title="Remove">✕</button>
    </div>
  `).join('');

  // Calculate total
  const total = cart.reduce((sum, c) => sum + (c.item.price * c.quantity), 0);
  totalEl.textContent = `Rs. ${total.toLocaleString()}`;
}

// ═══════════════════════════════════════
// 💬 WHATSAPP ORDER
// ═══════════════════════════════════════
function sendWhatsAppOrder() {
  const name = document.getElementById('customerName').value.trim();
  const phone = document.getElementById('customerPhone').value.trim();

  if (!name) {
    showToast('Please enter your name!', 'error');
    document.getElementById('customerName').focus();
    return;
  }

  if (!phone) {
    showToast('Please enter your phone number!', 'error');
    document.getElementById('customerPhone').focus();
    return;
  }

  if (cart.length === 0) {
    showToast('Your cart is empty!', 'error');
    return;
  }

  // Build order message
  const total = cart.reduce((sum, c) => sum + (c.item.price * c.quantity), 0);

  let message = `🍔 *NEW ORDER — My Restaurant*\n`;
  message += `━━━━━━━━━━━━━━━━━━━━\n`;
  message += `👤 *Name:* ${name}\n`;
  message += `📞 *Phone:* ${phone}\n`;
  message += `━━━━━━━━━━━━━━━━━━━━\n`;
  message += `📋 *Order Details:*\n\n`;

  cart.forEach((c, i) => {
    message += `${i + 1}. ${c.item.name}\n`;
    message += `   ${c.quantity} x Rs. ${c.item.price.toLocaleString()} = Rs. ${(c.item.price * c.quantity).toLocaleString()}\n\n`;
  });

  message += `━━━━━━━━━━━━━━━━━━━━\n`;
  message += `💰 *Total: Rs. ${total.toLocaleString()}*\n`;
  message += `━━━━━━━━━━━━━━━━━━━━\n`;
  message += `Thank you for your order! 🙏`;

  // Encode and open WhatsApp
  const encoded = encodeURIComponent(message);
  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encoded}`;

  window.open(url, '_blank');
  showToast('Order sent to WhatsApp! 🎉', 'success');

  // Clear cart after order
  clearCart();
  closeCart();
}

// ═══════════════════════════════════════
// 💾 LOCAL STORAGE (persist cart)
// ═══════════════════════════════════════
function saveCartToStorage() {
  localStorage.setItem('restaurant_cart', JSON.stringify(cart));
}

function loadCartFromStorage() {
  try {
    const saved = localStorage.getItem('restaurant_cart');
    if (saved) {
      cart = JSON.parse(saved);
      updateCartUI();
    }
  } catch (e) {
    cart = [];
  }
}

// ═══════════════════════════════════════
// 🔔 TOAST NOTIFICATIONS
// ═══════════════════════════════════════
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;

  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  toast.innerHTML = `${icons[type] || ''} ${message}`;

  container.appendChild(toast);

  // Remove toast after 3 seconds
  setTimeout(() => {
    toast.remove();
  }, 3000);
}
