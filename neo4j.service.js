import neo4j from 'neo4j-driver';
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const URI = process.env.NEO4J_URI;
const USER = process.env.NEO4J_USER;
const PASSWORD = process.env.NEO4J_PASSWORD;
const DATABASE = process.env.NEO4J_DATABASE || 'neo4j';

class Neo4jServiceClass {
    constructor() {
        this.driver = neo4j.driver(URI, neo4j.auth.basic(USER, PASSWORD));
        this.database = DATABASE;
        this.vectorDimension = parseInt(process.env.EMBEDDING_DIMENSION) || 1024;
    }

    // Initialize Schema: Constraints and Vector Indexes
    async initSchema() {
        const session = this.driver.session({ database: this.database });
        try {
            console.error('🔄 Initializing GraphRAG Schema (v2 - Infrastructure)...');

            // 1. Unique Constraints (UUIDs)
            const constraints = [
                'CREATE CONSTRAINT file_id_unique IF NOT EXISTS FOR (n:File) REQUIRE n.id IS UNIQUE',
                'CREATE CONSTRAINT function_id_unique IF NOT EXISTS FOR (n:Function) REQUIRE n.id IS UNIQUE',
                'CREATE CONSTRAINT class_id_unique IF NOT EXISTS FOR (n:Class) REQUIRE n.id IS UNIQUE',
                'CREATE CONSTRAINT api_endpoint_id_unique IF NOT EXISTS FOR (n:APIEndpoint) REQUIRE n.id IS UNIQUE',
                'CREATE CONSTRAINT server_id_unique IF NOT EXISTS FOR (n:Server) REQUIRE n.id IS UNIQUE',
                'CREATE CONSTRAINT system_id_unique IF NOT EXISTS FOR (n:System) REQUIRE n.id IS UNIQUE',
                'CREATE CONSTRAINT database_id_unique IF NOT EXISTS FOR (n:Database) REQUIRE n.id IS UNIQUE',
                'CREATE CONSTRAINT module_id_unique IF NOT EXISTS FOR (n:Module) REQUIRE n.id IS UNIQUE',
                'CREATE CONSTRAINT memory_id_unique IF NOT EXISTS FOR (n:Memory) REQUIRE n.id IS UNIQUE'
            ];

            for (const c of constraints) {
                await session.run(c);
            }
            console.error('✅ Unique constraints verified.');

            // 2. Vector Indexes for Semantic Search
            const indexes = [
                { name: 'function_embedding_index', label: 'Function' },
                { name: 'class_embedding_index', label: 'Class' },
                { name: 'file_embedding_index', label: 'File' },
                { name: 'server_embedding_index', label: 'Server' },
                { name: 'system_embedding_index', label: 'System' },
                { name: 'database_embedding_index', label: 'Database' },
                { name: 'module_embedding_index', label: 'Module' },
                { name: 'memory_embedding_index', label: 'Memory' }
            ];

            for (const idx of indexes) {
                await session.run(`
                    CREATE VECTOR INDEX ${idx.name} IF NOT EXISTS
                    FOR (n:${idx.label}) ON (n.embedding)
                    OPTIONS {indexConfig: {
                        \`vector.dimensions\`: ${this.vectorDimension},
                        \`vector.similarity_function\`: 'cosine'
                    }}
                `);
            }

            console.error('✅ Vector indexes verified.');

        } catch (error) {
            console.error('❌ Schema initialization failed:', error);
            throw error;
        } finally {
            await session.close();
        }
    }

    // ==================== NODE UPSERTS ====================

    async upsertFile(fileData) {
        const session = this.driver.session({ database: this.database });
        try {
            await session.run(`
                MERGE (f:File {id: $id})
                SET f += {
                    path: $path,
                    name: $name,
                    language: $language,
                    last_modified: datetime($last_modified),
                    git_hash: $git_hash,
                    embedding: $embedding
                }
            `, fileData);
            console.error(`✅ Upserted File: ${fileData.name}`);
        } finally {
            await session.close();
        }
    }

