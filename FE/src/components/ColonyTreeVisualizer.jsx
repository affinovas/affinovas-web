import { useState, useEffect } from 'react'
import { apiService } from '../services/apiService'
import './ColonyTreeVisualizer.css'

export default function ColonyTreeVisualizer({ lang = 'ta', currentUser }) {
  const userName = currentUser?.name || 'Your Account'
  const userGrains = currentUser?.grainsBalance ?? 0
  const userDownline = currentUser?.directAntsCount ?? 0
  const refCode = currentUser?.referralCode || 'AFF-MEMBER'

  // View Mode: 'matrix' (5x Matrix Architecture) vs 'live' (User's actual downline)
  const [viewMode, setViewMode] = useState('matrix')
  const [liveTreeData, setLiveTreeData] = useState(null)
  const [liveSlots, setLiveSlots] = useState(null)

  useEffect(() => {
    async function loadLiveTree() {
      if (!currentUser?.id) return
      try {
        const [treeRes, matrixRes] = await Promise.allSettled([
          apiService.getColonyTree(currentUser.id),
          apiService.getColonyMatrixStatus(currentUser.id)
        ])
        if (treeRes.status === 'fulfilled' && treeRes.value) {
          setLiveTreeData(treeRes.value)
        }
        if (matrixRes.status === 'fulfilled' && matrixRes.value?.baseSlots) {
          setLiveSlots(matrixRes.value.baseSlots)
        }
      } catch (e) {
        console.error('Tree load error', e)
      }
    }
    loadLiveTree()
  }, [currentUser])

  // Matrix Tier Definition (Strictly adhering to 10-Level Reward & Growth Chart)
  const matrixTiers = [
    { level: 1, ants: 5, multiplier: '5 Direct Base', bonus: 100 },
    { level: 2, ants: 25, multiplier: '5× Multiplier', bonus: 200 },
    { level: 3, ants: 125, multiplier: '5× Multiplier', bonus: 300 },
    { level: 4, ants: 625, multiplier: '5× Multiplier', bonus: 400 },
    { level: 5, ants: 3125, multiplier: '5× Multiplier', bonus: 500 },
    { level: 6, ants: 15625, multiplier: '5× Multiplier', bonus: 600 },
    { level: 7, ants: 78125, multiplier: '5× Multiplier', bonus: 700 },
    { level: 8, ants: 390625, multiplier: '5× Multiplier', bonus: 800 },
    { level: 9, ants: 1953125, multiplier: '5× Multiplier', bonus: 900 },
    { level: 10, ants: 9765625, multiplier: '5× Multiplier', bonus: 1000 }
  ]

  // Default selected node for the inspector
  const [selectedNode, setSelectedNode] = useState({
    id: 'ant-root',
    name: userName,
    role: currentUser?.role === 'admin' ? 'Colony Administrator' : 'Colony Founder',
    level: 1,
    multiplier: '5 Direct Base',
    antsCount: 5,
    bonusGrains: 100,
    cumulativeBonus: 100,
    totalDownline: userDownline,
    grainsEarned: userGrains,
    status: 'Active Founder',
    isSlot: false,
    joinDate: currentUser?.createdAt ? new Date(currentUser.createdAt).toLocaleDateString() : 'Active Member'
  })

  const [expandedSlot, setExpandedSlot] = useState(1)

  // 5 Direct Base Slots for Level 1 (Uses authentic live slots when available)
  const directBaseSlots = [1, 2, 3, 4, 5].map((slotNum) => {
    const liveSlot = liveSlots?.find((s) => s.slotNumber === slotNum)
    const isSlotFilled = liveSlot ? liveSlot.isFilled : slotNum <= (currentUser?.directAntsCount || 0)
    return {
      id: slotNum,
      name: liveSlot?.antName || `Direct Ant 0${slotNum}`,
      code: liveSlot?.antCode || null,
      isFilled: isSlotFilled,
      status: isSlotFilled ? `Slot 0${slotNum} (Active)` : `Slot 0${slotNum} (Open Base)`,
      avatar: '🐜',
      tierLvl: 1
    }
  })

  const handleSelectRoot = () => {
    setSelectedNode({
      id: 'ant-root',
      name: userName,
      role: currentUser?.role === 'admin' ? 'Colony Administrator' : 'Colony Founder',
      level: 1,
      multiplier: '5 Direct Base',
      antsCount: 5,
      bonusGrains: 100,
      cumulativeBonus: 100,
      totalDownline: userDownline,
      grainsEarned: userGrains,
      status: 'Active Founder',
      isSlot: false,
      joinDate: currentUser?.createdAt ? new Date(currentUser.createdAt).toLocaleDateString() : 'Active Member'
    })
  }

  const handleSelectSlot = (slot) => {
    setExpandedSlot(slot.id)
    setSelectedNode({
      id: `slot-${slot.id}`,
      name: `${userName} → ${slot.name}`,
      role: `Level 1 Base Branch #${slot.id}`,
      level: 1,
      multiplier: '5 Direct Base',
      antsCount: 5,
      bonusGrains: 100,
      cumulativeBonus: 100,
      totalDownline: 'Level 1 Base Ant',
      grainsEarned: 20, // +20 direct bonus
      status: 'Base Active',
      isSlot: true,
      joinDate: 'Base Network'
    })
  }

  const handleSelectTierLevel = (tier) => {
    const cumulative = matrixTiers.slice(0, tier.level).reduce((sum, t) => sum + t.bonus, 0)
    setSelectedNode({
      id: `tier-${tier.level}`,
      name: `Colony Tier: Level ${tier.level}`,
      role: tier.multiplier,
      level: tier.level,
      multiplier: tier.multiplier,
      antsCount: tier.ants,
      bonusGrains: tier.bonus,
      cumulativeBonus: cumulative,
      totalDownline: `${tier.ants.toLocaleString()} Ants`,
      grainsEarned: tier.bonus,
      status: `Tier ${tier.level} Target`,
      isSlot: false,
      joinDate: 'Colony Matrix Tier'
    })
  }

  return (
    <div className="tree-visualizer-container">
      <div className="tree-header-row">
        <div>
          <h2 className="tree-title">
            {lang === 'ta' ? '🌳 காலனி கட்டமைப்பு வரைபடம்' : '🌳 5× Colony Matrix Visualizer'}
          </h2>
          <p className="tree-subtitle">
            {lang === 'ta'
              ? '5 நேரடி எறும்புகளின் அடிப்படை (Level 1 Base) மற்றும் 10 நிலைகளில் 5x அடுக்கு வளர்ச்சியை வரைபடத்தில் காணலாம்.'
              : 'Interactive visualization of the 5 Direct Base and 5× multiplier progression across all 10 colony levels.'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="tree-stats-badge">
            <span>5 Direct Base: <strong>5 Slots</strong></span>
            <span>Multiplier: <strong>5× Scale</strong></span>
            <span>Max Depth: <strong>10 Levels</strong></span>
          </div>
          <div className="preview-lang-switch">
            <button
              className={`mini-lang-btn ${viewMode === 'matrix' ? 'active' : ''}`}
              onClick={() => setViewMode('matrix')}
              style={{ fontWeight: 800 }}
            >
              5× Matrix Map
            </button>
            <button
              className={`mini-lang-btn ${viewMode === 'live' ? 'active' : ''}`}
              onClick={() => setViewMode('live')}
              style={{ fontWeight: 800 }}
            >
              My Account Downlines
            </button>
          </div>
        </div>
      </div>

      <div className="tree-layout-grid">
        {/* Left: Interactive Graphical Tree */}
        <div className="tree-canvas-panel">
          {viewMode === 'matrix' ? (
            <>
              {/* Level 0: Founder (You) */}
              <div className="tree-level-row">
                <div
                  className={`tree-node root-node ${selectedNode?.id === 'ant-root' ? 'selected' : ''}`}
                  onClick={handleSelectRoot}
                >
                  <div className="node-crown">👑</div>
                  <div className="node-avatar">🐜</div>
                  <div className="node-info">
                    <span className="node-name">{userName}</span>
                    <span className="node-tag">Founder Node</span>
                  </div>
                  <div className="node-pill">Level 1 Base (5 Slots)</div>
                </div>
              </div>

              {/* SVG Connector Stem */}
              <div className="tree-connector-stem">
                <div className="stem-line"></div>
                <div className="stem-glow-dot"></div>
              </div>

              {/* Level 1: 5 Direct Base Slots */}
              <div style={{ textAlign: 'center', marginBottom: '0.5rem' }}>
                <span className="node-badge-level" style={{ background: '#fef3c7', color: '#92400e', fontSize: '0.78rem', padding: '0.25rem 0.75rem' }}>
                  ⭐ LEVEL 1: 5 DIRECT BASE (+100 GRAINS BONUS)
                </span>
              </div>

              <div className="tree-level-row branches-row" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(105px, 1fr))', width: '100%', gap: '0.65rem' }}>
                {directBaseSlots.map((slot) => {
                  const isSelected = selectedNode?.id === `slot-${slot.id}`
                  const isExpanded = expandedSlot === slot.id
                  return (
                    <div
                      key={slot.id}
                      className={`tree-node branch-node ${isExpanded ? 'expanded' : ''} ${isSelected ? 'selected' : ''}`}
                      onClick={() => handleSelectSlot(slot)}
                      style={{ padding: '0.75rem 0.5rem' }}
                    >
                      <div className="node-badge-level" style={{ fontSize: '0.68rem' }}>Slot 0{slot.id}</div>
                      <div className="node-avatar" style={{ width: '32px', height: '32px', fontSize: '1.2rem', margin: '0.2rem auto' }}>
                        {slot.avatar}
                      </div>
                      <div className="node-name" style={{ fontSize: '0.82rem', fontWeight: 800 }}>
                        {slot.name}
                      </div>
                      <div className="node-stat-pill" style={{ fontSize: '0.72rem' }}>
                        +20 Direct 🌾
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Sub-Tree Downline Indicator for 5x Multiplier */}
              <div className="sub-tree-wrapper" style={{ marginTop: '1.25rem' }}>
                <div className="sub-tree-indicator">
                  <span>↳ Slot #{expandedSlot} Downline Projection (5× Geometric Expansion)</span>
                  <span className="sub-tree-badge">5× Multiplier Active</span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '0.75rem', marginTop: '1rem', width: '100%' }}>
                  {matrixTiers.slice(1, 5).map((tier) => (
                    <div
                      key={tier.level}
                      className={`tree-node sub-node ${selectedNode?.id === `tier-${tier.level}` ? 'selected' : ''}`}
                      onClick={() => handleSelectTierLevel(tier)}
                      style={{ flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '0.75rem' }}
                    >
                      <div className="node-badge-level" style={{ fontSize: '0.68rem', background: '#ecfdf5', color: '#065f46' }}>
                        Level {tier.level}
                      </div>
                      <div style={{ fontSize: '1.05rem', fontWeight: 900, color: 'var(--text-dark)', marginTop: '0.25rem' }}>
                        {tier.ants.toLocaleString()} Ants
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--emerald-deep)', fontWeight: 800, marginTop: '0.15rem' }}>
                        +{tier.bonus} Grains 🌾
                      </div>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                        {tier.multiplier}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            /* Live Account Downlines View */
            <div style={{ width: '100%', textAlign: 'center', padding: '1.5rem 0' }}>
              <div
                className={`tree-node root-node selected`}
                style={{ display: 'inline-flex', margin: '0 auto 1.5rem' }}
              >
                <div className="node-crown">👑</div>
                <div className="node-avatar">🐜</div>
                <div className="node-info">
                  <span className="node-name">{userName}</span>
                  <span className="node-tag">Your Account ({refCode})</span>
                </div>
                <div className="node-pill">{userDownline} Active Referrals</div>
              </div>

              {liveTreeData?.directBranches && liveTreeData.directBranches.length > 0 ? (
                <div style={{ width: '100%', marginTop: '1rem' }}>
                  <div style={{ fontSize: '0.85rem', color: 'var(--emerald-deep)', fontWeight: 800, marginBottom: '0.75rem' }}>
                    ✓ {liveTreeData.directBranches.length} Active Direct Downline(s) in Database:
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem' }}>
                    {liveTreeData.directBranches.map((branch) => (
                      <div
                        key={branch.id}
                        className="tree-node branch-node selected"
                        style={{ padding: '0.85rem', textAlign: 'center' }}
                      >
                        <div className="node-avatar" style={{ margin: '0 auto 0.3rem' }}>🐜</div>
                        <strong style={{ fontSize: '0.85rem', display: 'block', color: 'var(--text-dark)' }}>{branch.name}</strong>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{branch.referralCode}</span>
                        <div style={{ fontSize: '0.72rem', color: 'var(--emerald-deep)', fontWeight: 800, marginTop: '0.2rem' }}>
                          +{branch.grainsContributed} 🌾 • {branch.antsCount} sub-ants
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : userDownline === 0 ? (
                <div
                  style={{
                    padding: '2rem 1.5rem',
                    background: '#ffffff',
                    borderRadius: '18px',
                    border: '1px dashed var(--border-emerald)',
                    maxWidth: '460px',
                    margin: '0 auto'
                  }}
                >
                  <div style={{ fontSize: '2.5rem', marginBottom: '0.65rem' }}>🌱</div>
                  <h4 style={{ color: 'var(--text-dark)', fontSize: '1.1rem', marginBottom: '0.4rem', fontWeight: 800 }}>
                    {lang === 'ta' ? 'நேரடி எறும்புகள் தொடக்கப் புள்ளி' : 'Start Your 5 Direct Base'}
                  </h4>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', lineHeight: 1.6, margin: '0 0 1rem' }}>
                    {lang === 'ta'
                      ? `உங்கள் குறிப்புக் குறியீட்டைப் (${refCode}) பயன்படுத்தி முதல் 5 உறுப்பினர்களை சேர்த்து Level 1 Base-ஐ (+100 தானியங்கள்) நிறைவு செய்யுங்கள்!`
                      : `Share your referral pass (${refCode}) with your first 5 friends to unlock your Level 1 Base milestone (+100 Grains)!`}
                  </p>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', background: '#ecfdf5', padding: '0.4rem 1rem', borderRadius: '9999px', fontSize: '0.82rem', color: 'var(--emerald-deep)', fontWeight: 800 }}>
                    <span>Invite Pass:</span>
                    <code>{refCode}</code>
                  </div>
                </div>
              ) : (
                <div style={{ padding: '1rem', background: '#ffffff', borderRadius: '16px', border: '1px solid var(--border-emerald)' }}>
                  <p style={{ color: 'var(--emerald-deep)', fontWeight: 800, margin: 0 }}>
                    ✓ You have {userDownline} active direct downlines registered.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Ant / Tier Inspector Panel */}
        <div className="node-inspector-panel">
          <div className="inspector-header">
            <span className="inspector-tag">Colony Matrix Inspector</span>
            <span className="inspector-status-pill">{selectedNode?.status || 'Active'}</span>
          </div>

          <div className="inspector-profile">
            <div className="inspector-avatar">🐜</div>
            <div>
              <h3 className="inspector-name" style={{ fontSize: '1.15rem' }}>{selectedNode?.name}</h3>
              <p className="inspector-role">{selectedNode?.role}</p>
            </div>
          </div>

          <div className="inspector-metrics-grid">
            <div className="inspector-metric-card">
              <div className="metric-title">{lang === 'ta' ? 'வளர்ச்சி விகிதம்' : 'Expansion Multiplier'}</div>
              <div className="metric-val" style={{ fontSize: '1.15rem', color: 'var(--champagne-honey)' }}>
                {selectedNode?.multiplier || '5 Direct Base'}
              </div>
            </div>

            <div className="inspector-metric-card">
              <div className="metric-title">{lang === 'ta' ? 'தேவையான எறும்புகள்' : 'Ants Required'}</div>
              <div className="metric-val" style={{ fontSize: '1.15rem', color: '#fff' }}>
                {selectedNode?.antsCount ? selectedNode.antsCount.toLocaleString() : '5'} Ants
              </div>
            </div>

            <div className="inspector-metric-card">
              <div className="metric-title">{lang === 'ta' ? 'நிலை போனஸ்' : 'Tier Milestone Bonus'}</div>
              <div className="metric-val" style={{ fontSize: '1.15rem', color: '#a7f3d0' }}>
                +{selectedNode?.bonusGrains || 100} 🌾
              </div>
            </div>

            <div className="inspector-metric-card">
              <div className="metric-title">{lang === 'ta' ? 'மொத்த திரட்டல்' : 'Cumulative Yield'}</div>
              <div className="metric-val" style={{ fontSize: '1.15rem', color: 'var(--champagne-honey)' }}>
                {selectedNode?.cumulativeBonus ? selectedNode.cumulativeBonus.toLocaleString() : '100'} 🌾
              </div>
            </div>
          </div>

          {/* Level Progress Meter */}
          <div className="branch-progress-meter">
            <div className="meter-header">
              <span>{lang === 'ta' ? '10-நிலை முன்னேற்றம்' : '10-Level Growth Progress'}</span>
              <span>Level {selectedNode?.level || 1} / 10</span>
            </div>
            <div className="meter-track">
              <div
                className="meter-fill"
                style={{ width: `${Math.max(10, ((selectedNode?.level || 1) / 10) * 100)}%` }}
              ></div>
            </div>
            <p className="meter-footnote">
              {lang === 'ta'
                ? '🔒 Level 10 அடையும் போது +1,000 போனஸ் மற்றும் மொத்த 5,500 தானியங்கள் நிறைவடையும்.'
                : '🔒 Level 10 achieves the top milestone of +1,000 Grains (totaling 5,500 Grains across the matrix).'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
