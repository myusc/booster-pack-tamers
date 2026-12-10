// Starts the game server (static client + online rooms). Kept for older instructions; same as `npm start`.
import { startServer } from '../server/index.js';

startServer({ port: Number(process.argv[2] || process.env.PORT || 5173), timerScale: Number(process.env.TIMER_SCALE || 1) });