    async upsertFunction(funcData) {
        const session = this.driver.session({ database: this.database });
        try {
            await session.run(`
                MERGE (f:Function {id: $id})
                SET f += {
                    name: $name,
                    signature: $signature,
                    docstring: $docstring,
                    start_line: toInteger($start_line),
                    end_line: toInteger($end_line),
                    embedding: $embedding
                }
            `, funcData);
            console.error(`✅ Upserted Function: ${funcData.name}`);
        } finally {
            await session.close();
        }
    }

    async upsertClass(classData) {
        const session = this.driver.session({ database: this.database });
        try {
            await session.run(`
                MERGE (c:Class {id: $id})
                SET c += {
                    name: $name,
                    docstring: $docstring,
                    embedding: $embedding
                }
            `, classData);
            console.error(`✅ Upserted Class: ${classData.name}`);
        } finally {
            await session.close();
        }
    }

    async upsertServer(serverData) {
        const session = this.driver.session({ database: this.database });
        try {
            await session.run(`
                MERGE (s:Server {id: $id})
                SET s += {
                    name: $name,
                    type: $type,
                    port: toInteger($port),
                    technology: $technology,
                    description: $description,
                    embedding: $embedding
                }
            `, serverData);
            console.error(`✅ Upserted Server: ${serverData.name}`);
        } finally {
            await session.close();
        }
    }

    async upsertSystem(systemData) {
        const session = this.driver.session({ database: this.database });
        try {
            await session.run(`
                MERGE (s:System {id: $id})
                SET s += {
                    name: $name,
                    description: $description,
                    embedding: $embedding
                }
            `, systemData);
            console.error(`✅ Upserted System: ${systemData.name}`);
        } finally {
            await session.close();
        }
    }

    async upsertDatabase(dbData) {
        const session = this.driver.session({ database: this.database });
        try {
            await session.run(`
                MERGE (d:Database {id: $id})
                SET d += {
                    name: $name,
                    type: $type,
                    technology: $technology,
                    description: $description,
                    embedding: $embedding
                }
            `, dbData);
            console.error(`✅ Upserted Database: ${dbData.name}`);
        } finally {
            await session.close();
        }
    }

    async upsertModule(moduleData) {
        const session = this.driver.session({ database: this.database });
        try {
            await session.run(`
                MERGE (m:Module {id: $id})
                SET m += {
                    name: $name,
                    description: $description,
                    embedding: $embedding
                }
            `, moduleData);
            console.error(`✅ Upserted Module: ${moduleData.name}`);
        } finally {
            await session.close();
        }
    }

    async upsertMemory(memoryData) {
        const session = this.driver.session({ database: this.database });
        try {
            await session.run(`
                MERGE (m:Memory {id: $id})
                SET m += {
                    text: $text,
                    timestamp: datetime(),
                    metadata: $metadata,
                    embedding: $embedding
                }
            `, {
                ...memoryData,
                metadata: JSON.stringify(memoryData.metadata || {})
            });
            console.error(`✅ Upserted Memory: ${memoryData.id}`);
        } finally {
            await session.close();
        }
    }

    async upsertAPIEndpoint(apiData) {
        const session = this.driver.session({ database: this.database });
        try {
            await session.run(`
                MERGE (a:APIEndpoint {id: $id})
                SET a += {
                    method: $method,
                    route: $route,
                    handler: $handler
                }
            `, apiData);
            console.error(`✅ Upserted API Endpoint: ${apiData.method} ${apiData.route}`);
        } finally {
            await session.close();
        }
    }

    // ==================== RELATIONSHIPS ====================

    async createRelation(fromId, toId, relationType) {
        const session = this.driver.session({ database: this.database });
        try {
            await session.run(`
                MATCH (a {id: $fromId}), (b {id: $toId})
                MERGE (a)-[r:${relationType}]->(b)
            `, { fromId, toId });
        } finally {
            await session.close();
        }
    }

    async addDefinesRelation(fileId, childId) {
        await this.createRelation(fileId, childId, 'DEFINES');
    }

