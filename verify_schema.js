import dotenv from 'dotenv';
dotenv.config();
import { Neo4jService } from './neo4j.service.js';
import { EmbeddingService } from './embedding.service.js';
import { v4 as uuidv4 } from 'uuid';

async function verify() {
    console.log('🧪 Verifying Codebase GraphRAG Schema...');

    try {
        await EmbeddingService.initialize();
        await Neo4jService.initSchema();

        // 1. Create Dummy File
        const fileId = uuidv4();
        await Neo4jService.upsertFile({
            id: fileId,
            path: 'src/custom/auth.js',
            name: 'auth.js',
            language: 'javascript',
            last_modified: new Date().toISOString(),
            git_hash: 'abc12345'
        });

        // 2. Create Dummy Function
        const funcId = uuidv4();
        const funcName = 'loginUser';
        const docstring = 'Authenticates a user with email and password.';
        const embedding = await EmbeddingService.generateEmbedding(docstring);

        await Neo4jService.upsertFunction({
            id: funcId,
            name: funcName,
            signature: 'loginUser(email, password)',
            docstring: docstring,
            start_line: 10,
            end_line: 25,
            embedding: embedding
        });

        // 3. Link File -> Function
        await Neo4jService.addDefinesRelation(fileId, funcId);
        console.log('✅ Created DEFINES relationship');

        // 4. Search
        console.log('\n🔍 Searching for function related to "authentication"...');
        const queryEmbedding = await EmbeddingService.generateEmbedding('authentication method');
        const results = await Neo4jService.searchFunctions(queryEmbedding, 1);

        if (results.length > 0) {
            console.log('✅ Found:', results[0].name);
            console.log('   Score:', results[0].score);
        } else {
            console.error('❌ No results found.');
        }

    } catch (error) {
        console.error('❌ Verification failed:', error);
    } finally {
        await Neo4jService.close();
    }
}

verify();
