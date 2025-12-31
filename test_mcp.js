import { spawn } from 'child_process';

let msgId = 0;
const createRequest = (method, params) => ({
    jsonrpc: "2.0",
    id: msgId++,
    method,
    params
});

async function runTest() {
    console.log('🧪 Starting MCP Server Verification...');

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

    const handleMessage = (msg) => {
        if (msg.result && msg.result.capabilities) {
            console.log('✅ Handshake Successful.');
            // List Tools
            send(createRequest('tools/list', {}));
        }
        else if (msg.result && msg.result.tools) {
            console.log(`✅ Tools Listed (${msg.result.tools.length}):`);
            msg.result.tools.forEach(t => console.log(`   - ${t.name}`));

            // Call Tool
            console.log('🔍 Testing Tool Call: search_codebase...');
            send(createRequest('tools/call', {
                name: 'search_codebase',
                arguments: { query: 'authentication', limit: 1 }
            }));
        }
        else if (msg.result && msg.result.content) {
            console.log('✅ Tool Call Successful.');

            console.log('🎉 Verification Complete!');
            serverProcess.kill();
            process.exit(0);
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
