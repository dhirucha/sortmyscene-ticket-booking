import React, { useState, useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import Login from './components/Login';
import Register from './components/Register';
import EventList from './components/EventList';
import SeatGrid from './components/SeatGrid';
import { X, CheckCircle, AlertCircle, Info } from 'lucide-react';

function App() {
  const { user, loading, token } = useAuth();
  const [authMode, setAuthMode] = useState('login');
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [activeReservation, setActiveReservation] = useState(null);
  const [toasts, setToasts] = useState([]);

  // Load active reservation on boot
  useEffect(() => {
    const storedRes = localStorage.getItem('activeReservation');
    if (storedRes) {
      const parsed = JSON.parse(storedRes);
      // Check if already expired
      if (new Date(parsed.expiresAt) > new Date()) {
        setActiveReservation(parsed);
      } else {
        localStorage.removeItem('activeReservation');
      }
    }
  }, []);

  const addToast = (message, type = 'info') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 5000);
  };

  const removeToast = (id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const handleReservationCreated = (reservation) => {
    const resData = {
      reservationId: reservation._id,
      eventId: reservation.eventId,
      seatNumbers: reservation.seatNumbers,
      expiresAt: reservation.expiresAt
    };
    setActiveReservation(resData);
    localStorage.setItem('activeReservation', JSON.stringify(resData));
  };

  const handleCancelReservation = (expired = false) => {
    setActiveReservation(null);
    localStorage.removeItem('activeReservation');
    if (expired) {
      addToast('Your seat reservation has expired. Please select seats again.', 'error');
      // If we are currently viewing the event seat map, we want the grid to reload
      if (selectedEvent) {
        // Trigger state refresh by setting selectedEvent to a new reference or keeping it
        setSelectedEvent({ ...selectedEvent });
      }
    }
  };

  const handleConfirmBooking = async () => {
    if (!activeReservation) return;

    try {
      const response = await fetch('http://localhost:5000/api/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          reservationId: activeReservation.reservationId
        })
      });

      const data = await response.json();

      if (response.ok) {
        addToast('Ticket booked successfully! Have fun at the event!', 'success');
        setActiveReservation(null);
        localStorage.removeItem('activeReservation');
        // Refresh event layout
        if (selectedEvent) {
          setSelectedEvent({ ...selectedEvent });
        }
      } else {
        addToast(data.message || 'Failed to confirm booking', 'error');
        if (data.message && data.message.includes('expired')) {
          handleCancelReservation(true);
        }
      }
    } catch (err) {
      console.error(err);
      addToast('Network error confirming booking', 'error');
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <p style={{ color: 'var(--text-secondary)', fontSize: '1.2rem' }}>Loading Ticket Booking App...</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Navbar 
        activeReservation={activeReservation} 
        onCancelReservation={handleCancelReservation}
        onConfirmBooking={handleConfirmBooking}
      />

      <main style={{ flexGrow: 1, padding: '20px 0' }}>
        {!user ? (
          authMode === 'login' ? (
            <Login onToggleMode={() => setAuthMode('register')} addToast={addToast} />
          ) : (
            <Register onToggleMode={() => setAuthMode('login')} addToast={addToast} />
          )
        ) : selectedEvent ? (
          <SeatGrid 
            event={selectedEvent} 
            onBack={() => setSelectedEvent(null)}
            activeReservation={activeReservation}
            onReservationCreated={handleReservationCreated}
            addToast={addToast}
          />
        ) : (
          <EventList onSelectEvent={(event) => setSelectedEvent(event)} addToast={addToast} />
        )}
      </main>

      {/* Toast Notification Container */}
      <div className="toast-container">
        {toasts.map(toast => (
          <div key={toast.id} className={`toast ${toast.type}`}>
            {toast.type === 'success' && <CheckCircle size={18} />}
            {toast.type === 'error' && <AlertCircle size={18} />}
            {toast.type === 'info' && <Info size={18} />}
            
            <span style={{ fontSize: '0.95rem', fontWeight: 500, flexGrow: 1 }}>{toast.message}</span>
            
            <button 
              onClick={() => removeToast(toast.id)} 
              style={{ background: 'transparent', border: 'none', color: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
