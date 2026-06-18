import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { ArrowLeft, CheckCircle, ShieldAlert } from 'lucide-react';

const SeatGrid = ({ event, onBack, activeReservation, onReservationCreated, addToast }) => {
  const { token } = useAuth();
  const [seats, setSeats] = useState([]);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Fetch seats status
  const fetchSeats = async () => {
    try {
      const response = await fetch(`http://localhost:5000/api/events/${event._id}`);
      if (response.ok) {
        const data = await response.json();
        setSeats(data.seats);
      } else {
        addToast('Failed to load seat layout', 'error');
      }
    } catch (err) {
      console.error(err);
      addToast('Error fetching seat layouts', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSeats();
    // Poll seat status every 10 seconds to show dynamic updates
    const interval = setInterval(fetchSeats, 10000);
    return () => clearInterval(interval);
  }, [event._id]);

  const handleSeatClick = (seat) => {
    if (seat.status !== 'available') return;

    if (selectedSeats.includes(seat.seatNumber)) {
      setSelectedSeats(prev => prev.filter(s => s !== seat.seatNumber));
    } else {
      setSelectedSeats(prev => [...prev, seat.seatNumber]);
    }
  };

  const handleReserve = async () => {
    if (selectedSeats.length === 0) {
      addToast('Please select at least one seat', 'error');
      return;
    }

    if (activeReservation) {
      addToast('You already have an active reservation. Please complete or let it expire first.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('http://localhost:5000/api/reserve', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          eventId: event._id,
          seatNumbers: selectedSeats
        })
      });

      const data = await response.json();

      if (response.ok) {
        onReservationCreated(data.reservation);
        addToast('Seats reserved successfully! Complete booking within 10 minutes.', 'success');
        setSelectedSeats([]);
        // Refresh local seats status immediately
        await fetchSeats();
      } else {
        addToast(data.message || 'Failed to reserve seats', 'error');
        // Refresh seats because one of them became unavailable
        await fetchSeats();
      }
    } catch (err) {
      console.error(err);
      addToast('Network error during reservation', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', marginTop: '80px' }}>
        <p style={{ color: 'var(--text-secondary)', fontSize: '1.2rem' }}>Loading seat layout...</p>
      </div>
    );
  }

  // Group seats by row for layout
  const rows = {};
  seats.forEach(seat => {
    const rowLetter = seat.seatNumber.charAt(0);
    if (!rows[rowLetter]) rows[rowLetter] = [];
    rows[rowLetter].push(seat);
  });

  return (
    <div className="seat-grid-container">
      <button onClick={onBack} className="btn-secondary" style={{ marginBottom: '24px', padding: '8px 16px' }}>
        <ArrowLeft size={16} /> Back to Events
      </button>

      <div className="glass-panel seat-grid-panel">
        <div style={{ marginBottom: '28px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', paddingBottom: '20px' }}>
          <h2 style={{ fontSize: '1.8rem', fontWeight: 700, marginBottom: '6px' }}>{event.name}</h2>
          <p style={{ color: 'var(--text-secondary)' }}>{event.venue}</p>
        </div>

        {/* Legend */}
        <div style={{ display: 'flex', gap: '24px', justifyContent: 'center', marginBottom: '40px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem' }}>
            <span style={{ width: '16px', height: '16px', borderRadius: '4px', background: 'rgba(16, 185, 129, 0.2)', border: '1px solid rgba(16, 185, 129, 0.6)' }} />
            <span style={{ color: 'var(--text-secondary)' }}>Available</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem' }}>
            <span style={{ width: '16px', height: '16px', borderRadius: '4px', background: 'var(--color-selected)' }} />
            <span style={{ color: 'var(--text-secondary)' }}>Selected</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem' }}>
            <span style={{ width: '16px', height: '16px', borderRadius: '4px', background: 'rgba(245, 158, 11, 0.2)', border: '1px solid rgba(245, 158, 11, 0.6)' }} />
            <span style={{ color: 'var(--text-secondary)' }}>Reserved</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem' }}>
            <span style={{ width: '16px', height: '16px', borderRadius: '4px', background: 'rgba(239, 68, 68, 0.2)', border: '1px solid rgba(239, 68, 68, 0.6)' }} />
            <span style={{ color: 'var(--text-secondary)' }}>Booked</span>
          </div>
        </div>

        {/* Seat Map */}
        <div className="seat-map-container">
          <div className="screen-indicator" />
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%', alignItems: 'center', overflowX: 'auto' }}>
            {Object.keys(rows).sort().map(row => (
              <div key={row} style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <span style={{ width: '20px', fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{row}</span>
                
                {rows[row].map(seat => {
                  const isSelected = selectedSeats.includes(seat.seatNumber);
                  let seatClass = seat.status;
                  if (isSelected) seatClass = 'selected';

                  return (
                    <div
                      key={seat._id}
                      onClick={() => handleSeatClick(seat)}
                      className={`seat-node ${seatClass}`}
                      title={`${seat.seatNumber} (${seat.status})`}
                    >
                      {seat.seatNumber.slice(1)}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Action Panel */}
        <div style={{ marginTop: '32px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
          <div>
            <span style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>Selected Seats:</span>
            <div style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--accent)', marginTop: '4px' }}>
              {selectedSeats.length > 0 ? selectedSeats.join(', ') : 'None'}
            </div>
          </div>

          <button
            onClick={handleReserve}
            disabled={selectedSeats.length === 0 || submitting}
            className="btn-primary"
            style={{ minWidth: '180px' }}
          >
            {submitting ? 'Holding...' : 'Reserve Seats'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SeatGrid;
