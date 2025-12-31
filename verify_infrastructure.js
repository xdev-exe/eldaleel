import { spawn } from 'child_process';

let msgId = 0;
const createRequest = (method, params) => ({
    jsonrpc: "2.0",
    id: msgId++,
    method,
    params
});

async function runTest() {
    console.log('🧪 Starting Infrastructure Verification...');

    const serverProcess = spawn('node', ['index.js'], {
        stdio: ['pipe', 'pipe', 'inherit'],
    });

    const send = (msg) => {
        const str = JSON.stringify(msg);
        serverProcess.stdin.write(str + '\n');
    };

    serverProcess.stdout.on('data', (data) => {
        const lines = data.toString().split('\n').filter(line => line.trim());
        for (const line of lines) {
            try {
                const msg = JSON.parse(line);
                handleMessage(msg);
            } catch (e) {
                // Ignore non-json
            }
        }
    });

    const handleMessage = async (msg) => {
        if (msg.result && msg.result.capabilities) {
            console.log('✅ Handshake Successful.');

            // 1. Create System
            console.log('🏗️ Creating System: Eldaleel Platform...');
            send(createRequest('tools/call', {
                name: 'upsert_system',
                arguments: { name: 'Eldaleel Platform', description: 'Comprehensive AI assistant platform.' }
            }));
        }
        else if (msg.result && msg.result.content) {
            const text = msg.result.content[0].text;
            console.log(`✅ ${text}`);

            if (text.includes('Upserted System')) {
                const systemId = text.match(/\(ID: (.*?)\)/)[1];
                // 2. Create Server and link to System
                console.log(`🔌 Creating Server: Backend API on port 3000...`);
                send(createRequest('tools/call', {
                    name: 'upsert_server',
                    arguments: {
                        name: 'Backend API',
                        technology: 'Node.js',
                        port: 3000,
                        type: 'Web Server',
                        description: 'Handles main logic and API requests.'
                    }
                }));
            }
            else if (text.includes('Upserted Server')) {
                const serverId = text.match(/\(ID: (.*?)\)/)[1];
                // 3. Create Database
                console.log(`🗄️ Creating Database: Neo4j Graph...`);
                send(createRequest('tools/call', {
                    name: 'upsert_database',
                    arguments: {
                        name: 'Main Neo4j',
                        technology: 'Neo4j',
                        type: 'Graph Database',
                        description: 'Stores the GraphRAG nodes and relations.'
                    }
                }));
            }
            else if (text.includes('Upserted Database')) {
                // 4. Create Module
                console.log(`📦 Creating Module: Graph Services...`);
                send(createRequest('tools/call', {
                    name: 'upsert_module',
                    arguments: {
                        name: 'Graph Services',
                        description: 'Contains business logic for interacting with the graph.'
                    }
                }));
            }
            else if (text.includes('Upserted Module')) {
                // 5. Search for "graph database"
                console.log('\n🔍 Testing cross-node search for "graph database"...');
                send(createRequest('tools/call', {
                    name: 'search_codebase',
                    arguments: { query: 'graph database', limit: 5 }
                }));
            }
            else if (text.startsWith('[')) {
                console.log('✅ Search results received:');
                const results = JSON.parse(text);
                results.forEach(r => {
                    console.log(`   - [${r.label}] ${r.data.name} (Score: ${r.score.toFixed(4)})`);
                });

                console.log('\n🎉 Infrastructure Verification Complete!');
                serverProcess.kill();
                process.exit(0);
            }
        }
        else if (msg.error) {
            console.error('❌ JSON-RPC Error:', msg.error);
            serverProcess.kill();
            process.exit(1);
        }
    };

    // Initialize
    send(createRequest('initialize', {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "test-client", version: "1.0" }
    }));
}

runTest();
