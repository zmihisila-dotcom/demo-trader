# DEMO TRADER — Telegram Mini App (candlestick update)

Educational demo-only simulator. It uses public Binance market data:
- REST klines endpoint for the latest 100 historical candles.
- Public WebSocket kline stream for updates to the active candle.
- 1m, 5m, 15m, 1h, 4h and 1d intervals.
- Canvas-rendered Japanese candlesticks and volume bars.
- Virtual $10,000 balance, demo buys/sells, portfolio and local trade history.

## Publish
Upload the four files in this folder to the root of your GitHub repository, replacing the existing files, then wait for GitHub Pages to redeploy.

## Data sources
Binance public Spot market-data REST API and WebSocket streams. Market-data access can vary by network/region. The app does not execute real orders or connect to a real trading account.
