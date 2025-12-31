import path from 'path';
import { v4 as uuidv4 } from 'uuid';

let ort = null;
let tokenizer = null;

/**
 * Embedding Service using BGE-M3 model
 * Generates embeddings via ONNX Runtime
 */
class EmbeddingServiceClass {
    constructor() {
        this.session = null;
        this.tokenizer = null;
        this.isInitialized = false;
        this.modelPath = process.env.EMBEDDING_MODEL_PATH || 'C:/Users/xdev/Documents/quran/onnx-bge-m3';
        this.tokenizerName = process.env.EMBEDDING_TOKENIZER || 'BAAI/bge-m3';
        this.vectorDimension = parseInt(process.env.EMBEDDING_DIMENSION) || 1024;
    }

    async initialize() {
        if (this.isInitialized) return;

        try {
            console.error('🔄 Initializing embedding service...');

            // Load ONNX runtime
            if (!ort) {
                const ortModule = await import('onnxruntime-node');
                ort = ortModule.default || ortModule;
            }

            const modelFile = path.join(this.modelPath, 'model.onnx');
            this.session = await ort.InferenceSession.create(modelFile, {
                executionProviders: ['cpu']
            });
            console.error('✅ BGE-M3 model loaded');

            // Load tokenizer from @xenova/transformers
            if (!tokenizer) {
                const { AutoTokenizer } = await import('@xenova/transformers');
                tokenizer = await AutoTokenizer.from_pretrained(this.tokenizerName);
            }
            this.tokenizer = tokenizer;
            console.error('✅ Tokenizer loaded');

            this.isInitialized = true;
            console.error(`🎉 Embedding service ready (dim: ${this.vectorDimension})`);
        } catch (error) {
            console.error('❌ Embedding service init failed:', error);
            throw error;
        }
    }

    averagePooling(lastHiddenState, attentionMask) {
        const batchSize = lastHiddenState.dims[0];
        const seqLength = lastHiddenState.dims[1];
        const hiddenSize = lastHiddenState.dims[2];
        const result = [];

        for (let b = 0; b < batchSize; b++) {
            const pooled = new Array(hiddenSize).fill(0);
            let tokenCount = 0;

            for (let s = 0; s < seqLength; s++) {
                const maskValue = attentionMask.data[b * seqLength + s];
                if (maskValue !== 0) {
                    tokenCount++;
                    for (let h = 0; h < hiddenSize; h++) {
                        pooled[h] += lastHiddenState.data[b * seqLength * hiddenSize + s * hiddenSize + h];
                    }
                }
            }

            if (tokenCount > 0) {
                for (let h = 0; h < hiddenSize; h++) {
                    pooled[h] /= tokenCount;
                }
            }
            result.push(pooled);
        }
        return result;
    }

    l2Normalize(vector) {
        const norm = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
        return norm === 0 ? vector : vector.map(val => val / norm);
    }

    async generateEmbedding(text) {
        if (!this.isInitialized) await this.initialize();

        const inputs = await this.tokenizer(text, {
            padding: true,
            truncation: true,
            max_length: 512,
            return_tensors: 'pt'
        });

        const inputIds = new ort.Tensor('int64',
            BigInt64Array.from(inputs.input_ids.data.map(x => BigInt(x))),
            inputs.input_ids.dims
        );

        const attentionMask = new ort.Tensor('int64',
            BigInt64Array.from(inputs.attention_mask.data.map(x => BigInt(x))),
            inputs.attention_mask.dims
        );

        const tokenTypeIds = new ort.Tensor('int64',
            new BigInt64Array(inputs.input_ids.data.length).fill(0n),
            inputs.input_ids.dims
        );

        const output = await this.session.run({
            input_ids: inputIds,
            attention_mask: attentionMask,
            token_type_ids: tokenTypeIds
        });

        const lastHiddenState = output.last_hidden_state;
        const pooled = this.averagePooling(lastHiddenState, inputs.attention_mask);
        return this.l2Normalize(pooled[0]);
    }
}

export const EmbeddingService = new EmbeddingServiceClass();
