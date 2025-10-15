require('dotenv').config()
const express = require('express')
const fs = require('fs')
const path = require('path')
const cors = require('cors')
const fetch = require('node-fetch')

const app = express()
app.use(cors())
app.use(express.json())

// Serve static files from client/dist in production
const clientDist = path.join(__dirname, '..', 'client', 'dist')
app.use(express.static(clientDist))

function normalizeReviews(parsed){
  if (!parsed || !Array.isArray(parsed.result)) return []
  return parsed.result.map((r) => {
    const categories = (r.reviewCategory || []).map((c) => ({
      category: c.category,
      rating: Number(c.rating)
    }))

    let rating = r.rating
    if (rating == null) {
      const vals = categories.map((c) => c.rating).filter((v) => !Number.isNaN(v))
      rating = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null
    }

    return {
      id: r.id,
      listing: r.listingName || 'Unknown Listing',
      type: r.type,
      channel: r.channel || 'hostaway',
      rating: rating == null ? null : Number((rating).toFixed(2)),
      categories,
      submittedAt: new Date(r.submittedAt).toISOString(),
      guestName: r.guestName || 'Guest',
      text: r.publicReview || '',
      status: r.status || 'unknown'
    }
  })
}

app.get('/api/reviews/hostaway', (req, res) => {
  ;(async ()=>{
    try{
      const account = process.env.HOSTAWAY_ACCOUNT_ID
      const key = process.env.HOSTAWAY_API_KEY
      if (account && key) {
        // Call Hostaway sandbox API server-side. The exact URL and auth may need to be adjusted to match Hostaway docs.
        const url = `https://api.hostaway.com/v1/accounts/${encodeURIComponent(account)}/reviews?sandbox=true`
        const r = await fetch(url, { headers: { 'Authorization': `Bearer ${key}`, 'Accept': 'application/json' }, timeout: 5000 })
        if (r.ok){
          const parsed = await r.json()
          const normalized = normalizeReviews(parsed)
          const byListing = {}
          normalized.forEach((n) => {
            if (!byListing[n.listing]) byListing[n.listing] = { listing: n.listing, reviews: [] }
            byListing[n.listing].reviews.push(n)
          })
          return res.json({ status: 'ok', data: { reviews: normalized, byListing }, source: 'hostaway' })
        }
        // fallthrough to mock
      }
    }catch(e){
      console.error('Hostaway fetch error:', e && e.message ? e.message : e)
      // fall back to mock
    }
    try {
      const filePath = path.join(__dirname, '..', 'data', 'hostaway-mock.json')
      const raw = fs.readFileSync(filePath, 'utf8')
      const parsed = JSON.parse(raw)
      const normalized = normalizeReviews(parsed)

      const byListing = {}
      normalized.forEach((n) => {
        if (!byListing[n.listing]) byListing[n.listing] = { listing: n.listing, reviews: [] }
        byListing[n.listing].reviews.push(n)
      })

      res.json({ status: 'ok', data: { reviews: normalized, byListing }, source: 'mock' })
    } catch (err) {
      console.error(err)
      res.status(500).json({ error: err.message })
    }
  })()
})

// Approvals API - simple file-backed store
const approvalsPath = path.join(__dirname, 'approvals.json')

function readApprovals(){
  try{
    return JSON.parse(fs.readFileSync(approvalsPath, 'utf8'))
  }catch(e){
    return { approved: [] }
  }
}

function writeApprovals(obj){
  fs.writeFileSync(approvalsPath, JSON.stringify(obj, null, 2))
}

app.get('/api/approvals', (req, res) => {
  res.json(readApprovals())
})

app.post('/api/approvals', (req, res) => {
  try{
    const body = req.body
    if (!body || typeof body.id === 'undefined') return res.status(400).json({ error: 'id required' })
    const obj = readApprovals()
    const id = Number(body.id)
    if (body.approved) {
      if (!obj.approved.includes(id)) obj.approved.push(id)
    } else {
      obj.approved = obj.approved.filter(x => x !== id)
    }
    writeApprovals(obj)
    res.json(obj)
  }catch(err){
    console.error(err)
    res.status(500).json({ error: err.message })
  }
})

// Bulk approvals - accept { ids: [1,2,3], approved: true }
app.post('/api/approvals/bulk', (req, res) => {
  try {
    const body = req.body
    if (!body || !Array.isArray(body.ids)) return res.status(400).json({ error: 'ids array required' })
    const approvedFlag = Boolean(body.approved)
    const obj = readApprovals()
    const ids = body.ids.map(i => Number(i))
    if (approvedFlag) {
      ids.forEach(id => { if (!obj.approved.includes(id)) obj.approved.push(id) })
    } else {
      obj.approved = obj.approved.filter(x => !ids.includes(x))
    }
    // dedupe
    obj.approved = Array.from(new Set(obj.approved))
    writeApprovals(obj)
    res.json(obj)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message })
  }
})

// SPA fallback - serve index.html for all non-API routes
app.get('*', (req, res) => {
  res.sendFile(path.join(clientDist, 'index.html'))
})

const port = process.env.PORT || 4000
app.listen(port, ()=> console.log(`Reviews API server listening on http://localhost:${port}`))

