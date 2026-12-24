require('dotenv').config();
const express = require('express');
const { DatabaseSync } = require('node:sqlite');
const { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } = require('node:crypto');
const { writeFile, unlink } = require('node:fs/promises');
const path = require('node:path');

const app = express();
const dataDirectory = process.env.GAME_DATA_DIR || path.join(__dirname, 'data');
const photoDirectory = path.join(dataDirectory, 'photos');
const signingKey = process.env.CAPTURE_SIGNING_KEY || randomBytes(32).toString('hex');
const port = Number(process.env.PORT || 3001);
const pendingCatalog = new Map();

require('node:fs').mkdirSync(photoDirectory, { recursive: true });
const db = new DatabaseSync(path.join(dataDirectory, 'game.sqlite'));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS animals (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL,
    attacks_json TEXT NOT NULL, created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS captures (
    id TEXT PRIMARY KEY, player_id TEXT NOT NULL REFERENCES players(id),
    animal_id TEXT NOT NULL REFERENCES animals(id), photo_file TEXT NOT NULL,
    caught_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS battles (
    id TEXT PRIMARY KEY, challenger_id TEXT NOT NULL REFERENCES players(id),
    opponent_id TEXT NOT NULL REFERENCES players(id), challenger_capture_id TEXT NOT NULL REFERENCES captures(id),
    opponent_capture_id TEXT REFERENCES captures(id), status TEXT NOT NULL,
    turn_player_id TEXT, challenger_hp INTEGER NOT NULL DEFAULT 100,
    opponent_hp INTEGER NOT NULL DEFAULT 100, winner_id TEXT, log_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);

app.use(express.json({ limit: '9mb' }));
app.use('/photos', authenticate, express.static(photoDirectory));
app.get('/health', (_request, response) => response.json({ ok: true }));

function hash(value) {
  return createHash('sha256').update(value).digest('hex');
}

function authenticate(request, response, next) {
  const token = request.headers.authorization?.replace(/^Bearer /, '');
  const player = token && db.prepare('SELECT id, name FROM players WHERE token_hash = ?').get(hash(token));
  if (!player) return response.status(401).json({ error: 'Create or restore your player profile.' });
  request.player = player;
  next();
}

function validImage(image) {
  return typeof image === 'string' && image.length > 100 && image.length <= 7_000_000 &&
    /^[A-Za-z0-9+/]+={0,2}$/.test(image);
}

function slug(value) {
  return value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
}

async function askModel(messages) {
  if (!process.env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY is missing on the server.');
  const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
      response_format: { type: 'json_object' }, messages,
    }),
    signal: AbortSignal.timeout(45000),
  });
  if (!upstream.ok) throw new Error('The identification service is unavailable.');
  const result = await upstream.json();
  return JSON.parse(result.choices?.[0]?.message?.content || '{}');
}

function signIdentification(animal, image) {
  const payload = Buffer.from(JSON.stringify({ animal, imageHash: hash(image), expires: Date.now() + 600000 })).toString('base64url');
  const signature = createHmac('sha256', signingKey).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function readIdentification(token, image) {
  if (typeof token !== 'string') return null;
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;
  const expected = createHmac('sha256', signingKey).update(payload).digest('base64url');
  if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return decoded.expires > Date.now() && decoded.imageHash === hash(image) ? decoded.animal : null;
  } catch { return null; }
}

function animalView(row) {
  return { id: row.id, name: row.name, category: row.category, attacks: JSON.parse(row.attacks_json),
    photoUrl: row.photo_file ? `/photos/${row.photo_file}` : null };
}

function captureView(row) {
  return { id: row.id, playerId: row.player_id, animalId: row.animal_id,
    name: row.name, category: row.category, attacks: JSON.parse(row.attacks_json),
    photoUrl: `/photos/${row.photo_file}`, caughtAt: row.caught_at };
}

app.post('/players', (request, response) => {
  const name = String(request.body?.name || '').trim().slice(0, 32);
  if (name.length < 2) return response.status(400).json({ error: 'Enter a player name of at least two characters.' });
  const id = randomUUID();
  const token = randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO players VALUES (?, ?, ?, ?)').run(id, hash(token), name, new Date().toISOString());
  response.status(201).json({ player: { id, name }, token });
});

app.get('/me', authenticate, (request, response) => response.json({ player: request.player }));
app.get('/players', authenticate, (request, response) => {
  const players = db.prepare('SELECT id, name FROM players WHERE id != ? ORDER BY name').all(request.player.id);
  response.json({ players });
});
app.get('/players/:id', authenticate, (request, response) => {
  const player = db.prepare('SELECT id, name FROM players WHERE id = ?').get(request.params.id);
  if (!player) return response.status(404).json({ error: 'Player not found.' });
  const captures = db.prepare(`SELECT c.*, a.name, a.category, a.attacks_json FROM captures c
    JOIN animals a ON a.id = c.animal_id WHERE c.player_id = ? ORDER BY c.caught_at DESC`).all(player.id).map(captureView);
  response.json({ player, captures });
});
app.get('/animals', authenticate, (_request, response) => {
  const animals = db.prepare(`SELECT a.*, (SELECT photo_file FROM captures WHERE animal_id = a.id
    ORDER BY caught_at ASC LIMIT 1) AS photo_file FROM animals a ORDER BY category, name`).all().map(animalView);
  response.json({ animals });
});
app.get('/captures', authenticate, (request, response) => {
  const captures = db.prepare(`SELECT c.*, a.name, a.category, a.attacks_json FROM captures c
    JOIN animals a ON a.id = c.animal_id WHERE c.player_id = ? ORDER BY c.caught_at DESC`).all(request.player.id).map(captureView);
  response.json({ captures });
});

