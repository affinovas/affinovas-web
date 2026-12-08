import React, { useState, useEffect, useCallback, useRef } from 'react'
import { apiService } from '../services/apiService'
import { getAdminConfigText } from '../i18n/adminConfigTranslations'
import PromptModal from './PromptModal'
import { toast } from './Toast'
import './AdminDashboard.css'

const DEFAULT_SETTINGS = {
  entryFeeGrains: 123,
  directBonusGrains: 20,
  levelExpansionMultiplier: 5,
  maxLevelsPerBranch: 10,
  grainToInrRatio: 1.0,
  cashbackToGrainMultiplier: 1.5,
  minimumWithdrawalInr: 50,
  registrationsOpen: true,
  requireReferralCode: false
}

function toDraftFromSettings(s) {
  const src = s || DEFAULT_SETTINGS
  return {
    minimumWithdrawalInr: String(src.minimumWithdrawalInr ?? 50),
    directBonusGrains: String(src.directBonusGrains ?? 20),
    cashbackToGrainMultiplier: String(src.cashbackToGrainMultiplier ?? 1.5),
    registrationsOpen: src.registrationsOpen !== false,
    requireReferralCode: Boolean(src.requireReferralCode)
  }
}

function hasMaxTwoDecimals(numStr) {
  const trimmed = String(numStr).trim()
  if (!trimmed.includes('.')) return true
  const [, dec] = trimmed.split('.')
  return (dec || '').length <= 2
}

