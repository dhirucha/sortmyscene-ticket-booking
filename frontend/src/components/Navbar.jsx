import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { LogOut, Ticket, Clock, User as UserIcon } from 'lucide-react';

const Navbar = ({ activeReservation, onCancelReservation, onConfirmBooking }) => {
  const { user, logout } = useAuth();
  const [timeLeft, setTimeLeft] = useState(0);

  useEffect(() => {
    if (!activeReservation) {
      setTimeLeft(0);
      return;
    }

    const calculateTimeLeft = () => {
      const difference = new Date(activeReservation.expiresAt) - new Date();
      if (difference <= 0) {
        onCancelReservation(true); // Trigger expiration callback
        return 0;
      }
      return Math.floor(difference / 1000);
    };

    setTimeLeft(calculateTimeLeft());

    const interval = setInterval(() => {
      const remaining = calculateTimeLeft();
      setTimeLeft(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [activeReservation]);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const isUrgent = timeLeft < 60; // Less than 1 minute left

  return (
    <nav className="navbar glass-panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <Ticket size={28} style={{ color: 'var(--primary-light)', filter: 'drop-shadow(0 0 8px var(--primary-glow))' }} />
        <span style={{
          fontFamily: 'var(--font-mono)',
          fontSize: '1.4rem',
          fontWeight: 700,
          letterSpacing: '1px',
          background: 'linear-gradient(135deg, #a78bfa, #06b6d4)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent'
        }}>
          SORTMYSCENE
        </span>
      </div>

      {user && (
        <div className="navbar-actions">
          {activeReservation && timeLeft > 0 && (
            <div className="navbar-reservation-status">
              <div className={`timer-pill ${isUrgent ? 'urgent' : ''}`}>
                <Clock size={16} />
                <span>Expires in {formatTime(timeLeft)}</span>
              </div>
              <button 
                onClick={onConfirmBooking} 
                className="btn-primary" 
                style={{ padding: '8px 16px', fontSize: '0.9rem', background: 'linear-gradient(135deg, #06b6d4, #10b981)', boxShadow: '0 0 10px rgba(6, 182, 212, 0.3)' }}
              >
                Confirm Booking ({activeReservation.seatNumbers.join(', ')})
              </button>
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)' }}>
            <UserIcon size={18} />
            <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{user.username}</span>
          </div>

          <button 
            onClick={logout} 
            className="btn-secondary" 
            style={{ padding: '8px 16px', fontSize: '0.9rem' }}
          >
            <LogOut size={16} /> Logout
          </button>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
