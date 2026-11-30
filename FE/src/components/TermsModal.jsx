import React, { useEffect } from 'react'
import './TermsModal.css'

export default function TermsModal({ isOpen, onClose }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!isOpen) return
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div className="terms-modal-overlay" onClick={onClose}>
      <div className="terms-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="terms-modal-header">
          <div className="terms-icon-badge">⚖️</div>
          <div className="terms-header-text">
            <h3 className="terms-title">Terms & Conditions</h3>
            <p className="terms-subtitle">Affinovas Ecosystem Guidelines & Policies</p>
          </div>
          <button className="terms-close-btn" onClick={onClose} aria-label="Close Terms">
            ✕
          </button>
        </div>

        <div className="terms-modal-body">
          <section className="terms-section">
            <h4>1. Acceptance of Terms</h4>
            <p>
              By accessing or creating an account on Affinovas (affinovas.online), you agree to comply with
              all applicable policies, service agreements, and community participation rules.
            </p>
          </section>

          <section className="terms-section">
            <h4>2. Account Authentication & Security</h4>
            <p>
              Access is authenticated through encrypted one-time verification (OTP) or authorized credentials.
              You are responsible for maintaining the confidentiality of your credentials. Affinovas will
              never request your SMS verification codes.
            </p>
          </section>

          <section className="terms-section">
            <h4>3. Multi-Service Ecosystem Participation</h4>
            <p>
              Affinovas is an expanding multi-service platform. Participation in community networks, reward
              structures, digital services, and merchant offers is subject to fair-use policies. Automated abuse,
              sybil activity, or fraudulent registrations will lead to immediate account termination.
            </p>
          </section>

          <section className="terms-section">
            <h4>4. Rewards, Grains & Balances</h4>
            <p>
              Digital grains, cashback allocations, and referral bonuses are internal reward units designed
              for platform engagement. All distributions are governed by system protocols and are subject to
              verification, anti-tamper audits, and merchant settlement cycles.
            </p>
          </section>

          <section className="terms-section">
            <h4>5. Ecosystem Evolution & Updates</h4>
            <p>
              Affinovas continually expands with new features, services, and opportunities. We reserve the
              right to adjust platform mechanics, reward algorithms, and terms of service to safeguard network
              integrity and long-term sustainability.
            </p>
          </section>
        </div>

        <div className="terms-modal-footer">
          <span className="terms-version-note">Last updated: October 2026</span>
          <button type="button" className="terms-confirm-btn" onClick={onClose}>
            I Understand & Agree
          </button>
        </div>
      </div>
    </div>
  )
}
