import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Seat from './models/Seat.js';
import Reservation from './models/Reservation.js';
import User from './models/User.js';
import Event from './models/Event.js';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/sortmyscene-booking';

const runVerification = async () => {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to DB for concurrency verification...');

    // Find an event
    const event = await Event.findOne();
    if (!event) {
      console.error('No events found. Please seed the DB first.');
      process.exit(1);
    }
    console.log(`Using Event: ${event.name}`);

    // Create two test users if they don't exist
    let userA = await User.findOne({ username: 'usera_concurrency_test' });
    if (!userA) {
      userA = await User.create({ username: 'usera_concurrency_test', password: 'hashedpassword' });
    }
    let userB = await User.findOne({ username: 'userb_concurrency_test' });
    if (!userB) {
      userB = await User.create({ username: 'userb_concurrency_test', password: 'hashedpassword' });
    }

    const testSeatNumber = 'A1';

    // Reset the target seat to available
    await Seat.updateOne(
      { eventId: event._id, seatNumber: testSeatNumber },
      { $set: { status: 'available', reservedBy: null, expiresAt: null } }
    );
    console.log(`Reset seat ${testSeatNumber} to 'available'.`);

    // Helper reservation handler (simulating the /api/reserve route logic)
    const tryReserve = async (userId, username) => {
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
      try {
        console.log(`[${username}] Attempting to reserve ${testSeatNumber}...`);
        
        // Atomic status update
        const result = await Seat.updateMany(
          {
            eventId: event._id,
            seatNumber: { $in: [testSeatNumber] },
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

        if (result.modifiedCount !== 1) {
          // Rollback check (no-op here since it's just 1 seat, but matches production flow)
          await Seat.updateMany(
            {
              eventId: event._id,
              seatNumber: { $in: [testSeatNumber] },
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
          return { success: false, message: 'Seat already reserved or unavailable' };
        }

        // Create reservation record
        const reservation = await Reservation.create({
          userId,
          eventId: event._id,
          seatNumbers: [testSeatNumber],
          expiresAt
        });

        return { success: true, reservation };
      } catch (err) {
        return { success: false, error: err.message };
      }
    };

    // Run BOTH reservation attempts in parallel (simulating concurrency)
    console.log('Sending parallel reservation requests...');
    const [resA, resB] = await Promise.all([
      tryReserve(userA._id, 'User A'),
      tryReserve(userB._id, 'User B')
    ]);

    console.log('\n--- Results ---');
    console.log('User A Result:', resA.success ? 'SUCCESS (Reserved)' : `FAILED (${resA.message})`);
    console.log('User B Result:', resB.success ? 'SUCCESS (Reserved)' : `FAILED (${resB.message})`);
    console.log('----------------');

    // Confirm that exactly one succeeded
    if ((resA.success && !resB.success) || (!resA.success && resB.success)) {
      console.log('✅ PASS: Concurrency prevention verified. Exactly one user successfully reserved the seat.');
    } else {
      console.log('❌ FAIL: Concurrency check failed. One of the users booked double or both failed/succeeded.');
    }

    // Clean up test data
    await Seat.updateOne(
      { eventId: event._id, seatNumber: testSeatNumber },
      { $set: { status: 'available', reservedBy: null, expiresAt: null } }
    );
    await Reservation.deleteMany({ userId: { $in: [userA._id, userB._id] } });
    await User.deleteMany({ _id: { $in: [userA._id, userB._id] } });

    console.log('Cleaned up test data.');
    process.exit(0);
  } catch (error) {
    console.error('Verification error:', error);
    process.exit(1);
  }
};

runVerification();
