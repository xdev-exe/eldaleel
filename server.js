import express from 'express';
import dotenv from 'dotenv';
import { EmbeddingService } from './embedding.service.js';
import { Neo4jService } from './neo4j.service.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Initialize services on startup
async function init() {
    try {
        await EmbeddingService.initialize();
        await Neo4jService.initSchema();
        console.log('🚀 Services initialized successfully');
    } catch (error) {
        console.error('💥 Failed to initialize services:', error);
        process.exit(1);
    }
}

app.post('/add-memory', async (req, res) => {
    try {
        const { text, metadata } = req.body;
        if (!text) return res.status(400).json({ error: 'Text is required' });

        console.log(`📥 Adding memory: "${text.substring(0, 50)}..."`);
        const embedding = await EmbeddingService.generateEmbedding(text);
        const id = await Neo4jService.addMemory(text, embedding, metadata);

        res.json({ success: true, id });
    } catch (error) {
        console.error('Error adding memory:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.post('/search-memories', async (req, res) => {
    try {
        const { query, limit } = req.body;
        if (!query) return res.status(400).json({ error: 'Query is required' });

        console.log(`🔍 Searching for: "${query}"`);
        const embedding = await EmbeddingService.generateEmbedding(query);
        const results = await Neo4jService.searchMemories(embedding, limit);

        res.json({ success: true, results });
    } catch (error) {
        console.error('Error searching memories:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.listen(PORT, async () => {
    await init();
    console.log(`Server is running on http://localhost:${PORT}`);
});
