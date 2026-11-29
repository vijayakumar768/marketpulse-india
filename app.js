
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
let chartInstance = null;
let favorites = JSON.parse(localStorage.getItem("mp_watchlist") || "[]");

async function loadMarkets() {
  const focus = document.getElementById("focus");

  if (focus) focus.textContent = "Fetching market data...";

  try {
    const url = `${API}?vs_currency=usd&ids=${COINS.join(",")}&order=market_cap_desc&per_page=10&page=1`;
    const response = await fetch(url);

    if (!response.ok) throw new Error(`API ${response.status}`);

    marketData = await response.json();
    renderMarkets();
  } catch (error) {
    if (focus) focus.textContent = "Market data unavailable. Try refreshing.";
    console.error(error);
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

// RSI calculation (Wilder's smoothing)
function calculateRSI(prices, period = 14) {
  if (prices.length <= period) return null;

  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const change = prices[i] - prices[i - 1];
    gains += Math.max(change, 0);
    losses += Math.max(-change, 0);
  }

  let avgGain = gains / period;
  let avgLoss = losses / period;

  for (let i = period + 1; i < prices.length; i++) {
    const change = prices[i] - prices[i - 1];
    const gain = Math.max(change, 0);
    const loss = Math.max(-change, 0);

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgLoss === 0) return 100;

  const rs = avgGain / avgLoss;
  return 100 - (100 / (1 + rs));
}
function calculateEMA(values, period) {
  const multiplier = 2 / (period + 1);
  let ema = values[0];
  const result = [ema];

  for (let i = 1; i < values.length; i++) {
    ema = (values[i] * multiplier) + (ema * (1 - multiplier));
    result.push(ema);
  }

  return result;
}

function calculateMACD(values) {
  const ema12 = calculateEMA(values, 12);
  const ema26 = calculateEMA(values, 26);

  const macdLine = values.map((_, i) => ema12[i] - ema26[i]);
  const signalLine = calculateEMA(macdLine, 9);
  const histogram = macdLine.map((v, i) => v - signalLine[i]);

  return { macdLine, signalLine, histogram };
}
async function loadChart() {
  const coin = document.getElementById("chartCoin")?.value;
  const days = document.getElementById("chartPeriod")?.value;
  const indicator = document.getElementById("indicatorData");
  const canvas = document.getElementById("priceChart");

  if (!coin || !days || !canvas || !indicator) return;

  indicator.textContent = "Loading historical prices...";

  try {
    const url = `https://api.coingecko.com/api/v3/coins/${coin}/market_chart?vs_currency=usd&days=${days}`;
    const response = await fetch(url);

    if (!response.ok) throw new Error(`API ${response.status}`);

    const data = await response.json();
    const prices = data.prices;

    if (!prices || prices.length < 15) {
      throw new Error("Insufficient historical data");
    }

    const values = prices.map(item => item[1]);
    const labels = prices.map(item =>
      new Date(item[0]).toLocaleString()
    );

    const rsi = calculateRSI(values, 14);
    const ema20 = calculateEMA(values, 20);
const ema50 = calculateEMA(values, 50);
const macd = calculateMACD(values);
    const latest = values[values.length - 1];
    const previous = values[values.length - 2];

    if (chartInstance) chartInstance.destroy();

    chartInstance = new Chart(canvas, {
      type: "line",
      data: {
        labels,
        datasets: [
  {
    label: `${coinNames[coin]} Price (USD)`,
    data: values,
    borderColor: "#60a5fa",
    backgroundColor: "rgba(96,165,250,0.12)",
    fill: true,
    pointRadius: 0,
    borderWidth: 2,
    tension: 0.15
  },
  {
    label: "EMA 20",
    data: ema20,
    borderColor: "#f59e0b",
    fill: false,
    pointRadius: 0,
    borderWidth: 2,
    tension: 0.1
  },
  {
    label: "EMA 50",
    data: ema50,
    borderColor: "#ef4444",
    fill: false,
    pointRadius: 0,
    borderWidth: 2,
    tension: 0.1
  }
]
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          intersect: false,
          mode: "index"
        },
        plugins: {
          legend: {
            labels: { color: "#e5e7eb" }
          }
        },
        scales: {
          x: {
            ticks: {
              color: "#94a3b8",
              maxTicksLimit: 6
            },
            grid: { color: "#263244" }
          },
          y: {
            ticks: { color: "#94a3b8" },
            grid: { color: "#263244" }
          }
        }
      }
    });

    indicator.innerHTML = `
      <h3>${coinNames[coin]} Technical Data</h3>
      <p><strong>Latest:</strong> ${money(latest)}</p>
      <p><strong>Previous point:</strong> ${money(previous)}</p>
      <p><strong>RSI (14):</strong> ${rsi !== null ? rsi.toFixed(2) : "N/A"}</p>
      <p><strong>RSI interpretation:</strong> ${
        rsi >= 70 ? "Potentially overbought" :
        rsi <= 30 ? "Potentially oversold" :
        "Neutral range"
      }</p>
      <p class="small">RSI is a technical indicator, not a guaranteed signal.</p>
    `;

  } catch (error) {
    indicator.textContent = "Chart unavailable: " + error.message;
    console.error(error);
  }
}

loadMarkets();
