import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Event from './models/Event.js';
import Seat from './models/Seat.js';
import User from './models/User.js';
import Reservation from './models/Reservation.js';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/sortmyscene-booking';

const seedData = async () => {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB for seeding...');

    // Clear existing database collections
    await Event.deleteMany({});
    await Seat.deleteMany({});
    await Reservation.deleteMany({});
    // We can keep users or clear them. Let's clear them too for a fresh start.
    await User.deleteMany({});

    console.log('Cleared existing data.');

    const events = [
      {
        name: 'Coldplay - Music of the Spheres',
        description: 'Experience Coldplay live in concert. An unforgettable night of lights, colors, and hits.',
        date: new Date('2026-12-15T20:00:00Z'),
        venue: 'National Stadium, City Center',
        totalSeats: 40,
      },
      {
        name: 'Tech Innovations Summit 2026',
        description: 'Join leading tech visionaries and creators to explore the future of AI, quantum computing, and Web3.',
        date: new Date('2026-08-20T09:00:00Z'),
        venue: 'Grand Convention Hall',
        totalSeats: 30,
      },
      {
        name: 'Elite Standup Comedy Night',
        description: 'An evening of endless laughter with the country\'s top stand-up comedians.',
        date: new Date('2026-07-05T19:30:00Z'),
        venue: 'The Laugh Club, Downtown',
        totalSeats: 20,
      }
    ];

    const createdEvents = await Event.insertMany(events);
    console.log(`Seeded ${createdEvents.length} events.`);

    for (const event of createdEvents) {
      const seats = [];
      const rows = ['A', 'B', 'C', 'D'];
      const seatsPerRow = Math.ceil(event.totalSeats / rows.length);

      let seatCount = 0;
      for (let r = 0; r < rows.length; r++) {
        for (let s = 1; s <= seatsPerRow; s++) {
          if (seatCount >= event.totalSeats) break;
          seats.push({
            eventId: event._id,
            seatNumber: `${rows[r]}${s}`,
            status: 'available',
            reservedBy: null,
            expiresAt: null
          });
          seatCount++;
        }
      }
      await Seat.insertMany(seats);
      console.log(`Seeded ${seats.length} seats for event: ${event.name}`);
    }

    console.log('Seeding completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding data:', error);
    process.exit(1);
  }
};

seedData();