function formatRequestAge(dateStr) {
  if (!dateStr) return 'Unknown'
  const ts = new Date(dateStr).getTime()
  if (Number.isNaN(ts)) return 'Unknown'
  const diffMs = Math.max(0, Date.now() - ts)
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ${mins % 60}m ago`
  const days = Math.floor(hours / 24)
  return `${days}d ${hours % 24}h ago`
}

function getStatusBadgeInfo(status) {
  switch (status) {
    case 'Pending':
      return { cls: 'payout-badge-pending', label: 'Pending' }
    case 'Approved':
      return { cls: 'payout-badge-approved-awaiting', label: 'Approved (Awaiting Transfer)' }
    case 'Paid':
      return { cls: 'payout-badge-paid', label: 'Paid' }
    case 'Rejected':
      return { cls: 'payout-badge-rejected', label: 'Rejected' }
    default:
      return { cls: 'payout-badge-pending', label: status || 'Pending' }
  }
}

export default function AdminDashboard({
  currentUser,
  lang = 'en',
  onSettingsUpdated,
  onMerchantsUpdated
}) {
  const cfgTxt = getAdminConfigText(lang)
  const [activeTab, setActiveTab] = useState('withdrawals')
  const [statusFilter, setStatusFilter] = useState('Pending')
  const [overview, setOverview] = useState(null)
  const [members, setMembers] = useState([])
  const [withdrawals, setWithdrawals] = useState([])
  const [merchants, setMerchants] = useState([])
  const [savedSettings, setSavedSettings] = useState(DEFAULT_SETTINGS)
  const [draftConfig, setDraftConfig] = useState(() => toDraftFromSettings(DEFAULT_SETTINGS))
  const [configLoading, setConfigLoading] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [savedBanner, setSavedBanner] = useState('')
  const [searchMember, setSearchMember] = useState('')
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [promptConfig, setPromptConfig] = useState(null)
  const [selectedWithdrawal, setSelectedWithdrawal] = useState(null)
  const [editingMerchant, setEditingMerchant] = useState(null)

  const currentUserType = Number(
    currentUser?.userType ??
    (currentUser?.role === 'superadmin' ? 0 : currentUser?.role === 'admin' ? 1 : currentUser?.role === 'manager' ? 2 : 3)
  )
  const isSuperAdmin = currentUserType === 0
  const isAdminOrSuper = currentUserType === 0 || currentUserType === 1

  const onSettingsUpdatedRef = useRef(onSettingsUpdated)
  const onMerchantsUpdatedRef = useRef(onMerchantsUpdated)
  useEffect(() => {
    onSettingsUpdatedRef.current = onSettingsUpdated
    onMerchantsUpdatedRef.current = onMerchantsUpdated
  }, [onSettingsUpdated, onMerchantsUpdated])

  const loadAllData = useCallback(async (showConfigSpinner = false) => {
    setLoading(true)
    if (isAdminOrSuper && showConfigSpinner) setConfigLoading(true)
    setLoadError('')
    try {
      const [ov, mems, wdrs, merch, setRes] = await Promise.all([
        apiService.getAdminOverview(),
        apiService.getAdminMembers(),
        apiService.getAdminWithdrawals(),
        isAdminOrSuper ? apiService.getAdminMerchants() : apiService.getMerchants(),
        isAdminOrSuper ? apiService.getColonySettings() : Promise.resolve(null)
      ])
      if (ov) setOverview(ov)
      if (Array.isArray(mems)) setMembers(mems)
      if (Array.isArray(wdrs)) {
        setWithdrawals(wdrs)
        setSelectedWithdrawal((prev) => (prev ? wdrs.find((x) => x.id === prev.id) || null : null))
      }
      if (Array.isArray(merch)) {
        setMerchants(merch)
        onMerchantsUpdatedRef.current?.(merch.filter((m) => m.isActive))
      }
      if (setRes) {
        const merged = { ...DEFAULT_SETTINGS, ...setRes }
        setSavedSettings(merged)
        setDraftConfig(toDraftFromSettings(merged))
        onSettingsUpdatedRef.current?.(merged)
      }
    } catch (err) {
      setLoadError(err.message || 'Failed to load admin console data.')
    } finally {
      setLoading(false)
      setConfigLoading(false)
    }
  }, [isAdminOrSuper, setSelectedWithdrawal])

  useEffect(() => {
    let active = true
      ; (async () => {
        if (!active) return
        await loadAllData(true)
      })()
    return () => { active = false }
  }, [loadAllData])

  const smsGatewayConfigured = Boolean(
    savedSettings?.capabilities?.smsDeliveryConfigured ?? overview?.capabilities?.smsDeliveryConfigured
  )
  const missingSmsConfig = savedSettings?.capabilities?.missingSmsConfig || overview?.capabilities?.missingSmsConfig || [
    'SmsGateway:Provider',
    'SmsGateway:ApiKey',
    'SmsGateway:SenderId'
  ]
  const payoutGatewayConfigured = Boolean(
    savedSettings?.capabilities?.payoutConfirmationConfigured ?? overview?.capabilities?.payoutConfirmationConfigured
  )
  const missingPayoutConfig = savedSettings?.capabilities?.missingPayoutConfig || overview?.capabilities?.missingPayoutConfig || [
    'PayoutGateway:Provider',
    'PayoutGateway:ApiKey',
    'PayoutGateway:ApiSecret',
    'PayoutGateway:SourceAccount',
    'PayoutGateway:WebhookSecret'
  ]

  const pendingCount = withdrawals.filter((w) => w.status === 'Pending').length
  const approvedCount = withdrawals.filter((w) => w.status === 'Approved').length
  const paidCount = withdrawals.filter((w) => w.status === 'Paid').length
  const rejectedCount = withdrawals.filter((w) => w.status === 'Rejected').length

  const filteredWithdrawals = withdrawals.filter((w) =>
    statusFilter === 'All' ? true : w.status === statusFilter
  )

  const handleApproveForTransfer = (w) => {
    setPromptConfig({
      title: 'Approve Withdrawal Request',
      subtitle: `${w.referenceCode} • ${w.userName}`,
      icon: '✓',
      type: 'default',
      detailLabel: 'Amount & Destination UPI:',
      detailValue: `₹${Number(w.amount).toFixed(2)} → ${w.upiId}`,
      inputLabel: 'Approval Note (transfer confirmation requires PayoutGateway)',
      initialValue: 'Approved for manual UPI transfer; awaiting confirmation',
      placeholder: 'Enter approval note...',
      submitText: 'Approve Request',
      onSubmit: async (note) => {
        setPromptConfig(null)
        try {
          await apiService.processWithdrawal(w.id, true, null, note, false)
          toast.success(`${w.referenceCode} marked Approved (Awaiting Transfer).`, 'Approved')
          loadAllData()
        } catch (e) {
          toast.error(e.message, 'Approval Failed')
        }
      }
    })
  }

  const handleRejectAndRefund = (w) => {
    setPromptConfig({
      title: 'Reject & Refund Withdrawal',
      subtitle: `₹${Number(w.amount).toFixed(2)} will be atomically refunded to ${w.userName}`,
      icon: '✕',
      type: 'danger',
      detailLabel: 'Reference & Member:',
      detailValue: `${w.referenceCode} • ${w.upiId}`,
      inputLabel: 'Reason for Rejection',
      initialValue: 'Invalid UPI ID or verification issue',
      placeholder: 'Enter rejection reason...',
      submitText: 'Reject & Refund Balance',
      onSubmit: async (reason) => {
        setPromptConfig(null)
        try {
          await apiService.processWithdrawal(w.id, false, null, reason, false)
          toast.warning(`${w.referenceCode} rejected and balance refunded.`, 'Rejected & Refunded')
          loadAllData()
        } catch (e) {
          toast.error(e.message, 'Rejection Failed')
        }
      }
    })
  }

  const handleConfirmPaid = (w) => {
    if (!payoutGatewayConfigured) {
      toast.warning(
        `Live transfer confirmation ('Paid') is disabled until PayoutGateway configuration is set (${missingPayoutConfig.join(', ')}).`,
        'Payout Gateway Not Configured'
      )
      return
    }

    setPromptConfig({
      title: 'Confirm Transfer Paid',
      subtitle: `${w.referenceCode} • ${w.userName}`,
      icon: '✓',
      type: 'default',
      detailLabel: 'Amount & UPI ID:',
      detailValue: `₹${Number(w.amount).toFixed(2)} → ${w.upiId}`,
      inputLabel: 'Confirmed Bank / Gateway Payout Reference',
      initialValue: '',
      placeholder: 'Enter verified bank UTR / payout reference',
      submitText: 'Confirm Paid',
      onSubmit: async (utr) => {
        if (!utr?.trim()) return
        setPromptConfig(null)
        try {
          await apiService.processWithdrawal(w.id, true, utr.trim(), 'Transfer confirmed via payout gateway', true)
          toast.success(`${w.referenceCode} confirmed as Paid (${utr.trim()}).`, 'Paid')
          loadAllData()
        } catch (e) {
          toast.error(e.message, 'Confirmation Failed')
        }
      }
    })
  }

  const handleToggleMember = async (userId, currentName) => {
    try {
      const res = await apiService.toggleMemberStatus(userId)
      toast.info(`${currentName} is now ${res.isActive ? 'Active' : 'Suspended'}.`, 'Member Updated')
      loadAllData()
    } catch (e) {
      toast.error(e.message, 'Action Failed')
    }
  }

  const handleSaveMerchant = async (e) => {
    e.preventDefault()
    if (!editingMerchant) return
    try {
      await apiService.updateMerchantRate(
        editingMerchant.id,
        Number(editingMerchant.cashbackRate),
        Boolean(editingMerchant.isActive),
        editingMerchant.trackingTimeline ?? '',
        editingMerchant.exclusions ?? ''
      )
      toast.success(`Updated ${editingMerchant.name}.`, 'Merchant Saved')
      setEditingMerchant(null)
      loadAllData()
    } catch (err) {
      toast.error(err.message, 'Save Failed')
    }
  }

  const isConfigDirty =
    Number(draftConfig.minimumWithdrawalInr) !== Number(savedSettings.minimumWithdrawalInr ?? 50) ||
    Number(draftConfig.directBonusGrains) !== Number(savedSettings.directBonusGrains ?? 20) ||
    Number(draftConfig.cashbackToGrainMultiplier) !== Number(savedSettings.cashbackToGrainMultiplier ?? 1.5) ||
    Boolean(draftConfig.registrationsOpen) !== Boolean(savedSettings.registrationsOpen !== false) ||
    Boolean(draftConfig.requireReferralCode) !== Boolean(savedSettings.requireReferralCode) ||
    draftConfig.minimumWithdrawalInr.trim() === '' ||
    draftConfig.directBonusGrains.trim() === '' ||
    draftConfig.cashbackToGrainMultiplier.trim() === ''

  const handleDraftChange = (field, value) => {
    setDraftConfig((prev) => ({ ...prev, [field]: value }))
    setSavedBanner('')
    setSaveError('')
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const handleDiscardSettings = () => {
    setDraftConfig(toDraftFromSettings(savedSettings))
    setFieldErrors({})
    setSaveError('')
    setSavedBanner('')
  }

  const handleSaveSettings = async (e) => {
    e.preventDefault()
    if (savingSettings) return

    setSaveError('')
    setSavedBanner('')
    const nextFieldErrors = {}

    const minRaw = draftConfig.minimumWithdrawalInr.trim()
    const minNum = Number(minRaw)
    if (!minRaw || Number.isNaN(minNum) || minNum < 1 || minNum > 100000) {
      nextFieldErrors.minimumWithdrawalInr = cfgTxt.errMinWithdrawalRange
    } else if (!hasMaxTwoDecimals(minRaw)) {
      nextFieldErrors.minimumWithdrawalInr = cfgTxt.errMinWithdrawalPrecision
    }

    const bonusRaw = draftConfig.directBonusGrains.trim()
    const bonusNum = Number(bonusRaw)
    if (!bonusRaw || Number.isNaN(bonusNum) || !Number.isInteger(bonusNum)) {
      nextFieldErrors.directBonusGrains = cfgTxt.errDirectBonusWhole
    } else if (bonusNum < 0 || bonusNum > 10000) {
      nextFieldErrors.directBonusGrains = cfgTxt.errDirectBonusRange
    }

    const multRaw = draftConfig.cashbackToGrainMultiplier.trim()
    const multNum = Number(multRaw)
    if (!multRaw || Number.isNaN(multNum) || multNum < 0.1 || multNum > 10) {
      nextFieldErrors.cashbackToGrainMultiplier = cfgTxt.errMultiplierRange
    } else if (!hasMaxTwoDecimals(multRaw)) {
      nextFieldErrors.cashbackToGrainMultiplier = cfgTxt.errMultiplierPrecision
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors)
      setSaveError(cfgTxt.errFixValidation)
      return
    }

    setFieldErrors({})
    setSavingSettings(true)
    try {
      const payload = {
        minimumWithdrawalInr: minNum,
        directBonusGrains: bonusNum,
        cashbackToGrainMultiplier: multNum,
        registrationsOpen: Boolean(draftConfig.registrationsOpen),
        requireReferralCode: Boolean(draftConfig.requireReferralCode)
      }
      const res = await apiService.updateColonySettings(payload)
      const persisted = { ...savedSettings, ...(res?.settings || payload) }
      setSavedSettings(persisted)
      setDraftConfig(toDraftFromSettings(persisted))
      onSettingsUpdated?.(persisted)

      const summary = cfgTxt.savedValuesSummary
        .replace('{min}', String(persisted.minimumWithdrawalInr))
        .replace('{bonus}', String(persisted.directBonusGrains))
        .replace('{mult}', String(persisted.cashbackToGrainMultiplier))
        .replace('{reg}', persisted.registrationsOpen ? cfgTxt.regOpenBtn : cfgTxt.regClosedBtn)
        .replace('{ref}', persisted.requireReferralCode ? cfgTxt.refReqBtn : cfgTxt.refOptBtn)
      setSavedBanner(summary)
      toast.success(summary, cfgTxt.stateSavedTitle)
    } catch (err) {
      // Preserve unsaved draftConfig input when save fails
      setSaveError(err.message || 'Unable to save configuration.')
      toast.error(err.message || 'Save failed', 'Error')
    } finally {
      setSavingSettings(false)
    }
  }

  const filteredMembers = members.filter(
    (m) =>
      !searchMember.trim() ||
      m.name?.toLowerCase().includes(searchMember.toLowerCase()) ||
      m.email?.toLowerCase().includes(searchMember.toLowerCase()) ||
      m.phoneNumber?.includes(searchMember) ||
      m.referralCode?.toLowerCase().includes(searchMember.toLowerCase())
  )

  return (
    <section className="admin-desk-container">
      <div className="admin-desk-header">
        <div className="admin-badge-strip">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
              <h2 className="admin-title">Operator Payout & Config Desk</h2>
              <span className="admin-mode-pill">
                {isSuperAdmin ? 'Master Admin' : currentUserType === 1 ? 'Admin' : 'Manager'}
              </span>
            </div>
            <p className="admin-sub">
              Review pending withdrawals, audit transfer history, manage members, and configure rules.
            </p>
          </div>
        </div>
        <button type="button" className="admin-btn admin-btn-toggle" onClick={loadAllData} disabled={loading}>
          {loading ? 'Refreshing...' : 'Refresh Queue'}
        </button>
      </div>

      {loadError && (
        <div className="admin-error-card" role="alert">
          <div>
            <strong>Unable to load admin data</strong>
            <p>{loadError}</p>
          </div>
          <button type="button" className="admin-btn admin-btn-approve" onClick={loadAllData}>
            Retry
          </button>
        </div>
      )}

      {/* Quick KPIs with clickable Pending Queue shortcut */}
      <div className="admin-kpis-grid">
        <button
          type="button"
          className={`admin-kpi-card kpi-clickable ${pendingCount > 0 ? 'alert' : ''}`}
          onClick={() => {
            setActiveTab('withdrawals')
            setStatusFilter('Pending')
          }}
        >
          <div className="admin-kpi-label">Pending Withdrawals</div>
          <div className="admin-kpi-val">{pendingCount}</div>
          <div className="admin-kpi-sub">
            ₹{withdrawals.filter((w) => w.status === 'Pending').reduce((s, w) => s + Number(w.amount || 0), 0).toFixed(2)} awaiting review • Click to open
          </div>
        </button>

        <div className="admin-kpi-card">
          <div className="admin-kpi-label">Approved (Awaiting Transfer)</div>
          <div className="admin-kpi-val" style={{ color: '#0369a1' }}>{approvedCount}</div>
          <div className="admin-kpi-sub">
            ₹{withdrawals.filter((w) => w.status === 'Approved').reduce((s, w) => s + Number(w.amount || 0), 0).toFixed(2)} approved, not yet paid
          </div>
        </div>

        <div className="admin-kpi-card highlight">
          <div className="admin-kpi-label">Confirmed Paid</div>
          <div className="admin-kpi-val">
            ₹{withdrawals.filter((w) => w.status === 'Paid').reduce((s, w) => s + Number(w.amount || 0), 0).toFixed(2)}
          </div>
          <div className="admin-kpi-sub" style={{ color: '#a7f3d0' }}>
            {paidCount} confirmed transfers
          </div>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-label">Members</div>
          <div className="admin-kpi-val">{members.length.toLocaleString()}</div>
          <div className="admin-kpi-sub">
            {(members.reduce((acc, m) => acc + (Number(m.grainsBalance) || 0), 0)).toLocaleString()} Grains in accounts
          </div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="admin-tabs-bar" role="tablist">
        <button
          id="admin-tab-withdrawals"
          type="button"
          className={`admin-tab-btn ${activeTab === 'withdrawals' ? 'active' : ''}`}
          onClick={() => setActiveTab('withdrawals')}
        >
          {cfgTxt.tabWithdrawals} {pendingCount > 0 && <span className="queue-count-badge">{pendingCount}</span>}
        </button>
        <button
          id="admin-tab-members"
          type="button"
          className={`admin-tab-btn ${activeTab === 'members' ? 'active' : ''}`}
          onClick={() => setActiveTab('members')}
        >
          {cfgTxt.tabMembers} ({members.length})
        </button>
        {isAdminOrSuper && (
          <button
            id="admin-tab-merchants"
            type="button"
            className={`admin-tab-btn ${activeTab === 'merchants' ? 'active' : ''}`}
            onClick={() => setActiveTab('merchants')}
          >
            {cfgTxt.tabMerchants} ({merchants.length})
          </button>
        )}
        {isAdminOrSuper && (
          <button
            id="admin-tab-economics"
            type="button"
            className={`admin-tab-btn ${activeTab === 'economics' ? 'active' : ''}`}
            onClick={() => setActiveTab('economics')}
          >
            {cfgTxt.tabConfig}
          </button>
        )}
      </div>

      {/* ======================================================== */}
      {/* SUB-TAB 1: WITHDRAWAL & PAYOUT QUEUE                     */}
      {/* ======================================================== */}
      {activeTab === 'withdrawals' && (
        <div>
          {!payoutGatewayConfigured && (
            <div className="gateway-disabled-banner">
              <strong>Live payout transfer confirmation ("Paid") is disabled</strong>
              <p>
                No payout gateway is configured on the server, so requests cannot be marked <strong>Paid</strong> and bank payout references are never fabricated. Operators can still <strong>Approve (Awaiting Transfer)</strong> or <strong>Reject &amp; Refund</strong> pending requests.
              </p>
              <code>Required config: {missingPayoutConfig.join(', ')}</code>
            </div>
          )}

          {/* Status Filter Strip */}
          <div className="queue-filter-bar">
            {[
              { key: 'Pending', label: `Pending (${pendingCount})` },
              { key: 'Approved', label: `Approved (${approvedCount})` },
              { key: 'Paid', label: `Paid (${paidCount})` },
              { key: 'Rejected', label: `Rejected (${rejectedCount})` },
              { key: 'All', label: `All (${withdrawals.length})` }
            ].map((f) => (
              <button
                key={f.key}
                type="button"
                className={`queue-filter-pill ${statusFilter === f.key ? 'active' : ''}`}
                onClick={() => setStatusFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="table-card admin-desktop-table">
            <table className="styled-table">
              <thead>
                <tr>
                  <th>Reference / Age</th>
                  <th>Member / UPI</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Payout Ref</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredWithdrawals.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                      No {statusFilter === 'All' ? '' : statusFilter.toLowerCase()} withdrawal requests found.
                    </td>
                  </tr>
                ) : (
                  filteredWithdrawals.map((w) => {
                    const badge = getStatusBadgeInfo(w.status)
                    const age = formatRequestAge(w.createdAtUtc || w.createdAt)
                    return (
                      <tr key={w.id}>
                        <td>
                          <button
                            type="button"
                            className="ref-detail-trigger"
                            onClick={() => setSelectedWithdrawal(w)}
                          >
                            {w.referenceCode || w.id.slice(0, 8)}
                          </button>
                          <strong style={{ display: 'block', color: 'var(--text-dark)', fontSize: '0.82rem', marginTop: '0.3rem' }}>{age}</strong>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {new Date(w.createdAtUtc || w.createdAt).toLocaleString()}
                          </span>
                        </td>
                        <td>
                          <strong style={{ color: 'var(--text-dark)', display: 'block' }}>{w.userName}</strong>
                          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'block', overflowWrap: 'anywhere', marginBottom: '0.25rem' }}>{w.userEmail}</span>
                          <code className="upi-code-chip">{w.upiId}</code>
                        </td>
                        <td style={{ fontWeight: 900, color: 'var(--emerald-deep)', fontSize: '1.05rem', whiteSpace: 'nowrap' }}>
                          ₹{Number(w.amount).toFixed(2)}
                        </td>
                        <td>
                          <span className={badge.cls}>{badge.label}</span>
                        </td>
                        <td style={{ fontSize: '0.84rem' }}>
                          {w.utrNumber ? (
                            <span style={{ fontWeight: 700, color: 'var(--emerald-primary)' }}>{w.utrNumber}</span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>Unconfirmed</span>
                          )}
                        </td>
                        <td>
                          <div className="queue-actions-cell">
                            <button
                              type="button"
                              className="admin-btn admin-btn-toggle"
                              onClick={() => setSelectedWithdrawal(w)}
                            >
                              Details
                            </button>
                            {w.status === 'Pending' && (
                              <>
                                <button
                                  type="button"
                                  className="admin-btn admin-btn-approve"
                                  onClick={() => handleApproveForTransfer(w)}
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  className="admin-btn admin-btn-reject"
                                  onClick={() => handleRejectAndRefund(w)}
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            {w.status === 'Approved' && (
                              <button
                                type="button"
                                className="admin-btn admin-btn-toggle"
                                disabled={!payoutGatewayConfigured}
                                title={payoutGatewayConfigured ? 'Confirm transfer paid' : 'Disabled: PayoutGateway not configured'}
                                onClick={() => handleConfirmPaid(w)}
                              >
                                Mark Paid
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Responsive Card Queue */}
          <div className="admin-mobile-queue-list">
            {filteredWithdrawals.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)', background: '#f8fafc', borderRadius: '12px' }}>
                No {statusFilter === 'All' ? '' : statusFilter.toLowerCase()} withdrawal requests found.
              </div>
            ) : (
              filteredWithdrawals.map((w) => {
                const badge = getStatusBadgeInfo(w.status)
                const age = formatRequestAge(w.createdAtUtc || w.createdAt)
                return (
                  <div key={w.id} className="admin-mobile-queue-card">
                    <div className="admin-mq-top">
                      <button
                        type="button"
                        className="ref-detail-trigger"
                        onClick={() => setSelectedWithdrawal(w)}
                      >
                        {w.referenceCode || w.id.slice(0, 8)}
                      </button>
                      <strong style={{ color: 'var(--emerald-deep)', fontSize: '1.1rem' }}>₹{Number(w.amount).toFixed(2)}</strong>
                    </div>
                    <div className="admin-mq-meta">
                      <div>
                        <strong style={{ display: 'block', fontSize: '0.9rem' }}>{w.userName}</strong>
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{w.upiId} • {age}</span>
                      </div>
                      <span className={badge.cls}>{badge.label}</span>
                    </div>
                    <div className="admin-mq-ref">
                      <span>Payout Ref: <strong>{w.utrNumber || 'Unconfirmed'}</strong></span>
                    </div>
                    <div className="queue-actions-cell">
                      <button
                        type="button"
                        className="admin-btn admin-btn-toggle"
                        onClick={() => setSelectedWithdrawal(w)}
                      >
                        Details
                      </button>
                      {w.status === 'Pending' && (
                        <>
                          <button
                            type="button"
                            className="admin-btn admin-btn-approve"
                            onClick={() => handleApproveForTransfer(w)}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn-reject"
                            onClick={() => handleRejectAndRefund(w)}
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {w.status === 'Approved' && (
                        <button
                          type="button"
                          className="admin-btn admin-btn-toggle"
                          disabled={!payoutGatewayConfigured}
                          onClick={() => handleConfirmPaid(w)}
                        >
                          Mark Paid
                        </button>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* SUB-TAB 2: MEMBERS ROSTER                                */}
      {/* ======================================================== */}
      {activeTab === 'members' && (
        <div>
          <div className="admin-search-bar" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800 }}>Registered Members</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                Inspect referral codes, balances, and account status.
              </p>
            </div>
            <input
              type="text"
              placeholder="Search by name, phone, email, or code..."
              className="admin-search-input"
              style={{ maxWidth: '340px' }}
              value={searchMember}
              onChange={(e) => setSearchMember(e.target.value)}
            />
          </div>

          <div className="table-card">
            <table className="styled-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Referral Code</th>
                  <th>Sponsor</th>
                  <th>Grains</th>
                  <th>Cashback</th>
                  <th>Directs</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredMembers.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <strong style={{ color: 'var(--text-dark)', display: 'block' }}>{m.name}</strong>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{m.phoneNumber || m.email}</span>
                    </td>
                    <td>
                      <code className="upi-code-chip">{m.referralCode}</code>
                    </td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{m.referredBy || '—'}</td>
                    <td style={{ fontWeight: 800, color: '#b45309' }}>{Number(m.grainsBalance || 0).toLocaleString()}</td>
                    <td style={{ fontWeight: 800, color: 'var(--emerald-deep)' }}>₹{Number(m.cashbackBalance || 0).toFixed(2)}</td>
                    <td>{m.directAntsCount || 0}</td>
                    <td>
                      <span style={{ color: m.isActive ? '#047857' : '#dc2626', fontWeight: 800, fontSize: '0.82rem' }}>
                        {m.isActive ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td>
                      {Number(m.userType) !== 0 && (
                        <button
                          type="button"
                          className={`admin-btn ${m.isActive ? 'admin-btn-reject' : 'admin-btn-approve'}`}
                          onClick={() => handleToggleMember(m.id, m.name)}
                        >
                          {m.isActive ? 'Suspend' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* SUB-TAB 3: PARTNER MERCHANTS                             */}
      {/* ======================================================== */}
      {activeTab === 'merchants' && isAdminOrSuper && (
        <div>
          <div style={{ marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800 }}>Partner Merchants & Terms</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              Configure cashback rates, tracking timelines, and exclusions shown to shoppers.
            </p>
          </div>

          <div className="table-card">
            <table className="styled-table">
              <thead>
                <tr>
                  <th>Merchant</th>
                  <th>Rate</th>
                  <th>Tracking Timeline</th>
                  <th>Exclusions</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {merchants.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <strong style={{ display: 'block', color: 'var(--text-dark)' }}>{m.logo} {m.name}</strong>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{m.category}</span>
                    </td>
                    <td>
                      <span className="payout-badge-paid">{m.cashbackRate}%</span>
                    </td>
                    <td style={{ fontSize: '0.84rem', color: m.trackingTimeline ? 'var(--text-dark)' : 'var(--text-muted)' }}>
                      {m.trackingTimeline || 'Not specified'}
                    </td>
                    <td style={{ fontSize: '0.84rem', color: m.exclusions ? 'var(--text-dark)' : 'var(--text-muted)' }}>
                      {m.exclusions || 'None listed'}
                    </td>
                    <td>
                      <span style={{ color: m.isActive ? '#047857' : '#94a3b8', fontWeight: 800 }}>
                        {m.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="admin-btn admin-btn-toggle"
                        onClick={() => setEditingMerchant({ ...m })}
                      >
                        Edit Offer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* SUB-TAB 4: SYSTEM CONFIGURATION                          */}
      {/* ======================================================== */}
      {activeTab === 'economics' && isAdminOrSuper && (
        <div className="config-page-wrap">
          <div className="config-page-header">
            <div>
              <h3>{cfgTxt.pageTitle}</h3>
              <p>{cfgTxt.pageSubtitle}</p>
            </div>
            <div className="config-sync-pill-wrap">
              {savingSettings ? (
                <span className="config-state-pill saving">{cfgTxt.stateSaving}</span>
              ) : isConfigDirty ? (
                <span className="config-state-pill unsaved">{cfgTxt.stateUnsaved}</span>
              ) : (
                <span className="config-state-pill synced">{cfgTxt.stateSynced}</span>
              )}
            </div>
          </div>

          {configLoading ? (
            <div className="config-loading-card" role="status">
              {cfgTxt.loadingTitle}
            </div>
          ) : (
            <form onSubmit={handleSaveSettings} noValidate>
              {saveError && (
                <div className="config-feedback-banner error" role="alert">
                  <strong>{cfgTxt.stateSaveFailedTitle}</strong>
                  <span>{saveError}</span>
                </div>
              )}

              {savedBanner && (
                <div className="config-feedback-banner success" role="status">
                  <strong>{cfgTxt.stateSavedTitle}</strong>
                  <span>{savedBanner}</span>
                </div>
              )}

              <div className="config-groups-grid">
                {/* 1. Registration */}
                <section className="config-group-card">
                  <div className="config-group-head">
                    <h4>{cfgTxt.groupRegistration}</h4>
                    <p>{cfgTxt.groupRegistrationSub}</p>
                  </div>

                  <div className="config-field-block">
                    <div className="config-label-row">
                      <label>{cfgTxt.regOpenLabel}</label>
                      <span className="config-unit-chip">{cfgTxt.regOpenUnit}</span>
                    </div>
                    <div className="config-toggle-row">
                      <button
                        type="button"
                        disabled={savingSettings}
                        className={`admin-btn ${draftConfig.registrationsOpen ? 'admin-btn-approve' : 'admin-btn-toggle'}`}
                        onClick={() => handleDraftChange('registrationsOpen', true)}
                      >
                        {cfgTxt.regOpenBtn}
                      </button>
                      <button
                        type="button"
                        disabled={savingSettings}
                        className={`admin-btn ${!draftConfig.registrationsOpen ? 'admin-btn-reject' : 'admin-btn-toggle'}`}
                        onClick={() => handleDraftChange('registrationsOpen', false)}
                      >
                        {cfgTxt.regClosedBtn}
                      </button>
                    </div>
                    <p className="config-field-help">{cfgTxt.regOpenDesc}</p>
                  </div>

                  <div className="config-field-block">
                    <div className="config-label-row">
                      <label>{cfgTxt.refReqLabel}</label>
                      <span className="config-unit-chip">{cfgTxt.refReqUnit}</span>
                    </div>
                    <div className="config-toggle-row">
                      <button
                        type="button"
                        disabled={savingSettings}
                        className={`admin-btn ${!draftConfig.requireReferralCode ? 'admin-btn-approve' : 'admin-btn-toggle'}`}
                        onClick={() => handleDraftChange('requireReferralCode', false)}
                      >
                        {cfgTxt.refOptBtn}
                      </button>
                      <button
                        type="button"
                        disabled={savingSettings}
                        className={`admin-btn ${draftConfig.requireReferralCode ? 'admin-btn-approve' : 'admin-btn-toggle'}`}
                        onClick={() => handleDraftChange('requireReferralCode', true)}
                      >
                        {cfgTxt.refReqBtn}
                      </button>
                    </div>
                    <p className="config-field-help">{cfgTxt.refReqDesc}</p>
                  </div>
                </section>

                {/* 2. Referral Rewards */}
                <section className="config-group-card">
                  <div className="config-group-head">
                    <h4>{cfgTxt.groupReferrals}</h4>
                    <p>{cfgTxt.groupReferralsSub}</p>
                  </div>

                  <div className="config-field-block">
                    <div className="config-label-row">
                      <label htmlFor="cfg-direct-bonus">{cfgTxt.directBonusLabel}</label>
                      <span className="config-unit-chip">{cfgTxt.directBonusUnit}</span>
                    </div>
                    <input
                      id="cfg-direct-bonus"
                      type="number"
                      step="1"
                      min="0"
                      max="10000"
                      disabled={savingSettings}
                      className={`config-num-input ${fieldErrors.directBonusGrains ? 'invalid' : ''}`}
                      value={draftConfig.directBonusGrains}
                      onChange={(e) => handleDraftChange('directBonusGrains', e.target.value)}
                    />
                    {fieldErrors.directBonusGrains && (
                      <span className="config-field-err" role="alert">{fieldErrors.directBonusGrains}</span>
                    )}
                    <p className="config-field-help">{cfgTxt.directBonusDesc}</p>
                  </div>
                </section>

                {/* 3. Wallet & Withdrawals */}
                <section className="config-group-card">
                  <div className="config-group-head">
                    <h4>{cfgTxt.groupWallet}</h4>
                    <p>{cfgTxt.groupWalletSub}</p>
                  </div>

                  <div className="config-field-block">
                    <div className="config-label-row">
                      <label htmlFor="cfg-min-withdraw">{cfgTxt.minWithdrawLabel}</label>
                      <span className="config-unit-chip">{cfgTxt.minWithdrawUnit}</span>
                    </div>
                    <input
                      id="cfg-min-withdraw"
                      type="number"
                      step="0.01"
                      min="1"
                      max="100000"
                      disabled={savingSettings}
                      className={`config-num-input ${fieldErrors.minimumWithdrawalInr ? 'invalid' : ''}`}
                      value={draftConfig.minimumWithdrawalInr}
                      onChange={(e) => handleDraftChange('minimumWithdrawalInr', e.target.value)}
                    />
                    {fieldErrors.minimumWithdrawalInr && (
                      <span className="config-field-err" role="alert">{fieldErrors.minimumWithdrawalInr}</span>
                    )}
                    <p className="config-field-help">{cfgTxt.minWithdrawDesc}</p>
                  </div>
                </section>

                {/* 4. Conversion */}
                <section className="config-group-card">
                  <div className="config-group-head">
                    <h4>{cfgTxt.groupConversion}</h4>
                    <p>{cfgTxt.groupConversionSub}</p>
                  </div>

                  <div className="config-field-block">
                    <div className="config-label-row">
                      <label htmlFor="cfg-multiplier">{cfgTxt.multiplierLabel}</label>
                      <span className="config-unit-chip">{cfgTxt.multiplierUnit}</span>
                    </div>
                    <input
                      id="cfg-multiplier"
                      type="number"
                      step="0.01"
                      min="0.1"
                      max="10"
                      disabled={savingSettings}
                      className={`config-num-input ${fieldErrors.cashbackToGrainMultiplier ? 'invalid' : ''}`}
                      value={draftConfig.cashbackToGrainMultiplier}
                      onChange={(e) => handleDraftChange('cashbackToGrainMultiplier', e.target.value)}
                    />
                    {fieldErrors.cashbackToGrainMultiplier && (
                      <span className="config-field-err" role="alert">{fieldErrors.cashbackToGrainMultiplier}</span>
                    )}
                    <p className="config-field-help">
                      {cfgTxt.multiplierDesc.replace(
                        '{grains}',
                        String(Math.floor(100 * (Number(draftConfig.cashbackToGrainMultiplier) || 0)))
                      )}
                    </p>
                  </div>
                </section>
              </div>

              {/* Action Bar */}
              <div className="config-save-bar">
                <button
                  type="submit"
                  className="nav-cta config-save-btn"
                  disabled={savingSettings || !isConfigDirty}
                >
                  {savingSettings ? cfgTxt.savingBtn : cfgTxt.saveBtn}
                </button>
                {isConfigDirty && (
                  <button
                    type="button"
                    className="admin-btn admin-btn-toggle"
                    style={{ minHeight: '44px' }}
                    disabled={savingSettings}
                    onClick={handleDiscardSettings}
                  >
                    {cfgTxt.discardBtn}
                  </button>
                )}
              </div>
            </form>
          )}

          {/* Read-Only Gateway & Architecture Cards */}
          <div className="config-readonly-grid">
            <section className="config-readonly-card">
              <h4>{cfgTxt.groupIntegrations}</h4>
              <p className="config-readonly-sub">{cfgTxt.groupIntegrationsSub}</p>

              <div className="readonly-status-row">
                <div>
                  <strong>{cfgTxt.smsStatusLabel}</strong>
                  {!smsGatewayConfigured && (
                    <span className="readonly-keys">{cfgTxt.missingKeysPrefix} {missingSmsConfig.join(', ')}</span>
                  )}
                </div>
                <span className={smsGatewayConfigured ? 'payout-badge-paid' : 'payout-badge-pending'}>
                  {smsGatewayConfigured ? cfgTxt.statusConfigured : cfgTxt.statusDisabled}
                </span>
              </div>

              <div className="readonly-status-row">
                <div>
                  <strong>{cfgTxt.payoutStatusLabel}</strong>
                  {!payoutGatewayConfigured && (
                    <span className="readonly-keys">{cfgTxt.missingKeysPrefix} {missingPayoutConfig.join(', ')}</span>
                  )}
                </div>
                <span className={payoutGatewayConfigured ? 'payout-badge-paid' : 'payout-badge-pending'}>
                  {payoutGatewayConfigured ? cfgTxt.statusConfigured : cfgTxt.statusDisabled}
                </span>
              </div>
            </section>

            <section className="config-readonly-card">
              <h4>{cfgTxt.groupArchitecture}</h4>
              <p className="config-readonly-sub">{cfgTxt.groupArchitectureSub}</p>

              <div className="readonly-status-row">
                <span>{cfgTxt.archEntryFeeLabel}</span>
                <strong>{cfgTxt.archEntryFeeVal.replace('{val}', String(savedSettings.entryFeeGrains ?? 123))}</strong>
              </div>
              <div className="readonly-status-row">
                <span>{cfgTxt.archMatrixLabel}</span>
                <strong>
                  {cfgTxt.archMatrixVal
                    .replace('{mult}', String(savedSettings.levelExpansionMultiplier ?? 5))
                    .replace('{levels}', String(savedSettings.maxLevelsPerBranch ?? 10))}
                </strong>
              </div>
              <div className="readonly-status-row">
                <span>{cfgTxt.archRatioLabel}</span>
                <strong>{cfgTxt.archRatioVal.replace('{ratio}', String(savedSettings.grainToInrRatio ?? 1))}</strong>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* WITHDRAWAL DETAIL MODAL (Payout ref + Actor Action History) */}
      {/* ======================================================== */}
      {selectedWithdrawal && (
        <div className="admin-modal-overlay" onClick={() => setSelectedWithdrawal(null)}>
          <div className="admin-detail-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-detail-header">
              <div>
                <span className="admin-detail-tag">{selectedWithdrawal.referenceCode}</span>
                <h3>Withdrawal Request Detail</h3>
              </div>
              <button
                type="button"
                className="prompt-close-btn"
                onClick={() => setSelectedWithdrawal(null)}
                aria-label="Close detail"
              >
                ✕
              </button>
            </div>

            <div className="admin-detail-grid">
              <div>
                <label>Member</label>
                <strong>{selectedWithdrawal.userName}</strong>
                <span>{selectedWithdrawal.userEmail}</span>
              </div>
              <div>
                <label>Amount</label>
                <strong style={{ color: '#047857', fontSize: '1.25rem' }}>
                  ₹{Number(selectedWithdrawal.amount).toFixed(2)}
                </strong>
                <span>Requested {formatRequestAge(selectedWithdrawal.createdAtUtc || selectedWithdrawal.createdAt)}</span>
              </div>
              <div>
                <label>Destination UPI ID</label>
                <code>{selectedWithdrawal.upiId}</code>
              </div>
              <div>
                <label>Status</label>
                <span className={getStatusBadgeInfo(selectedWithdrawal.status).cls}>
                  {getStatusBadgeInfo(selectedWithdrawal.status).label}
                </span>
              </div>
              <div>
                <label>Payout Reference</label>
                <strong>{selectedWithdrawal.utrNumber || 'Not yet confirmed'}</strong>
              </div>
              <div>
                <label>Last Action By</label>
                <strong>{selectedWithdrawal.reviewedByName || 'Pending review'}</strong>
                {selectedWithdrawal.reviewedByEmail && <span>{selectedWithdrawal.reviewedByEmail}</span>}
              </div>
            </div>

            <div className="admin-audit-section">
              <h4>Action & Status History</h4>
              {Array.isArray(selectedWithdrawal.auditLogs) && selectedWithdrawal.auditLogs.length > 0 ? (
                <div className="admin-audit-list">
                  {selectedWithdrawal.auditLogs.map((log) => (
                    <div key={log.id} className="admin-audit-item">
                      <div className="audit-item-top">
                        <strong>{log.status}</strong>
                        <span>{new Date(log.createdAtUtc).toLocaleString()}</span>
                      </div>
                      <div className="audit-actor-line">
                        Actor: <strong>{log.actorName}</strong> ({log.actorRole})
                      </div>
                      {log.note && <div className="audit-note-line">{log.note}</div>}
                      {log.payoutReference && (
                        <div className="audit-ref-line">Payout Ref: <code>{log.payoutReference}</code></div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No audit entries recorded.</p>
              )}
            </div>

            <div className="admin-detail-actions">
              {selectedWithdrawal.status === 'Pending' && (
                <>
                  <button
                    type="button"
                    className="admin-btn admin-btn-approve"
                    onClick={() => handleApproveForTransfer(selectedWithdrawal)}
                  >
                    Approve (Awaiting Transfer)
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn-reject"
                    onClick={() => handleRejectAndRefund(selectedWithdrawal)}
                  >
                    Reject & Refund
                  </button>
                </>
              )}
              {selectedWithdrawal.status === 'Approved' && (
                <button
                  type="button"
                  className="admin-btn admin-btn-approve"
                  disabled={!payoutGatewayConfigured}
                  onClick={() => handleConfirmPaid(selectedWithdrawal)}
                >
                  Confirm Paid {!payoutGatewayConfigured ? '(Gateway Disabled)' : ''}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Merchant Edit Modal */}
      {editingMerchant && (
        <div className="admin-modal-overlay" onClick={() => setEditingMerchant(null)}>
          <div className="admin-detail-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-detail-header">
              <div>
                <span className="admin-detail-tag">{editingMerchant.name}</span>
                <h3>Edit Merchant Offer</h3>
              </div>
              <button type="button" className="prompt-close-btn" onClick={() => setEditingMerchant(null)}>✕</button>
            </div>

            <form onSubmit={handleSaveMerchant} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="admin-input-card" style={{ padding: '1rem' }}>
                <label>Cashback Rate (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={editingMerchant.cashbackRate}
                  onChange={(e) => setEditingMerchant({ ...editingMerchant, cashbackRate: e.target.value })}
                  required
                />
              </div>

              <div className="admin-input-card" style={{ padding: '1rem' }}>
                <label>Tracking Timeline (optional — leave blank if unknown)</label>
                <input
                  type="text"
                  placeholder="e.g. Tracks within 24–48 hrs"
                  value={editingMerchant.trackingTimeline || ''}
                  onChange={(e) => setEditingMerchant({ ...editingMerchant, trackingTimeline: e.target.value })}
                />
              </div>

              <div className="admin-input-card" style={{ padding: '1rem' }}>
                <label>Exclusions (optional — leave blank if none)</label>
                <input
                  type="text"
                  placeholder="e.g. Excludes gift cards"
                  value={editingMerchant.exclusions || ''}
                  onChange={(e) => setEditingMerchant({ ...editingMerchant, exclusions: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <input
                  id="merch-active"
                  type="checkbox"
                  checked={Boolean(editingMerchant.isActive)}
                  onChange={(e) => setEditingMerchant({ ...editingMerchant, isActive: e.target.checked })}
                />
                <label htmlFor="merch-active" style={{ fontWeight: 700 }}>Active & Visible in Shop</label>
              </div>

              <div className="admin-detail-actions">
                <button type="button" className="admin-btn admin-btn-toggle" onClick={() => setEditingMerchant(null)}>
                  Cancel
                </button>
                <button type="submit" className="admin-btn admin-btn-approve">
                  Save Merchant
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {promptConfig && (
        <PromptModal isOpen={!!promptConfig} onClose={() => setPromptConfig(null)} {...promptConfig} />
      )}
    </section>
  )
}
