import React, { useEffect, useState } from 'react'
import './styles.css'
import { Routes, Route, useNavigate } from 'react-router-dom'
import PropertyPage from './PropertyPage'
import LOGO_PNG from './Logo.png'

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:4000'
const API = `${SERVER_URL}/api/reviews/hostaway`

function Header(){
  return (
    <header className="app-header">
      <div className="brand">
        <img src={LOGO_PNG} alt="Flex logo" />
        <div>
          <div className="title">Flex Reviews Dashboard</div>
        </div>
      </div>
    </header>
  )
}

function DashboardView(){
  const [data,setData] = useState(null)
  const [approvals,setApprovals] = useState(new Set())
  const [filterText,setFilterText] = useState('')
  const [minRating,setMinRating] = useState('')
  const [category,setCategory] = useState('')
  const [channel,setChannel] = useState('')
  const [daysAgo,setDaysAgo] = useState('')
  const [sortBy,setSortBy] = useState('')
  const [approving,setApproving] = useState(false)
  const [status,setStatus] = useState(null) // {type: 'success'|'error', text: string}
  const navigate = useNavigate()

  useEffect(()=>{
    fetch(API).then(r=>r.json()).then(d=>setData(d.data)).catch(()=>{})
    fetch(`${SERVER_URL}/api/approvals`).then(r=>r.json()).then(d=>setApprovals(new Set(d.approved))).catch(()=>setApprovals(new Set()))
  },[])

  const categories = new Set()
  const channels = new Set()
  if (data){
    data.reviews.forEach(r=>{
      r.categories.forEach(c=>categories.add(c.category))
      channels.add(r.channel)
    })
  }

  function applyFiltersToListings(listings){
    return listings.map(l=>{
      let filtered = l.reviews.filter(r=>{
        if (filterText && !r.listing.toLowerCase().includes(filterText.toLowerCase()) && !r.text.toLowerCase().includes(filterText.toLowerCase())) return false
        if (minRating && Number(r.rating) < Number(minRating)) return false
        if (category && !r.categories.some(c=>c.category === category)) return false
        if (channel && r.channel !== channel) return false
        if (daysAgo){
          const days = Number(daysAgo)
          const cutoff = Date.now() - days*24*60*60*1000
          if (new Date(r.submittedAt).getTime() < cutoff) return false
        }
        return true
      })
      if (sortBy === 'rating') {
        filtered = filtered.slice().sort((a,b)=> (b.rating || 0) - (a.rating || 0))
      }
      return { listing: l.listing, reviews: filtered }
    }).filter(l=> l.reviews.length > 0)
  }

  const listings = data ? applyFiltersToListings(Object.values(data.byListing)) : []

  function openListing(listing){
    const slug = encodeURIComponent(listing)
    navigate(`/property/${slug}`)
  }

  function toggleApproval(id, approved){
    const next = new Set(approvals)
    if (approved) next.add(id)
    else next.delete(id)
    setApprovals(next)
    fetch(`${SERVER_URL}/api/approvals`, {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({id, approved})}).catch(()=>{})
  }

  const visibleCount = listings.reduce((acc, l) => acc + l.reviews.length, 0)

  async function approveVisibleHandler(){
    const ids = []
    listings.forEach(l=> l.reviews.forEach(r=> ids.push(r.id)))
    if (ids.length === 0) return
    const ok = window.confirm(`Approve ${ids.length} visible review(s) to show on the website?`)
    if (!ok) return
    setApproving(true)
    setStatus(null)
    try{
      const res = await fetch(`${SERVER_URL}/api/approvals/bulk`, {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({ids, approved:true})})
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Bulk approval failed')
      setApprovals(new Set(data.approved || []))
      setStatus({type:'success', text:`Approved ${data.approved.length} review(s)`})
    }catch(err){
      // fallback: try per-id requests (best effort)
      try{
        ids.forEach(id => {
          fetch(`${SERVER_URL}/api/approvals`, {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({id, approved:true})}).catch(()=>{})
        })
        const next = new Set(approvals)
        ids.forEach(id=> next.add(id))
        setApprovals(next)
        setStatus({type:'success', text:`Approved ${ids.length} review(s) (partial fallback)`})
      }catch(e){
        setStatus({type:'error', text: err.message || 'Approve failed'})
      }
    }finally{
      setApproving(false)
      setTimeout(()=>setStatus(null), 4500)
    }
  }

  return (
    <div className="container">
      <div style={{display:'flex', gap:12, marginBottom:12}}>
        <input className="search" placeholder="Search text or listing..." value={filterText} onChange={(e)=>setFilterText(e.target.value)} />
        <input className="search" style={{width:110}} placeholder="Min rating" value={minRating} onChange={(e)=>setMinRating(e.target.value)} />
        <select className="search" value={category} onChange={(e)=>setCategory(e.target.value)}>
          <option value="">All categories</option>
          {[...categories].map(c=> <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="search" value={channel} onChange={(e)=>setChannel(e.target.value)}>
          <option value="">All channels</option>
          {[...channels].map(c=> <option key={c} value={c}>{c}</option>)}
        </select>
        <input className="search" style={{width:140}} placeholder="Last N days" value={daysAgo} onChange={(e)=>setDaysAgo(e.target.value)} />
        <div style={{marginLeft:'auto', display:'flex', gap:8, alignItems:'center'}}>
          <button className="btn" onClick={()=>{ setSortBy(prev => prev === 'rating' ? '' : 'rating') }}>
            {sortBy === 'rating' ? 'Unsort' : 'Sort by rating'}
          </button>
          <button className="btn" onClick={approveVisibleHandler} disabled={approving || visibleCount === 0}>
            {approving ? 'Approving...' : `Approve visible`}
          </button>
        </div>
      </div>

      {status && (
        <div style={{marginBottom:12}}>
          <div style={{padding:10, borderRadius:8, color: status.type === 'success' ? '#064e3b' : '#7f1d1d', background: status.type === 'success' ? '#ecfdf5' : '#fff1f2'}}>
            {status.text}
          </div>
        </div>
      )}

      <div className="grid">
        <div className="card main">
          {!data && <div style={{padding:20}}>Loading...</div>}
          {data && listings.length === 0 && <div style={{padding:20,color:'#666'}}>No reviews match the selected filters.</div>}
          {data && listings.map(l=> (
            <div key={l.listing} className="listing card">
              <h3>{l.listing}</h3>
              <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
                <div className="meta">{l.reviews.length} review(s)</div>
                <div style={{fontSize:13,color:'#25634C',fontWeight:700, background:'#EAF6F2', padding:'6px 8px', borderRadius:8}}>{l.reviews.filter(r=> approvals.has(r.id)).length} approved</div>
              </div>
              <div>
                <button className="btn" onClick={()=>openListing(l.listing)}>Open</button>
              </div>
              {l.reviews.map(r=> (
                <div key={r.id} className="review">
                  <div style={{display:'flex',justifyContent:'space-between', alignItems:'center'}}>
                    <div>
                      <div style={{display:'flex',alignItems:'center',gap:8}}>
                        <strong>{r.guestName}</strong>
                        <div className="meta">{new Date(r.submittedAt).toLocaleDateString()}</div>
                      </div>
                    </div>
                    <div style={{display:'flex',alignItems:'center',gap:8}}>
                      <label style={{display:'flex',alignItems:'center',gap:8}}>
                        <input type="checkbox" checked={approvals.has(r.id)} onChange={(e)=>toggleApproval(r.id, e.target.checked)} />
                        <small style={{color:'#666'}}>Show on website</small>
                      </label>
                      <div className="rating">{r.rating ?? '—'}</div>
                    </div>
                  </div>
                  <div style={{marginTop:6}}>{r.text}</div>
                </div>
              ))}
            </div>
          ))}
        </div>

        <aside className="aside">
          <div className="card">
            <h4>Insights</h4>
            <div className="insight">Listings: {data ? Object.keys(data.byListing).length : 0}</div>
            <div className="insight">Total reviews: {data ? data.reviews.length : 0}</div>
            {data && (
              <div style={{marginTop:8}}>
                <strong>Per-listing snapshot</strong>
                {[...Object.values(data.byListing)].slice(0,5).map(l=>{
                  const avg = (l.reviews.reduce((s,r)=> s + (Number(r.rating) || 0), 0) / (l.reviews.length || 1)).toFixed(2)
                  const recentLow = l.reviews.filter(r=> (r.rating || 0) < 4 && (Date.now() - new Date(r.submittedAt).getTime()) < 30*24*60*60*1000).length
                  return <div key={l.listing} style={{marginTop:6}}><div style={{fontWeight:700}}>{l.listing}</div><div className="meta">Avg: {avg} · Low (30d): {recentLow}</div></div>
                })}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}

export default function App(){
  return (
    <div>
      <Header />
      <Routes>
        <Route path="/" element={<DashboardView />} />
        <Route path="/property/:slug" element={<PropertyPage serverUrl={SERVER_URL} />} />
      </Routes>
    </div>
  )
}
