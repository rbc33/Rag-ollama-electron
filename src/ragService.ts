import { Ollama } from '@langchain/ollama';
import { OllamaEmbeddings } from '@langchain/ollama';
import { MemoryVectorStore } from '@langchain/classic/vectorstores/memory';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { RetrievalQAChain } from '@langchain/classic/chains';
import * as pdfjs from 'pdfjs-dist';
import * as mammoth from 'mammoth';
import { VectorStoreRetriever } from '@langchain/core/vectorstores';

// Configurar el worker de PDF.js explícitamente
// Usamos un CDN para asegurar que el worker esté disponible en el navegador
pdfjs.GlobalWorkerOptions.workerSrc =
  'https://unpkg.com/pdfjs-dist@' + pdfjs.version + '/build/pdf.worker.min.mjs';

class RAGService {
  private vectorStore: MemoryVectorStore | null = null;
  private chain: RetrievalQAChain | null = null;
  private retriever: VectorStoreRetriever<MemoryVectorStore> | null = null;
  private embeddingModel: string;
  private llmModel: string;
  private baseUrl: string = 'http://localhost:11434';
  private k: number = 4;
  private searchtype: 'mmr' | 'similarity' = 'similarity';

  constructor(
    embeddingModel: string = 'nomic-embed-text',
    llmModel: string = 'llama2'
  ) {
    this.embeddingModel = embeddingModel;
    this.llmModel = llmModel;
  }

  getK(): number {
    return this.k;
  }
  setK(k: number): void {
    this.k = k;
  }
  getSearchType(): string {
    return this.searchtype;
  }
  setSearchType(searchtype: 'mmr' | 'similarity'): void {
    this.searchtype = searchtype;
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  setBaseUrl(baseUrl: string): void {
    this.baseUrl = baseUrl;
  }

  private async extractTextFromPDF(file: File): Promise<string> {
    const buffer = await file.arrayBuffer();
    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(buffer),
      useSystemFonts: true,
    });

    const pdfDocument = await loadingTask.promise;
    let fullText = '';

    for (let i = 1; i <= pdfDocument.numPages; i++) {
      const page = await pdfDocument.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map((item: any) => item.str).join(' ');
      fullText += pageText + '\n\n';
    }

    return fullText;
  }

  async loadDocument(file: File): Promise<void> {
    let docs: any[] = [];
    let text = '';

    if (file.type === 'application/pdf') {
      text = await this.extractTextFromPDF(file);
    } else if (
      file.type ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ) {
      const buffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({
        buffer: Buffer.from(buffer),
      });
      text = result.value;
    } else if (file.type === 'text/plain') {
      text = await file.text();
    } else {
      throw new Error('Unsupported file type');
    }

    if (docs.length === 0 && text) {
      // Split text into chunks if not already done (e.g. for non-PDFs)
      const textSplitter = new RecursiveCharacterTextSplitter({
        chunkSize: 1000,
        chunkOverlap: 200,
      });
      docs = await textSplitter.createDocuments([text]);
    } else if (docs.length > 0) {
      // If docs were loaded (PDF), we might still want to split them if pages are large
      const textSplitter = new RecursiveCharacterTextSplitter({
        chunkSize: 1000,
        chunkOverlap: 200,
      });
      docs = await textSplitter.splitDocuments(docs);
    }

    await this.initializeChain(docs);
  }

  async loadUrl(url: string): Promise<void> {
    let text = '';
    try {
      let responseText = '';
      if (window.electronAPI?.fetch) {
        const result = await window.electronAPI.fetch(url);
        if (!result.ok) {
          throw new Error(
            result.error || `HTTP error! status: ${result.status}`
          );
        }
        // Assuming the data is the HTML string
        responseText =
          typeof result.data === 'string'
            ? result.data
            : JSON.stringify(result.data);
      } else {
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        responseText = await response.text();
      }

      // Parse HTML to extract text
      const parser = new DOMParser();
      const doc = parser.parseFromString(responseText, 'text/html');

      // Basic cleanup: remove scripts and styles
      const scripts = doc.querySelectorAll('script, style');
      scripts.forEach(script => script.remove());

      text = doc.body.innerText || doc.body.textContent || '';
      // clean up extra whitespace
      text = text.replace(/\s+/g, ' ').trim();
    } catch (error) {
      console.error('Failed to load URL:', error);
      throw error;
    }

    if (!text) {
      throw new Error('No content found at the URL');
    }

    const textSplitter = new RecursiveCharacterTextSplitter({
      chunkSize: 1000,
      chunkOverlap: 200,
    });
    const docs = await textSplitter.createDocuments([text]);

    await this.initializeChain(docs);
  }

  private async initializeChain(docs: any[]): Promise<void> {
    // Create embeddings
    const embeddings = new OllamaEmbeddings({
      model: this.embeddingModel,
      baseUrl: this.baseUrl,
    });

    // Create vector store
    this.vectorStore = await MemoryVectorStore.fromDocuments(docs, embeddings);

    // Create chain
    const model = new Ollama({
      model: this.llmModel,
      baseUrl: this.baseUrl,
    });
    this.retriever = this.vectorStore.asRetriever({
      searchType: this.searchtype,
      k: this.k,
      verbose: true,
    });

    this.chain = RetrievalQAChain.fromLLM(model, this.retriever);
    console.log('Chain initialized with retriever:', this.retriever);
  }

  async query(question: string): Promise<string> {
    if (!this.chain) {
      throw new Error('No document loaded');
    }

    const result = await this.chain.invoke({
      query: question,
    });

    return result.text;
  }

  isReady(): boolean {
    return this.chain !== null;
  }

  reset(): void {
    this.vectorStore = null;
    this.chain = null;
    this.retriever = null;
  }

  updateModels(embeddingModel: string, llmModel: string): void {
    this.embeddingModel = embeddingModel;
    this.llmModel = llmModel;
  }

  async getAvailableModels(): Promise<{
    embeddings: string[];
    llms: string[];
  }> {
    try {
      console.log('Fetching models from:', `${this.baseUrl}/api/tags`);
      const url = `${this.baseUrl}/api/tags`;
      let data;

      if (window.electronAPI?.fetch) {
        const result = await window.electronAPI.fetch(url);
        if (!result.ok) {
          throw new Error(
            result.error || `HTTP error! status: ${result.status}`
          );
        }
        data = result.data;
      } else {
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        data = await response.json();
      }

      const models = data.models || [];

      // Categorize models (this is a simple heuristic)
      const embeddings: string[] = [];
      const llms: string[] = [];

      models.forEach((model: any) => {
        const name = model.name;
        if (
          name.includes('embed') ||
          name.includes('nomic') ||
          name.includes('text-embedding')
        ) {
          embeddings.push(name);
        } else {
          llms.push(name);
        }
      });

      console.log('Models fetched successfully:', { embeddings, llms });
      return { embeddings, llms };
    } catch (error) {
      console.error('Failed to fetch models from', this.baseUrl, ':', error);
      return { embeddings: ['nomic-embed-text'], llms: ['llama2'] };
    }
  }
}

export const ragService = new RAGService();
