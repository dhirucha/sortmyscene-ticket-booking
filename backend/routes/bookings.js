import express from 'express';
import { protect } from '../middleware/auth.js';
import Seat from '../models/Seat.js';
import Reservation from '../models/Reservation.js';

const router = express.Router();

// @desc    Confirm booking of reserved seats
// @route   POST /api/bookings
// @access  Private
router.post('/', protect, async (req, res) => {
  const { reservationId } = req.body;
  const userId = req.user._id;

  if (!reservationId) {
    return res.status(400).json({ message: 'Please provide reservationId' });
  }

  try {
    // 1. Find the reservation
    const reservation = await Reservation.findOne({ _id: reservationId, userId });

    if (!reservation) {
      return res.status(404).json({ message: 'Reservation not found or does not belong to this user' });
    }

    // 2. Check if the reservation has expired
    if (reservation.expiresAt < new Date()) {
      // Clean up the expired reservation and seats status
      await Seat.updateMany(
        {
          eventId: reservation.eventId,
          seatNumber: { $in: reservation.seatNumbers },
          status: 'reserved',
          reservedBy: userId
        },
        {
          $set: {
            status: 'available',
            reservedBy: null,
            expiresAt: null
          }
        }
      );
      await Reservation.deleteOne({ _id: reservationId });

      return res.status(400).json({ message: 'Reservation has expired. Please reserve seats again.' });
    }

    // 3. Mark the seats as booked
    const result = await Seat.updateMany(
      {
        eventId: reservation.eventId,
        seatNumber: { $in: reservation.seatNumbers },
        status: 'reserved',
        reservedBy: userId
      },
      {
        $set: {
          status: 'booked',
          expiresAt: null
          // Keep reservedBy as the user who booked it or clear it. Let's keep it to keep record of who booked.
        }
      }
    );

    if (result.modifiedCount !== reservation.seatNumbers.length) {
      return res.status(400).json({ message: 'Error booking seats. Some seats might have been modified.' });
    }

    // 4. Remove the reservation document as booking is successful
    await Reservation.deleteOne({ _id: reservationId });

    res.json({
      message: 'Seats booked successfully!',
      bookedSeats: reservation.seatNumbers,
      eventId: reservation.eventId
    });
  } catch (error) {
    console.error('Error confirming booking:', error);
    res.status(500).json({ message: 'Server error confirming booking' });
  }
});

// @desc    Get user's booked tickets
// @route   GET /api/bookings/my-bookings
// @access  Private
router.get('/my-bookings', protect, async (req, res) => {
  try {
    // Find all seats booked by the current user
    const bookedSeats = await Seat.find({
      status: 'booked',
      reservedBy: req.user._id
    }).populate('eventId');

    // Group seats by event
    const bookingsByEvent = {};
    
    bookedSeats.forEach(seat => {
      if (!seat.eventId) return; // Skip if event no longer exists
      const eventId = seat.eventId._id.toString();
      if (!bookingsByEvent[eventId]) {
        bookingsByEvent[eventId] = {
          event: seat.eventId,
          seats: []
        };
      }
      bookingsByEvent[eventId].seats.push(seat.seatNumber);
    });

    // Convert map to list
    const results = Object.values(bookingsByEvent);
    res.json(results);
  } catch (error) {
    console.error('Error fetching user bookings:', error);
    res.status(500).json({ message: 'Server error fetching bookings' });
  }
});

export default router;
