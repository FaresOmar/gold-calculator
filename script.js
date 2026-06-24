const STORAGE_KEY = 'goldInvestmentEntries';
const PRICE_DATA_KEY = 'goldPriceCurrentValues';

const form = document.getElementById('investment-form');
const marketPriceForm = document.getElementById('market-price-form');
const marketPrice24Input = document.getElementById('market-price-24k');
const marketPrice21Input = document.getElementById('market-price-21k');
const entriesTableBody = document.querySelector('#entries-table tbody');
const totalCostEl = document.getElementById('total-cost');
const totalValueEl = document.getElementById('total-value');
const totalReturnEl = document.getElementById('total-return');
const clearStorageButton = document.getElementById('clear-storage');
const currentPriceDisplay = document.getElementById('current-price-display');
const currentPriceStatus = document.getElementById('current-price-status');
const karatSelect = document.getElementById('entry-karat');

let entries = [];
let currentPrices = { 24: null, 21: null };

function formatMoney(value) {
  return Number(value).toLocaleString('en-EG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function loadEntries() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    entries = [];
    return;
  }

  try {
    entries = JSON.parse(raw) || [];
  } catch (error) {
    entries = [];
  }
}

function saveEntries() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function setCurrentPriceStatus(message, isError = false) {
  currentPriceStatus.textContent = message;
  currentPriceStatus.style.color = isError ? '#ff8b8b' : '#aab7e1';
}

function getStoredPrices() {
  const raw = localStorage.getItem(PRICE_DATA_KEY);
  if (!raw) return null;

  try {
    const stored = JSON.parse(raw);
    if (typeof stored.price24 !== 'number' || typeof stored.price21 !== 'number') {
      return null;
    }

    return { price24: stored.price24, price21: stored.price21 };
  } catch (error) {
    return null;
  }
}

function setStoredPrices(price24, price21) {
  localStorage.setItem(
    PRICE_DATA_KEY,
    JSON.stringify({ price24, price21 })
  );
}

function setCurrentPriceForSelectedKarat() {
  const karat = karatSelect.value;
  const price = currentPrices[karat];
  if (!Number.isFinite(price)) {
    currentPriceDisplay.textContent = 'Enter 24k and 21k prices above.';
    return;
  }

  currentPriceDisplay.textContent = `${formatMoney(price)} EGP/g`;
}

function updateCurrentPriceDisplay() {
  const prices = getStoredPrices();
  if (prices) {
    currentPrices = { 24: prices.price24, 21: prices.price21 };
    setCurrentPriceForSelectedKarat();
    setCurrentPriceStatus(`Using manually entered prices for ${karatSelect.value}k.`);
    marketPrice24Input.value = prices.price24;
    marketPrice21Input.value = prices.price21;
  } else {
    currentPrices = { 24: null, 21: null };
    currentPriceDisplay.textContent = 'Enter 24k and 21k prices above.';
    setCurrentPriceStatus('Current prices are required before adding entries.');
  }
}

function calculateRow(entry) {
  const cost = entry.purchaseTotal;
  const currentPrice = currentPrices[entry.karat];
  const currentValue = Number.isFinite(currentPrice) ? entry.weight * currentPrice : 0;
  const gain = currentValue - cost;
  const gainPercent = cost ? (gain / cost) * 100 : 0;
  return { cost, currentValue, gain, gainPercent, currentPrice };
}

function renderEntries() {
  entriesTableBody.innerHTML = '';

  let totalCost = 0;
  let totalValue = 0;

  entries.forEach((entry, index) => {
    const { cost, currentValue, gain, gainPercent, currentPrice } = calculateRow(entry);
    totalCost += cost;
    totalValue += currentValue;

    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${entry.date}</td>
      <td>${entry.karat}k</td>
      <td>${formatMoney(entry.weight)}</td>
      <td>${formatMoney(entry.purchaseTotal)}</td>
      <td>${Number.isFinite(currentPrice) ? formatMoney(currentPrice) : '—'}</td>
      <td>${formatMoney(cost)}</td>
      <td>${formatMoney(currentValue)}</td>
      <td class="${gain >= 0 ? 'return-positive' : 'return-negative'}">${gain >= 0 ? '+' : ''}${formatMoney(gain)} (${gainPercent >= 0 ? '+' : ''}${gainPercent.toFixed(2)}%)</td>
      <td><button class="delete-button" data-index="${index}">Remove</button></td>
    `;

    entriesTableBody.appendChild(row);
  });

  totalCostEl.textContent = formatMoney(totalCost);
  totalValueEl.textContent = formatMoney(totalValue);
  const totalGain = totalValue - totalCost;
  const totalGainPercent = totalCost ? (totalGain / totalCost) * 100 : 0;
  totalReturnEl.textContent = `${formatMoney(totalGain)} (${totalGainPercent >= 0 ? '+' : ''}${totalGainPercent.toFixed(2)}%)`;
}

function resetForm() {
  form.reset();
  const today = new Date().toISOString().slice(0, 10);
  document.getElementById('entry-date').value = today;
}

function addEntry(entry) {
  entries.push(entry);
  saveEntries();
  renderEntries();
}

marketPriceForm.addEventListener('input', () => {
  const price24 = parseFloat(marketPrice24Input.value);
  const price21 = parseFloat(marketPrice21Input.value);

  if (Number.isFinite(price24) && Number.isFinite(price21) && price24 > 0 && price21 > 0) {
    currentPrices = { 24: price24, 21: price21 };
    setStoredPrices(price24, price21);
    setCurrentPriceForSelectedKarat();
    setCurrentPriceStatus('Current prices updated live.');
    renderEntries();
  } else {
    currentPrices = { 24: null, 21: null };
    setCurrentPriceStatus('Enter valid 24k and 21k prices to update values live.', true);
  }
});

form.addEventListener('submit', event => {
  event.preventDefault();

  const date = document.getElementById('entry-date').value;
  const karat = document.getElementById('entry-karat').value;
  const weight = parseFloat(document.getElementById('entry-weight').value);
  const purchaseTotal = parseFloat(document.getElementById('entry-purchase-price').value);

  if (!date || !karat || isNaN(weight) || isNaN(purchaseTotal)) {
    return;
  }

  const currentPrice = currentPrices[karat];
  if (!Number.isFinite(currentPrice)) {
    setCurrentPriceStatus('Please save current prices before adding an entry.', true);
    return;
  }

  const entry = {
    id: Date.now(),
    date,
    karat,
    weight,
    purchaseTotal,
    currentPrice,
  };

  addEntry(entry);
  resetForm();
});

karatSelect.addEventListener('change', () => {
  setCurrentPriceForSelectedKarat();
});

entriesTableBody.addEventListener('click', event => {
  const button = event.target.closest('button[data-index]');
  if (!button) return;

  const index = Number(button.dataset.index);
  if (Number.isNaN(index)) return;

  entries.splice(index, 1);
  saveEntries();
  renderEntries();
});

clearStorageButton.addEventListener('click', () => {
  if (!confirm('Delete all gold investment entries?')) return;
  entries = [];
  saveEntries();
  renderEntries();
});

window.addEventListener('DOMContentLoaded', () => {
  loadEntries();
  resetForm();
  updateCurrentPriceDisplay();
  renderEntries();
});
