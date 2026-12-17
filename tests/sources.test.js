const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const db = require('../src/db');
const imdb = require('../src/imdb');
const { loadSources } = require('../src/dbmodels/sources');
const { buildServer, call } = require('./helpers');

const NETFLIX = 'amzn1.imdb.w2w.provider.netflix';

let server = null;

before(async () => {
    server = buildServer();
    await server.ready();
});

after(async () => {
    await server.close();
});

async function netflix() {
    const res = await call(server, 'GET', '/api/sources');
    return res.body.find((source) => source.provider_id === NETFLIX);
}

// Deve restare il primo test del file: le fonti non sono ancora in memoria.
test('le fonti si caricano alla prima richiesta e restano in memoria', async (t) => {
    const addSource = (name) => db.fetchAll(
        'INSERT INTO sources (provider_id, "name") VALUES ($1, $2)', [`test.${name}`, name]);
    t.after(async () => {
        await db.fetchAll("DELETE FROM sources WHERE provider_id LIKE 'test.%'");
        await loadSources();
    });

    // Aggiunta a server gia' avviato: la prima richiesta la vede.
    await addSource('prima');
    const rows = await db.fetchAll('SELECT provider_id, "name", enabled FROM sources ORDER BY source_id');
    assert.deepEqual((await call(server, 'GET', '/api/sources')).body, rows);

    // Aggiunta dopo il caricamento: no.
    await addSource('dopo');
    assert.deepEqual((await call(server, 'GET', '/api/sources')).body, rows);
});

test('spegnere e riaccendere una fonte', async (t) => {
    // Il database e' quello di sviluppo: alla fine la fonte torna com'era.
    const initial = await netflix();
    t.after(() => call(server, 'PUT', `/api/sources/${NETFLIX}`, { enabled: initial.enabled }));

    // Alla lettura delle piattaforme arrivano solo le fonti accese.
    const getWatchOptions = t.mock.method(imdb, 'getWatchOptions', async () => []);
    const passedIds = (index) => getWatchOptions.mock.calls[index].arguments[1].map((source) => source.provider_id);

    const off = await call(server, 'PUT', `/api/sources/${NETFLIX}`, { enabled: false });
    assert.deepEqual(off.body, { provider_id: NETFLIX, name: 'Netflix', enabled: false });
    assert.equal((await netflix()).enabled, false);
    const row = await db.fetchOne('SELECT enabled FROM sources WHERE provider_id = $1', [NETFLIX]);
    assert.equal(row.enabled, false);
    await call(server, 'GET', '/api/imdb/tt0120737/platforms');
    assert.ok(!passedIds(0).includes(NETFLIX));

    await call(server, 'PUT', `/api/sources/${NETFLIX}`, { enabled: true });
    assert.equal((await netflix()).enabled, true);
    await call(server, 'GET', '/api/imdb/tt0120737/platforms');
    assert.ok(passedIds(1).includes(NETFLIX));
});

test('fonte sconosciuta 404, body non valido 422', async () => {
    assert.equal((await call(server, 'PUT', '/api/sources/now_tv', { enabled: false })).status, 404);
    assert.equal((await call(server, 'PUT', `/api/sources/${NETFLIX}`, {})).status, 422);
});
