import { Ollama } from '@langchain/ollama';
import { OllamaEmbeddings } from '@langchain/ollama';
import { MemoryVectorStore } from '@langchain/classic/vectorstores/memory';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { RetrievalQAChain } from '@langchain/classic/chains';
import { PDFParse } from 'pdf-parse';
import * as mammoth from 'mammoth';

class RAGService {
  private vectorStore: MemoryVectorStore | null = null;
  private chain: RetrievalQAChain | null = null;
  private embeddingModel: string;
  private llmModel: string;

  constructor(embeddingModel: string = 'nomic-embed-text', llmModel: string = 'llama2') {
    this.embeddingModel = embeddingModel;
    this.llmModel = llmModel;
  }

  async loadDocument(file: File): Promise<void> {
    let text = '';

    if (file.type === 'application/pdf') {
      const buffer = await file.arrayBuffer();
      const parser = new PDFParse(Buffer.from(buffer));
      const data = await parser.getText();
      text = data.text;
    } else if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      const buffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ buffer: Buffer.from(buffer) });
      text = result.value;
    } else if (file.type === 'text/plain') {
      text = await file.text();
    } else {
      throw new Error('Unsupported file type');
    }

    // Split text into chunks
    const textSplitter = new RecursiveCharacterTextSplitter({
      chunkSize: 1000,
      chunkOverlap: 200,
    });
    const docs = await textSplitter.createDocuments([text]);

    // Create embeddings
    const embeddings = new OllamaEmbeddings({
      model: this.embeddingModel,
      baseUrl: 'http://localhost:11434', // default Ollama URL
    });

    // Create vector store
    this.vectorStore = await MemoryVectorStore.fromDocuments(docs, embeddings);

    // Create chain
    const model = new Ollama({
      model: this.llmModel,
      baseUrl: 'http://localhost:11434',
    });

    this.chain = RetrievalQAChain.fromLLM(model, this.vectorStore.asRetriever());
  }

  async query(question: string): Promise<string> {
    if (!this.chain) {
      throw new Error('No document loaded');
    }

    const result = await this.chain.call({
      query: question,
    });

    return result.text;
  }

  isReady(): boolean {
    return this.chain !== null;
  }

  updateModels(embeddingModel: string, llmModel: string): void {
    this.embeddingModel = embeddingModel;
    this.llmModel = llmModel;
  }

  async getAvailableModels(): Promise<{ embeddings: string[], llms: string[] }> {
    try {
      const response = await fetch('http://localhost:11434/api/tags');
      const data = await response.json();
      const models = data.models || [];

      // Categorize models (this is a simple heuristic)
      const embeddings: string[] = [];
      const llms: string[] = [];

      models.forEach((model: any) => {
        const name = model.name;
        if (name.includes('embed') || name.includes('nomic') || name.includes('text-embedding')) {
          embeddings.push(name);
        } else {
          llms.push(name);
        }
      });

      return { embeddings, llms };
    } catch (error) {
      console.error('Failed to fetch models:', error);
      return { embeddings: ['nomic-embed-text'], llms: ['llama2'] };
    }
  }
}

export const ragService = new RAGService();