app.post('/identify', authenticate, async (request, response) => {
  const { image, mimeType } = request.body || {};
  if (!validImage(image) || mimeType !== 'image/jpeg') return response.status(400).json({ error: 'Send a JPEG photo as base64.' });
  try {
    const result = await askModel([{ role: 'user', content: [
      { type: 'text', text: 'Identify the main living creature in this photograph, including insects. Return JSON with category (dog, cat, bird, insect, fish, reptile, amphibian, mammal, or other), name (a recognized breed for dogs and cats, otherwise the most specific reliable common species name, including insect species), and reason. If no creature is clear, set name to null. Never guess a breed or insect species from uncertain visual evidence. German Shepherd and Golden Retriever must be separate names. Keep names short and in English.' },
      { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${image}`, detail: 'high' } },
    ] }]);
    const name = typeof result.name === 'string' ? result.name.trim().slice(0, 80) : '';
    const category = typeof result.category === 'string' ? slug(result.category) : '';
    if (!name || !category) return response.json({ animal: null, reason: 'No animal could be identified clearly.' });
    const animal = { id: `${category}:${slug(name)}`, name, category };
    if (!slug(name)) return response.json({ animal: null, reason: 'No animal could be identified clearly.' });
    response.json({ animal, captureToken: signIdentification(animal, image) });
  } catch (error) { response.status(502).json({ error: error.message }); }
});

async function ensureAnimal(animal) {
  const existing = db.prepare('SELECT * FROM animals WHERE id = ?').get(animal.id);
  if (existing) return animalView(existing);
  if (!pendingCatalog.has(animal.id)) {
    const promise = (async () => {
      const answer = await askModel([{ role: 'user', content: `Create exactly three fictional game attacks for ${animal.name} (${animal.category}). Return JSON with attacks as an array of three objects. Each object has a short name and integer power from 10 to 30. Keep the attacks playful and non-graphic.` }]);
      const attacks = answer.attacks;
      if (!Array.isArray(attacks) || attacks.length !== 3 || attacks.some((attack) =>
        typeof attack.name !== 'string' || attack.name.trim().length < 2 || attack.name.length > 40 ||
        !Number.isInteger(attack.power) || attack.power < 10 || attack.power > 30)) {
        throw new Error('Could not generate three valid attacks.');
      }
      db.prepare('INSERT OR IGNORE INTO animals VALUES (?, ?, ?, ?, ?)').run(
        animal.id, animal.name, animal.category,
        JSON.stringify(attacks.map((attack) => ({ name: attack.name.trim(), power: attack.power }))),
        new Date().toISOString(),
      );
      return animalView(db.prepare('SELECT * FROM animals WHERE id = ?').get(animal.id));
    })();
    pendingCatalog.set(animal.id, promise);
    promise.finally(() => pendingCatalog.delete(animal.id)).catch(() => {});
  }
  return pendingCatalog.get(animal.id);
}

app.post('/captures', authenticate, async (request, response) => {
  const { image, captureToken } = request.body || {};
  if (!validImage(image)) return response.status(400).json({ error: 'A photo is required.' });
  const animal = readIdentification(captureToken, image);
  if (!animal) return response.status(400).json({ error: 'Identification expired. Take another photo.' });
  try {
    await ensureAnimal(animal);
    const id = randomUUID();
    const filename = `${id}.jpg`;
    await writeFile(path.join(photoDirectory, filename), Buffer.from(image, 'base64'));
    try {
      db.prepare('INSERT INTO captures VALUES (?, ?, ?, ?, ?)').run(
        id, request.player.id, animal.id, filename, new Date().toISOString(),
      );
    } catch (error) { await unlink(path.join(photoDirectory, filename)); throw error; }
    const row = db.prepare(`SELECT c.*, a.name, a.category, a.attacks_json FROM captures c
      JOIN animals a ON a.id = c.animal_id WHERE c.id = ?`).get(id);
    response.status(201).json({ capture: captureView(row) });
  } catch (error) { response.status(502).json({ error: error.message }); }
});

function battleView(row) {
  return { id: row.id, challengerId: row.challenger_id, opponentId: row.opponent_id,
    challengerName: row.challenger_name, opponentName: row.opponent_name,
    challengerCaptureId: row.challenger_capture_id, opponentCaptureId: row.opponent_capture_id,
    challengerAnimal: row.challenger_animal, opponentAnimal: row.opponent_animal,
    challengerPhotoUrl: `/photos/${row.challenger_photo}`,
    opponentPhotoUrl: row.opponent_photo ? `/photos/${row.opponent_photo}` : null,
    status: row.status, turnPlayerId: row.turn_player_id, challengerHp: row.challenger_hp,
    opponentHp: row.opponent_hp, winnerId: row.winner_id, log: JSON.parse(row.log_json) };
}

const battleQuery = `SELECT b.*, p1.name AS challenger_name, p2.name AS opponent_name,
  a1.name AS challenger_animal, a2.name AS opponent_animal,
  c1.photo_file AS challenger_photo, c2.photo_file AS opponent_photo FROM battles b
  JOIN players p1 ON p1.id = b.challenger_id JOIN players p2 ON p2.id = b.opponent_id
  JOIN captures c1 ON c1.id = b.challenger_capture_id JOIN animals a1 ON a1.id = c1.animal_id
  LEFT JOIN captures c2 ON c2.id = b.opponent_capture_id LEFT JOIN animals a2 ON a2.id = c2.animal_id`;

app.get('/battles', authenticate, (request, response) => {
  const battles = db.prepare(`${battleQuery} WHERE b.challenger_id = ? OR b.opponent_id = ? ORDER BY b.created_at DESC LIMIT 30`)
    .all(request.player.id, request.player.id).map(battleView);
  response.json({ battles });
});

app.post('/battles', authenticate, (request, response) => {
  const { opponentId, captureId } = request.body || {};
  if (opponentId === request.player.id) return response.status(400).json({ error: 'Choose another player.' });
  const opponent = db.prepare('SELECT id FROM players WHERE id = ?').get(opponentId);
  const capture = db.prepare('SELECT id FROM captures WHERE id = ? AND player_id = ?').get(captureId, request.player.id);
  if (!opponent || !capture) return response.status(400).json({ error: 'Choose an available player and your own animal.' });
  const id = randomUUID();
  db.prepare(`INSERT INTO battles (id, challenger_id, opponent_id, challenger_capture_id, status, log_json, created_at)
    VALUES (?, ?, ?, ?, 'pending', '[]', ?)`).run(id, request.player.id, opponentId, captureId, new Date().toISOString());
  response.status(201).json({ battle: battleView(db.prepare(`${battleQuery} WHERE b.id = ?`).get(id)) });
});

app.post('/battles/:id/accept', authenticate, (request, response) => {
  const battle = db.prepare('SELECT * FROM battles WHERE id = ?').get(request.params.id);
  const capture = db.prepare('SELECT id FROM captures WHERE id = ? AND player_id = ?').get(request.body?.captureId, request.player.id);
  if (!battle || battle.opponent_id !== request.player.id || battle.status !== 'pending' || !capture) {
    return response.status(400).json({ error: 'Choose your own animal for a pending challenge.' });
  }
  db.prepare(`UPDATE battles SET opponent_capture_id = ?, status = 'active', turn_player_id = ?,
    log_json = ? WHERE id = ?`).run(capture.id, battle.challenger_id, JSON.stringify(['Battle started.']), battle.id);
  response.json({ battle: battleView(db.prepare(`${battleQuery} WHERE b.id = ?`).get(battle.id)) });
});

app.post('/battles/:id/attack', authenticate, (request, response) => {
  const battle = db.prepare('SELECT * FROM battles WHERE id = ?').get(request.params.id);
  if (!battle || battle.status !== 'active' || battle.turn_player_id !== request.player.id) {
    return response.status(400).json({ error: 'It is not your turn in this battle.' });
  }
  const ownCaptureId = request.player.id === battle.challenger_id ? battle.challenger_capture_id : battle.opponent_capture_id;
  const own = db.prepare(`SELECT a.attacks_json, a.name FROM captures c JOIN animals a ON a.id = c.animal_id WHERE c.id = ?`).get(ownCaptureId);
  const attack = JSON.parse(own.attacks_json)[request.body?.attackIndex];
  if (!attack) return response.status(400).json({ error: 'Choose one of your three attacks.' });
  const challengerTurn = request.player.id === battle.challenger_id;
  const challengerHp = challengerTurn ? battle.challenger_hp : Math.max(0, battle.challenger_hp - attack.power);
  const opponentHp = challengerTurn ? Math.max(0, battle.opponent_hp - attack.power) : battle.opponent_hp;
  const winnerId = challengerHp === 0 || opponentHp === 0 ? request.player.id : null;
  const log = [...JSON.parse(battle.log_json), `${request.player.name}'s ${own.name} used ${attack.name} for ${attack.power} damage.`];
  db.prepare(`UPDATE battles SET challenger_hp = ?, opponent_hp = ?, winner_id = ?, status = ?,
    turn_player_id = ?, log_json = ? WHERE id = ?`).run(challengerHp, opponentHp, winnerId,
      winnerId ? 'finished' : 'active', winnerId ? null : challengerTurn ? battle.opponent_id : battle.challenger_id,
      JSON.stringify(log), battle.id);
  response.json({ battle: battleView(db.prepare(`${battleQuery} WHERE b.id = ?`).get(battle.id)) });
});

app.listen(port, '0.0.0.0', () => console.log(`Animal game API listening on port ${port}`));
