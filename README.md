# Flex Reviews Dashboard - Developer Assessment

This repository contains a small demo Reviews Dashboard (Express backend + Vite + React frontend) for the Flex Living assessment. It uses a mocked Hostaway JSON dataset and allows managers to filter and approve which reviews show on the public property page.

## Quick start

### 1. Install dependencies for server and client

```bash
cd /Users/vedpatel/Documents/Projects/Flex
cd server
npm install
cd ../client
npm install
```

### 2. Run the backend server (Express)

```bash
cd server
npm start
```

The server listens on http://localhost:4000 by default and exposes `/api/reviews/hostaway` plus approvals endpoints.

#### APIs

- **GET /api/reviews/hostaway**
	- Returns normalized review objects and a byListing grouping.

- **GET /api/approvals**
	- Returns `{ approved: [id, ...] }` — IDs of reviews approved to show on the public site.

- **POST /api/approvals**
	- Body: `{ id: number, approved: boolean }` — toggles a single review approval.

- **POST /api/approvals/bulk**
	- Body: `{ ids: [number], approved: boolean }` — bulk toggles multiple approvals in one request.

### 3. Run the frontend dev server (Vite)

```bash
cd client
npm install
npm run dev
```

The Vite client defaults to fetching the API from http://localhost:4000. To point the client at a different server, set the `VITE_SERVER_URL` environment variable before starting the dev server, for example:

```bash
export VITE_SERVER_URL=http://localhost:4000
npm run dev
```

## What I implemented

- **GET /api/reviews/hostaway** — API route that reads a mock JSON file and returns normalized reviews grouped by listing. This is the route that will be tested.
- **Manager dashboard** at `/` that fetches the API, lists properties, and allows toggling "Show on website" per review with filtering, sorting, and bulk approval features.
- **Property details page** at `/property/:slug` that displays approved reviews for the listing.

Mock data is in `data/hostaway-mock.json` and contains representative reviews from different channels.

## Hostaway sandbox (enable live sandbox)

To enable the Hostaway sandbox so the server fetches live reviews instead of the mock, create a `server/.env` file (not committed) or export two environment variables before running the server:

```bash
export HOSTAWAY_ACCOUNT_ID=61148
export HOSTAWAY_API_KEY=f94377ebbbb479490bb3ec364649168dc443dda2e4830facaf5de2e74ccc9152
```

Then start the server as usual:

```bash
cd server
npm install
node index.js
```

The server will try the Hostaway sandbox first and fall back to the local mock if the fetch fails.

## Google Reviews exploration

Google Places API provides access to business reviews through the Places API. Here's how you could integrate it:

### Option 1: Google Places API (New)
- **Endpoint**: Place Details API
- **Documentation**: https://developers.google.com/maps/documentation/places/web-service/place-details
- **Fields**: `reviews` field returns up to 5 most relevant reviews
- **Authentication**: Requires Google Cloud API key
- **Rate limits**: Based on your billing plan
- **Data**: Review text, rating, author name, time, profile photo

### Option 2: Google My Business API
- **Endpoint**: My Business Account Management API
- **Documentation**: https://developers.google.com/my-business/content/review-data
- **Access**: Requires business owner verification
- **Data**: Full review history for owned locations
- **Better for**: Managing responses and getting complete review data

### Implementation approach:
1. Set up Google Cloud project and enable Places API
2. Get API key and restrict it appropriately
3. Add server-side endpoint `/api/reviews/google?place_id=XXX`
4. Normalize Google reviews to match the schema used for Hostaway
5. Merge both sources in the dashboard UI

**Limitations**:
- Places API returns max 5 reviews per location
- Need place_id for each property (can be found via Place Search)
- Costs apply based on API usage

## Hosting / deployment

### Option 1: Simple hosting (Render, Railway, Heroku)

1. Build the client:
```bash
cd client
npm run build
```

2. The built files will be in `client/dist`. For production, you can serve them from any static host or from the Express server by uncommenting the static file serving code in `server/index.js`.

3. Deploy to your hosting platform:
   - **Render**: Create a new Web Service, connect your repo, set build command `cd client && npm install && npm run build && cd ../server && npm install`, start command `cd server && node index.js`
   - **Railway**: Similar setup with build + start commands
   - **Heroku**: Use Procfile with `web: cd server && node index.js`

4. Set environment variables on your hosting platform:
   - `PORT` (usually auto-set)
   - `HOSTAWAY_ACCOUNT_ID` and `HOSTAWAY_API_KEY` (optional, for live sandbox)

### Option 2: VPS (DigitalOcean, AWS EC2, etc.)

1. SSH into your server
2. Install Node.js (v16+)
3. Clone your repository
4. Install dependencies and build:
```bash
cd client && npm install && npm run build
cd ../server && npm install
```
5. Use PM2 or systemd to keep the server running:
```bash
npm install -g pm2
cd server
pm2 start index.js --name flex-reviews
pm2 save
pm2 startup
```
6. Set up Nginx as a reverse proxy (optional but recommended for production)

**Notes**:
- The server creates and maintains `server/approvals.json` for persisting approved review IDs.
- Make sure to backup `approvals.json` if deploying to a new environment.
- For production, consider using a proper database (PostgreSQL, MongoDB) instead of file-based storage.

