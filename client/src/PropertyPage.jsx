import React, {useEffect, useState} from 'react'
import './styles.css'

export default function PropertyPage({serverUrl}){
  const [data,setData] = useState(null)
  const [approvals, setApprovals] = useState(new Set())

  useEffect(()=>{
    fetch(`${serverUrl}/api/reviews/hostaway`).then(r=>r.json()).then(d=>setData(d.data)).catch(()=>{})
    fetch(`${serverUrl}/api/approvals`).then(r=>r.json()).then(d=>setApprovals(new Set(d.approved))).catch(()=>{})
  },[])

  // get slug from URL
  const slug = decodeURIComponent(window.location.pathname.replace('/property/',''))
  if (!data) return <div style={{padding:20}}>Loading property...</div>
  const found = Object.values(data.byListing).find(l=> l.listing.toLowerCase() === slug.toLowerCase())
  if (!found) return <div style={{padding:20}}>Property not found</div>

  const approvedReviews = found.reviews.filter(r=> approvals.has(r.id))

  return (
    <div style={{padding:24}}>
      <div style={{display:'flex',gap:12,alignItems:'center',marginBottom:16}}>
        <a href="/" className="btn secondary">Back</a>
        <h1 style={{margin:0}}>{found.listing}</h1>
      </div>

      <div style={{display:'grid',gridTemplateColumns:'1fr 320px', gap:20}}>
        <div>
          <div className="card">
            <h3>Guest Reviews</h3>
            {approvedReviews.length === 0 && <div>No reviews approved for public display.</div>}
            {approvedReviews.map(r=> (
              <div key={r.id} className="review">
                <div style={{display:'flex',justifyContent:'space-between'}}>
                  <div>
                    <strong>{r.guestName}</strong>
                    <div className="meta">{new Date(r.submittedAt).toLocaleDateString()}</div>
                  </div>
                  <div className="rating">{r.rating ?? '—'}</div>
                </div>
                <div style={{marginTop:8}}>{r.text}</div>
              </div>
            ))}
            
          </div>
        </div>

        <aside>
          <div className="card">
            <h4>Property details</h4>
            <div className="meta">(Mocked details for demo)</div>
            <p style={{marginTop:12}}>This section replicates the Flex property layout — hero image, description, amenities, and then the approved reviews block.</p>
          </div>
        </aside>
      </div>
    </div>
  )
}
