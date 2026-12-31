const state = {
  session: null,
  menu: { categories: [], items: [] },
  categoryId: 'all',
  search: '',
  cart: new Map(),
};

const $ = (selector) => document.querySelector(selector);
const menuGrid = $('#menuGrid');
const categories = $('#categories');
const notice = $('#notice');

function money(paise) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: state.session?.restaurant.currency ?? 'INR',
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

async function api(path, options) {
  const response = await fetch(`/api/v1${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options?.headers },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body?.detail?.error?.message ?? 'Could not load the menu. Please try again.');
  }
  return body;
}

function tableToken() {
  const match = window.location.pathname.match(/^\/t\/([^/]+)/);
  if (!match) return 'demo';
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

function renderCategories() {
  categories.replaceChildren();
  const all = [{ id: 'all', name: 'All dishes' }, ...state.menu.categories];
  for (const category of all) {
    const button = element('button', 'category-button', category.name);
    button.type = 'button';
    button.setAttribute('aria-pressed', String(state.categoryId === category.id));
    button.addEventListener('click', () => {
      state.categoryId = category.id;
      renderCategories();
      renderMenu();
    });
    categories.append(button);
  }
}

function createDishCard(dish) {
  const card = element('article', 'dish-card');
  const top = element('div', 'dish-top');
  const title = element('h3', 'dish-name', dish.name);
  const diet = element('span', `diet-tag${dish.diet === 'NON_VEG' ? ' non-veg' : ''}`);
  diet.append(element('span', 'diet-dot'), document.createTextNode(dish.diet === 'VEG' ? 'VEG' : 'NON-VEG'));
  top.append(title, diet);

  const description = element('p', 'dish-description', dish.description || 'Made fresh in our kitchen.');
  const bottom = element('div', 'dish-bottom');
  bottom.append(element('span', 'price', money(dish.price)));
  const add = element('button', 'add-button', 'Add to order');
  add.type = 'button';
  add.addEventListener('click', () => addToCart(dish.id));
  bottom.append(add);
  card.append(top, description, bottom);
  return card;
}

function renderMenu() {
  const query = state.search.trim().toLowerCase();
  const dishes = state.menu.items.filter((dish) => {
    const matchesCategory = state.categoryId === 'all' || dish.categoryId === state.categoryId;
    const matchesSearch = !query || `${dish.name} ${dish.description ?? ''}`.toLowerCase().includes(query);
    return matchesCategory && matchesSearch && dish.available;
  });
  menuGrid.replaceChildren();
  if (!dishes.length) {
    menuGrid.append(element('p', 'empty-menu', 'No dishes match that search. Try another name or category.'));
    return;
  }
  for (const dish of dishes) menuGrid.append(createDishCard(dish));
}

function addToCart(id) {
  state.cart.set(id, (state.cart.get(id) ?? 0) + 1);
  renderCart();
  notice.className = 'notice';
  notice.textContent = 'Added to your order.';
}

function renderCart() {
  const cartLines = $('#cartLines');
  const entries = [...state.cart.entries()];
  let total = 0;
  let count = 0;
  cartLines.replaceChildren();
  if (!entries.length) {
    cartLines.append(element('p', 'cart-empty', 'Your order is empty. Add something you like.'));
  } else {
    for (const [id, quantity] of entries) {
      const dish = state.menu.items.find((item) => item.id === id);
      if (!dish) continue;
      count += quantity;
      total += dish.price * quantity;
      const line = element('div', 'cart-line');
      line.append(element('span', '', `${quantity} × ${dish.name}`), element('strong', '', money(dish.price * quantity)));
      cartLines.append(line);
    }
  }
  $('#cartCount').textContent = String(count);
  $('#cartTotal').textContent = money(total);
  $('#orderButton').disabled = count === 0;
}

async function start() {
  try {
    const session = await api('/public/table-sessions', {
      method: 'POST',
      body: JSON.stringify({ tableToken: tableToken() }),
    });
    state.session = session;
    $('#tableLabel').textContent = session.table.label;
    $('#restaurantName').textContent = session.restaurant.name;
    $('#restaurantDescription').textContent = session.restaurant.description || 'Take a look at today’s menu.';
    state.menu = await api(`/public/table-sessions/${encodeURIComponent(session.sessionId)}/menu`);
    renderCategories();
    renderMenu();
    renderCart();
  } catch (error) {
    $('#tableLabel').textContent = `Table ${tableToken()}`;
    notice.className = 'notice error';
    notice.textContent = error instanceof Error ? error.message : 'Could not connect to the server.';
    menuGrid.replaceChildren(element('p', 'empty-menu', 'The menu could not be loaded. Check that the FastAPI server is running, then refresh.'));
  }
}

$('#searchInput').addEventListener('input', (event) => {
  state.search = event.currentTarget.value;
  renderMenu();
});

$('#orderButton').addEventListener('click', () => {
  notice.className = 'notice';
  notice.textContent = 'Order submission will be available when the FastAPI order endpoint is added.';
});

void start();
