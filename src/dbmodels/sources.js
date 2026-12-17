const { fetchAll, fetchOne } = require('../db');

// Le fonti (piattaforme streaming) stanno nella tabella sources. All'avvio
// l'elenco e' vuoto: si carica alla prima richiesta che lo usa e resta in
// memoria. Una riga aggiunta a mano nel database si vede dopo un riavvio.
// Accendere o spegnere dalla UI aggiorna database e memoria insieme; con piu'
// repliche dell'API le altre non lo saprebbero, ma la replica e' una sola.
let sources = [];

async function loadSources() {
    sources = await fetchAll('SELECT provider_id, "name", enabled FROM sources ORDER BY source_id');
}

async function listSources() {
    if (sources.length === 0) {
        await loadSources();
    }
    return sources;
}

async function listEnabled() {
    const all = await listSources();
    return all.filter((source) => source.enabled);
}

// null se la fonte non esiste.
async function setEnabled(providerId, enabled) {
    const all = await listSources();
    const source = all.find((item) => item.provider_id === providerId);
    if (!source) {
        return null;
    }
    const row = await fetchOne(
        'UPDATE sources SET enabled = $2 WHERE provider_id = $1 RETURNING enabled', [providerId, enabled]);
    if (!row) {
        return null;
    }
    source.enabled = row.enabled;
    return source;
}

module.exports = { loadSources, listSources, listEnabled, setEnabled };