    async addHasMethodRelation(classId, functionId) {
        await this.createRelation(classId, functionId, 'HAS_METHOD');
    }

    async addCallsRelation(callerId, calleeId) {
        await this.createRelation(callerId, calleeId, 'CALLS');
    }

    async addImportsRelation(fileId, importedFileId) {
        await this.createRelation(fileId, importedFileId, 'IMPORTS');
    }

    async addHandledByRelation(endpointId, functionId) {
        await this.createRelation(endpointId, functionId, 'HANDLED_BY');
    }

    // ==================== SEARCH ====================

    async findSimilarMemory(embedding, threshold = 0.9) {
        const session = this.driver.session({ database: this.database });
        try {
            const result = await session.run(`
                CALL db.index.vector.queryNodes('memory_embedding_index', 1, $embedding)
                YIELD node, score
                WHERE score >= $threshold
                RETURN node.id as id, node.text as text, score
            `, { embedding, threshold });

            if (result.records.length > 0) {
                const rec = result.records[0];
                return {
                    id: rec.get('id'),
                    text: rec.get('text'),
                    score: rec.get('score')
                };
            }
            return null;
        } finally {
            await session.close();
        }
    }

    async searchAll(queryEmbedding, limit = 5) {
        const session = this.driver.session({ database: this.database });
        try {
            const result = await session.run(`
                CALL {
                    CALL db.index.vector.queryNodes('function_embedding_index', $limit, $embedding) YIELD node, score RETURN node, score, 'Function' as label
                    UNION
                    CALL db.index.vector.queryNodes('class_embedding_index', $limit, $embedding) YIELD node, score RETURN node, score, 'Class' as label
                    UNION
                    CALL db.index.vector.queryNodes('file_embedding_index', $limit, $embedding) YIELD node, score RETURN node, score, 'File' as label
                    UNION
                    CALL db.index.vector.queryNodes('server_embedding_index', $limit, $embedding) YIELD node, score RETURN node, score, 'Server' as label
                    UNION
                    CALL db.index.vector.queryNodes('system_embedding_index', $limit, $embedding) YIELD node, score RETURN node, score, 'System' as label
                    UNION
                    CALL db.index.vector.queryNodes('database_embedding_index', $limit, $embedding) YIELD node, score RETURN node, score, 'Database' as label
                    UNION
                    CALL db.index.vector.queryNodes('module_embedding_index', $limit, $embedding) YIELD node, score RETURN node, score, 'Module' as label
                    UNION
                    CALL db.index.vector.queryNodes('memory_embedding_index', $limit, $embedding) YIELD node, score RETURN node, score, 'Memory' as label
                }
                RETURN node, score, label
                ORDER BY score DESC
                LIMIT $limit
            `, { limit: neo4j.int(limit), embedding: queryEmbedding });

            return result.records.map(r => {
                const node = r.get('node');
                const props = node.properties;
                delete props.embedding;
                return {
                    id: props.id,
                    label: r.get('label'),
                    score: r.get('score'),
                    data: props
                };
            });
        } finally {
            await session.close();
        }
    }

    async deleteNode(id) {
        const session = this.driver.session({ database: this.database });
        try {
            await session.run(`
                MATCH (n {id: $id})
                DETACH DELETE n
            `, { id });
            console.error(`✅ Deleted Node: ${id}`);
        } finally {
            await session.close();
        }
    }

    async searchFunctions(queryEmbedding, limit = 5) {
        const session = this.driver.session({ database: this.database });
        try {
            const result = await session.run(`
                CALL db.index.vector.queryNodes('function_embedding_index', $limit, $embedding)
                YIELD node, score
                RETURN node.name as name, node.signature as signature, node.docstring as docstring, score
            `, { limit: neo4j.int(limit), embedding: queryEmbedding });

            return result.records.map(r => ({
                name: r.get('name'),
                signature: r.get('signature'),
                docstring: r.get('docstring'),
                score: r.get('score')
            }));
        } finally {
            await session.close();
        }
    }

    async close() {
        await this.driver.close();
    }
}

export const Neo4jService = new Neo4jServiceClass();
