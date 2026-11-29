
const COINS = ["bitcoin", "ethereum", "solana", "binancecoin", "ripple"];
const coinNames = {
  bitcoin: "BTC",
  ethereum: "ETH",
  solana: "SOL",
  binancecoin: "BNB",
  ripple: "XRP"
};

const API = "https://api.coingecko.com/api/v3/coins/markets";
let marketData = [];
let favorites = JSON.parse(localStorage.getItem("mp_watchlist") || "[]");

async function loadMarkets() {
  const focus = document.getElementById("focus");
  const grid = document.getElementById("marketGrid");
  const list = document.getElementById("cryptoList");

  if (focus) focus.textContent = "Fetching live market data...";

  try {
    const url = `${API}?vs_currency=usd&ids=${COINS.join(",")}&order=market_cap_desc&per_page=10&page=1`;
    const response = await fetch(url);

    if (!response.ok) throw new Error(`API error: ${response.status}`);

    marketData = await response.json();
    renderMarkets();
  } catch (error) {
    if (focus) focus.textContent = "Market data unavailable. Please try again.";
    console.error("Market fetch failed:", error);
  }
}

function money(value) {
  return Number(value).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value < 1 ? 5 : 2
  });
}

function renderMarkets() {
  const grid = document.getElementById("marketGrid");
  const list = document.getElementById("cryptoList");
  const focus = document.getElementById("focus");

  if (!marketData.length) return;

  if (grid) {
    grid.innerHTML = marketData.slice(0, 4).map(coin => `
      <div class="card">
        <div class="small">${coin.name} (${coinNames[coin.id] || coin.symbol.toUpperCase()})</div>
        <div class="price">${money(coin.current_price)}</div>
        <div class="${coin.price_change_percentage_24h >= 0 ? "green" : "red"}">
          ${coin.price_change_percentage_24h?.toFixed(2) ?? "—"}% (24h)
        </div>
        <div class="small">Market cap: ${money(coin.market_cap)}</div>
      </div>
    `).join("");
  }

  if (list) {
    list.innerHTML = marketData.map(coin => `
      <div class="list">
        <div>
          <strong>${coin.name}</strong>
          <div class="small">${money(coin.current_price)} • 24h
          <span class="${coin.price_change_percentage_24h >= 0 ? "green" : "red"}">
          ${coin.price_change_percentage_24h?.toFixed(2) ?? "—"}%
          </span></div>
        </div>
        <button onclick="toggleFavorite('${coin.id}')">
          ${favorites.includes(coin.id) ? "⭐" : "☆"}
        </button>
      </div>
    `).join("");
  }

  if (focus) {
    focus.innerHTML = `
      <strong>Market data updated</strong>
      <p>Tracking ${marketData.length} crypto assets.</p>
      <button onclick="loadMarkets()">🔄 Refresh</button>
      <p class="small">Data provided by CoinGecko</p>
    `;
  }

  renderWatchlist();
}

function toggleFavorite(id) {
  favorites = favorites.includes(id)
    ? favorites.filter(item => item !== id)
    : [...favorites, id];

  localStorage.setItem("mp_watchlist", JSON.stringify(favorites));
  renderMarkets();
}

function renderWatchlist() {
  const box = document.getElementById("watchlist");
  if (!box) return;

  const selected = marketData.filter(coin => favorites.includes(coin.id));

  box.innerHTML = selected.length
    ? selected.map(coin => `
      <div class="list">
        <span>${coin.name}</span>
        <span>${money(coin.current_price)}</span>
        <button onclick="toggleFavorite('${coin.id}')">❌</button>
      </div>
    `).join("")
    : "Your watchlist is empty. Add coins using ⭐ in Crypto.";
}

function show(id, btn) {
  document.querySelectorAll(".section").forEach(section =>
    section.classList.remove("show")
  );

  document.getElementById(id)?.classList.add("show");

  document.querySelectorAll("nav button").forEach(button =>
    button.classList.remove("active")
  );

  btn.classList.add("active");

  if (id === "watch") renderWatchlist();
}

loadMarkets();

