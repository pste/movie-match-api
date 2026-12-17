const sources = require('../dbmodels/sources');
const schemas = require('../schemas');
const { httpError } = require('../utils');

async function routes(fastify) {

    // Le piattaforme streaming, accese o spente: [{provider_id, name, enabled}].
    fastify.get('/sources', async () => {
        return await sources.listSources();
    });

    // Accende o spegne una fonte: spenta, non compare piu' sul film estratto.
    const updateSchema = { params: schemas.sourceParams, body: schemas.sourceBody };
    fastify.put('/sources/:provider_id', { schema: updateSchema }, async (req, reply) => {
        const source = await sources.setEnabled(req.params.provider_id, req.body.enabled);
        if (!source) {
            return httpError(reply, 404, 'Fonte non trovata');
        }
        return source;
    });
}

module.exports = routes;
