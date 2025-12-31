import { spawn } from 'child_process';

let msgId = 0;
const createRequest = (method, params) => ({
    jsonrpc: "2.0",
    id: msgId++,
    method,
    params
});

async function runTest() {
    console.log('🧪 Starting Semantic Memory Verification...');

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

            // 1. First Memory
            console.log('🧠 Adding first memory: "The server is running on port 3000"...');
            send(createRequest('tools/call', {
                name: 'upsert_memory',
                arguments: { text: 'The server is running on port 3000' }
            }));
        }
        else if (msg.result && msg.result.content) {
            const text = msg.result.content[0].text;
            console.log(`✅ ${text}`);

            if (text.includes('Created new memory')) {
                // 2. Similar Memory (Deduplication Check)
                console.log('🧠 Adding similar memory: "API server listens on port 3000"...');
                send(createRequest('tools/call', {
                    name: 'upsert_memory',
                    arguments: { text: 'API server listens on port 3000' }
                }));
            }
            else if (text.includes('Updated existing memory')) {
                console.log('🎉 Semantic Deduplication Verified!');

                // 3. Cleanup Test
                const id = text.match(/ID: (.*?)$/)[1];
                console.log(`🗑️ Testing deletion for ID: ${id}...`);
                send(createRequest('tools/call', {
                    name: 'delete_node',
                    arguments: { id }
                }));
            }
            else if (text.includes('Success: Node')) {
                console.log('🎉 Deletion Verified!');
                console.log('\n🎉 All Semantic Memory Tests Passed!');
                serverProcess.kill();
                process.exit(0);
            }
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
