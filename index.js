import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
    CallToolRequestSchema,
    ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { Neo4jService } from "./neo4j.service.js";
import { EmbeddingService } from "./embedding.service.js";
import { v4 as uuidv4 } from 'uuid';
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

// Define Tools
const TOOLS = {
    SEARCH_CODEBASE: "search_codebase",
    UPSERT_FILE: "upsert_file",
    UPSERT_FUNCTION: "upsert_function",
    UPSERT_CLASS: "upsert_class",
    UPSERT_SERVER: "upsert_server",
    UPSERT_SYSTEM: "upsert_system",
    UPSERT_DATABASE: "upsert_database",
    UPSERT_MODULE: "upsert_module",
    UPSERT_MEMORY: "upsert_memory",
    DELETE_NODE: "delete_node",
    ADD_RELATION: "add_relation",
};

class GraphRAGServer {
    constructor() {
        this.server = new Server(
            {
                name: "eldaleel-graphrag",
                version: "1.0.0",
            },
            {
                capabilities: {
                    tools: {},
                },
            }
        );

        this.setupHandlers();

        // Error handling
        this.server.onerror = (error) => console.error("[MCP Error]", error);
        process.on('SIGINT', async () => {
            await this.cleanup();
            process.exit(0);
        });
    }

    setupHandlers() {
        this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
            tools: [
                {
                    name: TOOLS.SEARCH_CODEBASE,
                    description: "Semantic search across the entire project (Files, Functions, Classes, Servers, Systems, Databases, Modules, Memories).",
                    inputSchema: {
                        type: "object",
                        properties: {
                            query: { type: "string", description: "Natural language query" },
                            limit: { type: "number", description: "Max results (default 5)" },
                        },
                        required: ["query"],
                    },
                },
                {
                    name: TOOLS.UPSERT_FILE,
                    description: "Upsert a File node. Automatically generates embedding from path/name.",
                    inputSchema: {
                        type: "object",
                        properties: {
                            path: { type: "string" },
                            name: { type: "string" },
                            language: { type: "string" },
                            last_modified: { type: "string" },
                            git_hash: { type: "string" },
                        },
                        required: ["path", "name"],
                    },
                },
                {
                    name: TOOLS.UPSERT_FUNCTION,
                    description: "Upsert a Function node. Automatically generates embedding.",
                    inputSchema: {
                        type: "object",
                        properties: {
                            name: { type: "string" },
                            signature: { type: "string" },
                            docstring: { type: "string" },
                            start_line: { type: "number" },
                            end_line: { type: "number" },
                            file_id: { type: "string", description: "Optional: Link to File ID via DEFINES relation" },
                        },
                        required: ["name", "signature"],
                    },
                },
                {
                    name: TOOLS.UPSERT_SERVER,
                    description: "Add infrastructure context (e.g., 'Backend API', 'Frontend App').",
                    inputSchema: {
                        type: "object",
                        properties: {
                            name: { type: "string" },
                            type: { type: "string", description: "e.g., Web Server, Database, Worker" },
                            port: { type: "number" },
                            technology: { type: "string", description: "e.g., Node.js, Next.js, Python, Neo4j" },
                            description: { type: "string" },
                        },
                        required: ["name", "technology"],
                    },
                },
                {
                    name: TOOLS.UPSERT_SYSTEM,
                    description: "Add high-level system components (e.g., 'Eldaleel Platform').",
                    inputSchema: {
                        type: "object",
                        properties: {
                            name: { type: "string" },
                            description: { type: "string" },
                        },
                        required: ["name"],
                    },
                },
                {
                    name: TOOLS.UPSERT_DATABASE,
                    description: "Add database context (e.g., 'Main PostgreSQL', 'Neo4j Graph').",
                    inputSchema: {
                        type: "object",
                        properties: {
                            name: { type: "string" },
                            type: { type: "string", description: "e.g., SQL, NoSQL, Graph, Vector" },
                            technology: { type: "string", description: "e.g., PostgreSQL, Neo4j, Redis, Pinecone" },
                            description: { type: "string" },
                        },
                        required: ["name", "technology"],
                    },
                },
                {
                    name: TOOLS.UPSERT_MODULE,
                    description: "Add higher-level code module (e.g., 'auth', 'billing', 'notifications').",
                    inputSchema: {
                        type: "object",
                        properties: {
                            name: { type: "string" },
                            description: { type: "string" },
                        },
                        required: ["name"],
                    },
                },
                {
                    name: TOOLS.UPSERT_MEMORY,
                    description: "Add or update a general semantic memory. Automatically performs deduplication by updating similar existing memories (threshold > 0.92).",
                    inputSchema: {
                        type: "object",
                        properties: {
                            text: { type: "string", description: "The content of the memory/observation." },
                            metadata: { type: "object", description: "Optional metadata." },
                        },
                        required: ["text"],
                    },
                },
                {
                    name: TOOLS.DELETE_NODE,
                    description: "Delete a node by its ID.",
                    inputSchema: {
                        type: "object",
                        properties: {
                            id: { type: "string", description: "UUID of the node to delete." },
                        },
                        required: ["id"],
                    },
                },
                {
                    name: TOOLS.ADD_RELATION,
                    description: "Connect nodes (DEFINES, CALLS, IMPORTS, HAS_METHOD, HANDLED_BY, PART_OF, RUNS_ON, USES_DATABASE, RELATED_TO).",
                    inputSchema: {
                        type: "object",
                        properties: {
                            fromId: { type: "string" },
                            toId: { type: "string" },
                            type: { type: "string", enum: ["DEFINES", "CALLS", "IMPORTS", "HAS_METHOD", "HANDLED_BY", "PART_OF", "RUNS_ON", "USES_DATABASE", "RELATED_TO"] },
                        },
                        required: ["fromId", "toId", "type"],
                    },
                },
            ],
        }));

        this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
            try {
                await this.ensureInitialized();

                switch (request.params.name) {
                    case TOOLS.SEARCH_CODEBASE: {
                        const { query, limit = 5 } = request.params.arguments;
                        const embedding = await EmbeddingService.generateEmbedding(query);
                        const results = await Neo4jService.searchAll(embedding, limit);
                        return {
                            content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
                        };
                    }

                    case TOOLS.UPSERT_FILE: {
                        const { path, name } = request.params.arguments;
                        const embedding = await EmbeddingService.generateEmbedding(`File: ${name} at ${path}`);
                        const fileData = { id: uuidv4(), ...request.params.arguments, embedding };
                        await Neo4jService.upsertFile(fileData);
                        return {
                            content: [{ type: "text", text: `Upserted File: ${fileData.name} (ID: ${fileData.id})` }],
                        };
                    }

                    case TOOLS.UPSERT_FUNCTION: {
                        const { file_id, ...funcProps } = request.params.arguments;
                        const docstring = funcProps.docstring || funcProps.name; // Fallback for embedding
                        const embedding = await EmbeddingService.generateEmbedding(docstring);

                        const funcData = {
                            id: uuidv4(),
                            ...funcProps,
                            embedding
                        };

                        await Neo4jService.upsertFunction(funcData);

                        if (file_id) {
                            await Neo4jService.addDefinesRelation(file_id, funcData.id);
                        }

                        return {
                            content: [{ type: "text", text: `Upserted Function: ${funcData.name} (ID: ${funcData.id})` }],
                        };
                    }

                    case TOOLS.UPSERT_SERVER: {
                        const { name, technology, description = "" } = request.params.arguments;
                        const embedding = await EmbeddingService.generateEmbedding(`${name} ${technology} ${description}`);
                        const serverData = { id: uuidv4(), ...request.params.arguments, embedding };
                        await Neo4jService.upsertServer(serverData);
                        return {
                            content: [{ type: "text", text: `Upserted Server: ${serverData.name} (ID: ${serverData.id})` }],
                        };
                    }

                    case TOOLS.UPSERT_SYSTEM: {
                        const { name, description = "" } = request.params.arguments;
                        const embedding = await EmbeddingService.generateEmbedding(`${name} ${description}`);
                        const systemData = { id: uuidv4(), ...request.params.arguments, embedding };
                        await Neo4jService.upsertSystem(systemData);
                        return {
                            content: [{ type: "text", text: `Upserted System: ${systemData.name} (ID: ${systemData.id})` }],
                        };
                    }

                    case TOOLS.UPSERT_DATABASE: {
                        const { name, technology, description = "" } = request.params.arguments;
                        const embedding = await EmbeddingService.generateEmbedding(`${name} ${technology} ${description}`);
                        const dbData = { id: uuidv4(), ...request.params.arguments, embedding };
                        await Neo4jService.upsertDatabase(dbData);
                        return {
                            content: [{ type: "text", text: `Upserted Database: ${dbData.name} (ID: ${dbData.id})` }],
                        };
                    }

                    case TOOLS.UPSERT_MODULE: {
                        const { name, description = "" } = request.params.arguments;
                        const embedding = await EmbeddingService.generateEmbedding(`${name} ${description}`);
                        const moduleData = { id: uuidv4(), ...request.params.arguments, embedding };
                        await Neo4jService.upsertModule(moduleData);
                        return {
                            content: [{ type: "text", text: `Upserted Module: ${moduleData.name} (ID: ${moduleData.id})` }],
                        };
                    }

                    case TOOLS.UPSERT_MEMORY: {
                        const { text, metadata } = request.params.arguments;
                        const embedding = await EmbeddingService.generateEmbedding(text);

                        // Semantic Deduplication Check
                        const existing = await Neo4jService.findSimilarMemory(embedding, 0.92);

                        let id;
                        let action;
                        if (existing) {
                            id = existing.id;
                            action = `Updated existing memory (Similarity: ${existing.score.toFixed(4)})`;
                        } else {
                            id = uuidv4();
                            action = `Created new memory`;
                        }

                        await Neo4jService.upsertMemory({ id, text, embedding, metadata });
                        return {
                            content: [{ type: "text", text: `${action}. ID: ${id}` }],
                        };
                    }

                    case TOOLS.DELETE_NODE: {
                        const { id } = request.params.arguments;
                        await Neo4jService.deleteNode(id);
                        return {
                            content: [{ type: "text", text: `Success: Node ${id} has been detached and deleted.` }],
                        };
                    }

                    case TOOLS.ADD_RELATION: {
                        const { fromId, toId, type } = request.params.arguments;
                        await Neo4jService.createRelation(fromId, toId, type);
                        return {
                            content: [{ type: "text", text: `Created relation: (${fromId}) -[:${type}]-> (${toId})` }],
                        };
                    }

                    default:
                        throw new Error("Unknown tool");
                }
            } catch (error) {
                return {
                    content: [{ type: "text", text: `Error: ${error.message}` }],
                    isError: true,
                };
            }
        });
    }

    async ensureInitialized() {
        if (!this.initialized) {
            await EmbeddingService.initialize();
            // Schema should be initialized once, maybe check or just init.
            // Ideally this is done by a migration script, but for now we can lazy init.
            await Neo4jService.initSchema();
            this.initialized = true;
        }
    }

    async run() {
        const transport = new StdioServerTransport();
        await this.server.connect(transport);
        console.error("GraphRAG MCP Server running on stdio");
    }

    async cleanup() {
        await Neo4jService.close();
    }
}

const server = new GraphRAGServer();
server.run().catch(console.error);
