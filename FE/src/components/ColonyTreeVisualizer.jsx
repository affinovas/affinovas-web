import { useState, useEffect } from 'react'
import { apiService } from '../services/apiService'
import './ColonyTreeVisualizer.css'

export default function ColonyTreeVisualizer({ lang = 'en', currentUser, matrixStatus, onShareInvite }) {
  const userName = currentUser?.name || 'Your Account'
  const userGrains = matrixStatus?.totalHarvestedGrains ?? currentUser?.grainsBalance ?? 0
  const userDownline = matrixStatus?.directAntsCount ?? currentUser?.directAntsCount ?? 0
  const refCode = currentUser?.referralCode || 'AFF-MEMBER'

  const [liveTreeData, setLiveTreeData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [selectedBranch, setSelectedBranch] = useState(null)

  useEffect(() => {
    async function loadLiveTree() {
      if (!currentUser?.id) return
      setLoading(true)
      try {
        const treeRes = await apiService.getColonyTree(currentUser.id)
        if (treeRes) {
          setLiveTreeData(treeRes)
        }
      } catch (e) {
        console.error('Tree load error', e)
      } finally {
        setLoading(false)
      }
    }
    loadLiveTree()
  }, [currentUser?.id])

  const branches = liveTreeData?.directBranches || []
  const slots = matrixStatus?.baseSlots || [1, 2, 3, 4, 5].map((n) => ({ slotNumber: n, isFilled: false }))

  return (
    <div className="tree-visualizer-container">
      <div className="tree-header-row">
        <div>
          <h3 className="tree-title">
            {lang === 'ta' ? 'உங்கள் காலனி பரிந்துரை மரம்' : 'Your Colony Referral Tree'}
          </h3>
          <p className="tree-subtitle">
            {lang === 'ta'
              ? 'உங்கள் நேரடி பரிந்துரைகள் (நிலை 1) மற்றும் அவர்களின் இணைப்புகளை இங்கே காணலாம்.'
              : 'Live view of your direct referrals (Level 1 base) and their second-level referrals.'}
          </p>
        </div>

        <div className="tree-stats-badge">
          <span>{lang === 'ta' ? 'நேரடி:' : 'Direct:'} <strong>{userDownline} / 5</strong></span>
          <span>{lang === 'ta' ? 'மொத்த வலைப்பின்னல்:' : 'Total downline:'} <strong>{liveTreeData?.totalDownline ?? userDownline}</strong></span>
        </div>
      </div>

      {loading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
          {lang === 'ta' ? 'பரிந்துரை மரம் ஏற்றப்படுகிறது...' : 'Loading referral tree...'}
        </div>
      ) : (
        <div className="tree-layout-grid">
          <div className="tree-canvas-panel">
            {/* Root Node */}
            <div className="tree-level-row">
              <div
                className={`tree-node root-node ${!selectedBranch ? 'selected' : ''}`}
                onClick={() => setSelectedBranch(null)}
              >
                <div className="node-avatar">A</div>
                <div className="node-info">
                  <span className="node-name">{userName}</span>
                  <span className="node-tag">{refCode}</span>
                </div>
                <div className="node-pill">{userDownline} {lang === 'ta' ? 'நேரடி' : 'direct'}</div>
              </div>
            </div>

            <div className="tree-connector-stem">
              <div className="stem-line"></div>
              <div className="stem-glow-dot"></div>
            </div>

            {/* 5 Direct Base Slots */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', width: '100%', gap: '0.65rem' }}>
              {slots.map((slot) => {
                const branch = branches.find((b) => b.referralCode === slot.antCode) || branches[slot.slotNumber - 1]
                const isSelected = selectedBranch && branch && selectedBranch.id === branch.id
                return (
                  <div
                    key={slot.slotNumber}
                    className={`tree-node branch-node ${slot.isFilled ? 'expanded' : ''} ${isSelected ? 'selected' : ''}`}
                    onClick={() => branch && setSelectedBranch(branch)}
                    style={{ opacity: slot.isFilled ? 1 : 0.72, cursor: branch ? 'pointer' : 'default' }}
                  >
                    <div className="node-badge-level">Slot {slot.slotNumber}</div>
                    <div className="node-name" style={{ fontSize: '0.88rem' }}>
                      {slot.isFilled ? (slot.antName || branch?.name) : (lang === 'ta' ? 'காலியாக உள்ளது' : 'Open slot')}
                    </div>
                    <div className="node-stat-pill">
                      {slot.isFilled
                        ? `${branch?.antsCount ?? 0} ${lang === 'ta' ? 'துணை' : 'sub-referrals'}`
                        : (lang === 'ta' ? 'அழைக்கலாம்' : 'Available')}
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Sub-referrals of selected branch */}
            {selectedBranch && (
              <div className="sub-tree-wrapper" style={{ marginTop: '1.25rem' }}>
                <div className="sub-tree-indicator">
                  <span>{selectedBranch.name} ({selectedBranch.referralCode})</span>
                  <span className="sub-tree-badge">{selectedBranch.subDownlines?.length || 0} {lang === 'ta' ? 'பரிந்துரைகள்' : 'referrals'}</span>
                </div>
                {selectedBranch.subDownlines && selectedBranch.subDownlines.length > 0 ? (
                  <div className="sub-nodes-row">
                    {selectedBranch.subDownlines.map((sub) => (
                      <div key={sub.id} className="tree-node sub-node">
                        <div className="node-name-sm">{sub.name}</div>
                        <div className="node-ants-sm">{sub.referralCode}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-sub-branch">
                    {lang === 'ta'
                      ? 'இந்த உறுப்பினருக்கு இன்னும் துணைப் பரிந்துரைகள் இல்லை.'
                      : 'This member has no referrals yet.'}
                  </div>
                )}
              </div>
            )}

            {branches.length === 0 && (
              <div className="empty-sub-branch" style={{ width: '100%', marginTop: '1.25rem' }}>
                <p style={{ marginBottom: '0.75rem' }}>
                  {lang === 'ta'
                    ? 'உங்கள் முதல் 5 நேரடி பரிந்துரைகளைத் தொடங்க உங்கள் அழைப்பு இணைப்பைப் பகிருங்கள்.'
                    : 'Share your invite link to fill your first 5 direct referral slots.'}
                </p>
                {onShareInvite && (
                  <button type="button" className="nav-cta" onClick={onShareInvite}>
                    {lang === 'ta' ? 'அழைப்பு இணைப்பைப் பகிர்' : 'Share invite link'}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Inspector Panel (High-contrast typography) */}
          <div className="node-inspector-panel">
            <div className="inspector-header">
              <span className="inspector-tag">
                {lang === 'ta' ? 'உறுப்பினர் விவரம்' : 'Selected Node'}
              </span>
              <span className="inspector-status-pill">
                {selectedBranch ? (lang === 'ta' ? 'நேரடி பரிந்துரை' : 'Direct Referral') : (lang === 'ta' ? 'உங்கள் கணக்கு' : 'Your Account')}
              </span>
            </div>

            <div className="inspector-profile">
              <div className="inspector-avatar">A</div>
              <div>
                <h4 className="inspector-name">{selectedBranch ? selectedBranch.name : userName}</h4>
                <p className="inspector-role">{selectedBranch ? selectedBranch.referralCode : refCode}</p>
              </div>
            </div>

            <div className="inspector-metrics-grid">
              <div className="inspector-metric-card">
                <div className="metric-title">{lang === 'ta' ? 'தானிய இருப்பு' : 'Grains Balance'}</div>
                <div className="metric-val" style={{ color: '#b45309' }}>
                  {(selectedBranch ? selectedBranch.grainsContributed : userGrains).toLocaleString()}
                </div>
              </div>

              <div className="inspector-metric-card">
                <div className="metric-title">{lang === 'ta' ? 'நேரடி பரிந்துரைகள்' : 'Direct Referrals'}</div>
                <div className="metric-val" style={{ color: '#064e3b' }}>
                  {selectedBranch ? selectedBranch.antsCount : userDownline}
                </div>
              </div>
            </div>

            <div className="branch-progress-meter">
              <div className="meter-header">
                <span>{lang === 'ta' ? 'நிலை 1 அடிப்படை' : 'Level 1 Base'}</span>
                <span>{Math.min(5, userDownline)} / 5</span>
              </div>
              <div className="meter-track">
                <div
                  className="meter-fill"
                  style={{ width: `${Math.min(100, (userDownline / 5) * 100)}%` }}
                />
              </div>
              <p className="meter-footnote">
                {lang === 'ta'
                  ? '5 நேரடி உறுப்பினர்கள் சேர்ந்தவுடன் நிலை 1 போனஸ் (+100 தானியங்கள்) வழங்கப்படும்.'
                  : 'Complete 5 direct referrals to unlock the Level 1 milestone bonus (+100 Grains).'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
