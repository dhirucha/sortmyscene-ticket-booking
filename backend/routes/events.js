import express from 'express';
import Event from '../models/Event.js';
import Seat from '../models/Seat.js';
import Reservation from '../models/Reservation.js';

const router = express.Router();

// Helper function to clean up expired reservations
const cleanExpiredReservations = async (eventId) => {
  const now = new Date();
  try {
    // Find expired seats
    const expiredSeats = await Seat.find({
      eventId,
      status: 'reserved',
      expiresAt: { $lt: now }
    });

    if (expiredSeats.length > 0) {
      const seatIds = expiredSeats.map(s => s._id);
      // Update seats to available
      await Seat.updateMany(
        { _id: { $in: seatIds } },
        { $set: { status: 'available', reservedBy: null, expiresAt: null } }
      );
      
      // Delete corresponding expired reservations
      await Reservation.deleteMany({
        eventId,
        expiresAt: { $lt: now }
      });
      console.log(`Cleaned up ${expiredSeats.length} expired seat reservations for event: ${eventId}`);
    }
  } catch (error) {
    console.error('Error cleaning expired reservations:', error);
  }
};

// @desc    Get all available events
// @route   GET /api/events
// @access  Public
router.get('/', async (req, res) => {
  try {
    const events = await Event.find().sort({ date: 1 });
    res.json(events);
  } catch (error) {
    console.error('Error fetching events:', error);
    res.status(500).json({ message: 'Server error fetching events' });
  }
});

// @desc    Get details of a single event with seat layout
// @route   GET /api/events/:id
// @access  Public
router.get('/:id', async (req, res) => {
  const eventId = req.params.id;

  try {
    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Clean up expired reservations before fetching seats
    await cleanExpiredReservations(eventId);

    // Fetch seats sorted by seat number
    const seats = await Seat.find({ eventId }).sort({ seatNumber: 1 });

    res.json({
      event,
      seats
    });
  } catch (error) {
    console.error(`Error fetching event ${eventId}:`, error);
    if (error.kind === 'ObjectId') {
      return res.status(404).json({ message: 'Event not found' });
    }
    res.status(500).json({ message: 'Server error fetching event details' });
  }
});

export default router;
export { cleanExpiredReservations };
