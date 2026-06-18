import express from 'express';
import { protect } from '../middleware/auth.js';
import Seat from '../models/Seat.js';
import Reservation from '../models/Reservation.js';
import { cleanExpiredReservations } from './events.js';

const router = express.Router();

// @desc    Reserve available seats for 10 minutes
// @route   POST /api/reserve
// @access  Private
router.post('/', protect, async (req, res) => {
  const { eventId, seatNumbers } = req.body;
  const userId = req.user._id;

  if (!eventId || !seatNumbers || !Array.isArray(seatNumbers) || seatNumbers.length === 0) {
    return res.status(400).json({ message: 'Please provide eventId and a list of seat numbers' });
  }

  try {
    // 1. Clean up any expired reservations for this event first
    await cleanExpiredReservations(eventId);

    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes from now

    // 2. Try to atomically reserve all requested seats
    // We only update if status is 'available'
    const result = await Seat.updateMany(
      {
        eventId,
        seatNumber: { $in: seatNumbers },
        status: 'available'
      },
      {
        $set: {
          status: 'reserved',
          reservedBy: userId,
          expiresAt: expiresAt
        }
      }
    );

    // 3. Verify if all requested seats were successfully updated
    if (result.modifiedCount !== seatNumbers.length) {
      // Rollback: Reset seats that were successfully reserved by THIS user during this request
      await Seat.updateMany(
        {
          eventId,
          seatNumber: { $in: seatNumbers },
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

      return res.status(400).json({
        message: 'One or more selected seats are no longer available. Please select other seats.'
      });
    }

    // 4. Create the Reservation record
    const reservation = await Reservation.create({
      userId,
      eventId,
      seatNumbers,
      expiresAt
    });

    res.status(201).json({
      message: 'Seats reserved successfully for 10 minutes',
      reservation
    });
  } catch (error) {
    console.error('Error reserving seats:', error);
    res.status(500).json({ message: 'Server error reserving seats' });
  }
});

export default router;
