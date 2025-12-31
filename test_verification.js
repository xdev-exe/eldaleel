// Using native fetch for Node 18+

const BASE_URL = 'http://localhost:3005';

async function test() {
    console.log('🧪 Starting Verification Tests...');

    // 1. Add Memory
    try {
        console.log('\n📝 Testing /add-memory...');
        const addResponse = await fetch(`${BASE_URL}/add-memory`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                text: 'The sky is blue and beautiful today.',
                metadata: { source: 'test_script' }
            })
        });

        if (!addResponse.ok) throw new Error(`Add failed: ${addResponse.statusText}`);
        const addJson = await addResponse.json();
        console.log('✅ Memory Added. ID:', addJson.id);

        // 2. Search Memory
        console.log('\n🔍 Testing /search-memories...');
        const searchResponse = await fetch(`${BASE_URL}/search-memories`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                query: 'What is the color of the sky?',
                limit: 1
            })
        });

        if (!searchResponse.ok) throw new Error(`Search failed: ${searchResponse.statusText}`);
        const searchJson = await searchResponse.json();

        if (searchJson.results && searchJson.results.length > 0) {
            console.log('✅ Search Successful. Top Result:', searchJson.results[0].text);
            console.log('   Score:', searchJson.results[0].score);
        } else {
            console.error('❌ Search returned no results.');
        }

    } catch (error) {
        console.error('❌ Test failed:', error);
    }
}

// Wait for server to be ready (naive delay)
setTimeout(test, 5000);
