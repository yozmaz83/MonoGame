# Neon Monopoly (v0.1)
Real-time multiplayer Monopoly-style game. Node + Express + Socket.IO, server-authoritative (dice, movement, money, rent, jail, bankruptcy, victory). Rooms are kept in memory.

## Run locally
    npm install
    npm start        # http://localhost:3000  (uses PORT if set)

## Deploy to Railway
1. Push this folder to a GitHub repository.
2. Railway → New Project → Deploy from GitHub repo. railway.json sets start command and /health check.
3. Service → Settings → Networking → Generate Domain. No environment variables needed yet (PORT is provided by Railway).

## Not yet implemented
Houses/hotels, mortgages, trading, auctions, accounts + PostgreSQL, character selection, sound, friends/public room browser. Rooms are lost on restart.
