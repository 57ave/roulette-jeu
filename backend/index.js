const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { nanoid } = require('nanoid');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const PORT = process.env.PORT || 3000;

// In-memory rooms
const rooms = {};

function createRoom() {
  const code = nanoid(6).toUpperCase();
  rooms[code] = {
    code,
    players: [],
    game: null
  };
  return rooms[code];
}

io.on('connection', (socket) => {
  console.log('conn', socket.id);

  socket.on('createRoom', (cb) => {
    const room = createRoom();
    cb({ ok: true, code: room.code });
  });

  socket.on('joinRoom', ({ code, name }, cb) => {
    const room = rooms[code];
    if (!room) return cb({ ok: false, error: 'Room not found' });
    if (room.players.length >= 2) return cb({ ok: false, error: 'Room full' });

    const player = { id: socket.id, name: name || 'Player', score: 0, cards: defaultCards(), ready: false };
    room.players.push(player);
    socket.join(code);
    io.to(code).emit('roomUpdate', sanitizeRoom(room));
    cb({ ok: true, room: sanitizeRoom(room) });

    if (room.players.length === 2) {
      // auto-start or wait for start
      console.log('room ready', code);
    }
  });

  socket.on('startGame', ({ code }, cb) => {
    const room = rooms[code];
    if (!room) return cb({ ok: false });
    if (room.players.length !== 2) return cb({ ok: false, error: 'Need 2 players' });

    room.game = newGame(room.players);
    // notify players
    io.to(code).emit('gameStarted', room.game);
    cb({ ok: true });
  });

  socket.on('playCard', ({ code, playerId, cardKey, when }, cb) => {
    // when: 'beforeOwnSpin', 'beforeOpponentSpin', 'afterOpponentSpin'
    const room = rooms[code];
    if (!room || !room.game) return cb({ ok: false });
    const player = room.game.players.find(p => p.id === playerId);
    if (!player) return cb({ ok: false });

    // locate card
    const cardIndex = player.cards.findIndex(c => c.key === cardKey && !c.used);
    if (cardIndex === -1) return cb({ ok: false, error: 'Card not available' });

    player.cards[cardIndex].used = true;
    room.game.log.push({ t: Date.now(), type: 'card', playerId, cardKey, when });
    io.to(code).emit('gameUpdate', room.game);
    cb({ ok: true });
  });

  socket.on('spinRequest', ({ code, playerId }, cb) => {
    const room = rooms[code];
    if (!room || !room.game) return cb({ ok: false });
    const game = room.game;
    if (game.currentPlayerId !== playerId) return cb({ ok: false, error: 'Not your turn' });

    // start spin (server authoritative start time)
    game.spin = {
      startedAt: Date.now(),
      visibleDuration: 5000,
      hiddenDelay: 2000,
      speedMsPerRevolution: 2000,
      running: true,
      // state
      angleAtStart: Math.random() * Math.PI * 2
    };
    io.to(code).emit('spinStarted', game.spin);
    cb({ ok: true });
  });

  socket.on('stopRequest', ({ code, playerId }, cb) => {
    const room = rooms[code];
    if (!room || !room.game || !room.game.spin) return cb({ ok: false });
    const game = room.game;
    if (game.currentPlayerId !== playerId) return cb({ ok: false, error: 'Not your turn' });

    // compute final angle based on elapsed time (continuous spin at constant speed)
    const now = Date.now();
    const elapsed = now - game.spin.startedAt; // ms
    const rev = elapsed / game.spin.speedMsPerRevolution; // revolutions
    const angle = (game.spin.angleAtStart + rev * Math.PI * 2) % (Math.PI * 2);

    // determine segment
    const segment = pickSegment(game, angle);

    // apply cards that affect scoring - simple approach: check active cards in log
    let gained = segment.value;
    const player = game.players.find(p => p.id === playerId);

    // Check player's active multiplier cards played 'beforeOwnSpin'
    const playerCards = player.cards;
    const double = playerCards.find(c => c.key === 'x2' && c.used && c.when === 'beforeOwnSpin');
    const triple = playerCards.find(c => c.key === 'x3' && c.used && c.when === 'beforeOwnSpin');

    if (triple) gained *= 3;
    else if (double) gained *= 2;

    // Check opponent 'divideBefore' card played before this spin
    const opponent = game.players.find(p => p.id !== playerId);
    const divBefore = opponent.cards.find(c => c.key === 'divBefore' && c.used && c.when === 'beforeOpponentSpin');
    if (divBefore) gained = Math.ceil(gained / 2);

    // award points and remove segment
    player.score += gained;
    game.available = game.available.filter(s => s.value !== segment.value);

    // If opponent played divAfter, apply after
    const divAfter = opponent.cards.find(c => c.key === 'divAfter' && c.used && c.when === 'afterOpponentSpin');
    if (divAfter) {
      // halve player's points retroactively (rounded up)
      const deducted = Math.ceil(gained / 2);
      player.score -= deducted;
      game.log.push({ t: Date.now(), type: 'divAfter', appliedTo: playerId, amount: deducted });
    }

    // push history
    game.history.push({ playerId, segment: segment.value, gained, angle, at: now });

    // next player
    game.currentPlayerId = opponent.id;
    game.spin = null;

    io.to(code).emit('spinResult', { playerId, segment: segment.value, gained, game });
    cb({ ok: true });
  });

  socket.on('disconnecting', () => {
    // find room and remove
    for (const code in rooms) {
      const room = rooms[code];
      const idx = room.players.findIndex(p => p.id === socket.id);
      if (idx !== -1) {
        room.players.splice(idx, 1);
        io.to(code).emit('roomUpdate', sanitizeRoom(room));
      }
    }
  });
});

function sanitizeRoom(room) {
  return {
    code: room.code,
    players: room.players.map(p => ({ id: p.id, name: p.name }))
  };
}

function defaultCards() {
  // Each player: x2, x3 (play anytime before own spin), divBefore (play before opponent spin), divAfter (play after opponent spin)
  return [
    { key: 'x2', name: 'x2', used: false },
    { key: 'x3', name: 'x3', used: false },
    { key: 'divBefore', name: '÷2 (before opponent)', used: false },
    { key: 'divAfter', name: '÷2 (after opponent)', used: false }
  ];
}

function newGame(players) {
  // players input: array with id and name; copy and set initial scores/cards
  const pl = players.map(p => ({ id: p.id, name: p.name, score: 0, cards: defaultCards() }));
  const available = [];
  for (let v = 1; v <= 20; v++) available.push({ value: v });

  // choose starting player random
  const starter = pl[Math.floor(Math.random() * pl.length)].id;
  return {
    players: pl,
    available,
    history: [],
    log: [],
    currentPlayerId: starter,
    spin: null
  };
}

function pickSegment(game, angle) {
  // segments 1..20; each occupies 2pi/20; index 0 corresponds to angle 0..slice
  const slice = (Math.PI * 2) / game.available.length; // segments shrink as values removed
  // but we MUST map angle to available array whose order we'll fix as ascending values arranged around circle
  // compute normalized index
  let idx = Math.floor(angle / slice) % game.available.length;
  // ensure idx in range
  idx = (idx + game.available.length) % game.available.length;
  return game.available[idx];
}

 server.listen(5173, '192.168.1.12');
