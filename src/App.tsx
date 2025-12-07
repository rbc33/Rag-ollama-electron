import React, { useState, useEffect } from 'react';
import './App.css';
import { ragService } from './ragService';

function App() {
  const [file, setFile] = useState<File | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [embeddingModel, setEmbeddingModel] = useState('nomic-embed-text');
  const [llmModel, setLlmModel] = useState('llama2');
  const [availableModels, setAvailableModels] = useState<{ embeddings: string[], llms: string[] }>({ embeddings: [], llms: [] });
  const [loadingModels, setLoadingModels] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem('darkMode');
    return saved ? JSON.parse(saved) : false;
  });
  const [chatHistory, setChatHistory] = useState<Array<{question: string, answer: string, timestamp: Date}>>(() => {
    const saved = localStorage.getItem('chatHistory');
    return saved ? JSON.parse(saved).map((item: any) => ({...item, timestamp: new Date(item.timestamp)})) : [];
  });

  const loadModels = async () => {
    setLoadingModels(true);
    try {
      const models = await ragService.getAvailableModels();
      setAvailableModels(models);

      // Set default models if available
      if (models.embeddings.length > 0 && !models.embeddings.includes(embeddingModel)) {
        setEmbeddingModel(models.embeddings[0]);
      }
      if (models.llms.length > 0 && !models.llms.includes(llmModel)) {
        setLlmModel(models.llms[0]);
      }
    } finally {
      setLoadingModels(false);
    }
  };

  useEffect(() => {
    loadModels();
  }, []);

  useEffect(() => {
    ragService.updateModels(embeddingModel, llmModel);
  }, [embeddingModel, llmModel]);

  useEffect(() => {
    localStorage.setItem('darkMode', JSON.stringify(isDarkMode));
    // Aplicar la clase dark al body para que las variables CSS globales funcionen
    if (isDarkMode) {
      document.body.classList.add('dark');
    } else {
      document.body.classList.remove('dark');
    }
  }, [isDarkMode]);

  useEffect(() => {
    localStorage.setItem('chatHistory', JSON.stringify(chatHistory));
  }, [chatHistory]);



  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
    }
  };

  const addToHistory = (question: string, answer: string) => {
    const newEntry = { question, answer, timestamp: new Date() };
    setChatHistory(prev => [...prev, newEntry]);
  };



  const handleQuery = async () => {
    if (!query.trim()) return;

    setLoading(true);
    try {
      let result: string;

      if (file) {
        // Usar RAG si hay archivo cargado
        if (!ragService.isReady()) {
          await ragService.loadDocument(file);
        }
        result = await ragService.query(query);
      } else {
        // Usar Ollama directamente sin RAG, manteniendo el contexto de la conversación
        const conversationContext = chatHistory
          .slice(-5) // Mantener solo las últimas 5 interacciones para no sobrecargar
          .map(entry => `Human: ${entry.question}\nAssistant: ${entry.answer}`)
          .join('\n\n');

        const fullPrompt = conversationContext
          ? `${conversationContext}\n\nHuman: ${query}\nAssistant:`
          : query;

        const ollamaResponse = await fetch('http://localhost:11434/api/generate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: llmModel,
            prompt: fullPrompt,
            stream: false,
          }),
        });

        if (!ollamaResponse.ok) {
          throw new Error('Failed to get response from Ollama');
        }

        const data = await ollamaResponse.json();
        result = data.response;
      }

      addToHistory(query, result);
    } catch (error) {
      const errorMessage = `Error: ${error instanceof Error ? error.message : 'Unknown error'}`;
      addToHistory(query, errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const toggleDarkMode = () => {
    setIsDarkMode(!isDarkMode);
  };

  return (
    <div className="App">
      <div className="header">
        <h1>RAG Chat</h1>
        <button className="theme-toggle" onClick={toggleDarkMode} title={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}>
          {isDarkMode ? '☀️' : '🌙'}
        </button>
      </div>

      <div className="chat-container">
        <div className="chat-messages">
          {chatHistory.length === 0 ? (
            <div className="welcome-message">
              <h2>Welcome to RAG Chat! 🤖</h2>
              <p>Upload a document or start chatting directly with Ollama models.</p>
              <div className="features">
                <div className="feature">
                  <span className="icon">📄</span>
                  <span>Document Q&A</span>
                </div>
                <div className="feature">
                  <span className="icon">💬</span>
                  <span>Direct Chat</span>
                </div>
                <div className="feature">
                  <span className="icon">🧠</span>
                  <span>Context Memory</span>
                </div>
              </div>
            </div>
          ) : (
            chatHistory.map((entry, index) => (
              <div key={index} className="message-group">
                <div className="message user-message">
                  <div className="message-avatar">👤</div>
                  <div className="message-content">
                    <div className="message-text">{entry.question}</div>
                  </div>
                </div>
                <div className="message assistant-message">
                  <div className="message-avatar">🤖</div>
                  <div className="message-content">
                    <div className="message-text">{entry.answer}</div>
                    <div className="message-time">{entry.timestamp.toLocaleTimeString()}</div>
                  </div>
                </div>
              </div>
            ))
          )}
          {loading && (
            <div className="message assistant-message loading">
              <div className="message-avatar">🤖</div>
              <div className="message-content">
                <div className="typing-indicator">
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="chat-input-container">
          <div className="chat-input-wrapper">
            <div className="input-toolbar">
              <div className="toolbar-left">
                <button
                  className="attachment-btn"
                  onClick={() => document.getElementById('file-input')?.click()}
                  title="Attach document"
                >
                  📎
                </button>
                <input
                  id="file-input"
                  type="file"
                  onChange={handleFileUpload}
                  accept=".pdf,.txt,.docx"
                  style={{ display: 'none' }}
                />
                {file && (
                  <div className="file-indicator">
                    <span className="file-name">{file.name}</span>
                    <button
                      className="remove-file"
                      onClick={() => setFile(null)}
                      title="Remove file"
                    >
                      ×
                    </button>
                  </div>
                )}
              </div>

              <div className="toolbar-center">
                <div className="model-selectors">
                  <div className="model-selector-group">
                    <label className="model-label">Embedding:</label>
                    <select
                      value={embeddingModel}
                      onChange={(e) => setEmbeddingModel(e.target.value)}
                      className="model-select"
                    >
                      {availableModels.embeddings.map(model => (
                        <option key={model} value={model}>{model}</option>
                      ))}
                    </select>
                  </div>
                  <div className="model-selector-group">
                    <label className="model-label">LLM:</label>
                    <select
                      value={llmModel}
                      onChange={(e) => setLlmModel(e.target.value)}
                      className="model-select"
                    >
                      {availableModels.llms.map(model => (
                        <option key={model} value={model}>{model}</option>
                      ))}
                    </select>
                  </div>
                  <button
                    onClick={loadModels}
                    disabled={loadingModels}
                    className="refresh-models-btn"
                    title="Refresh models"
                  >
                    {loadingModels ? '⟳' : '🔄'}
                  </button>
                </div>
              </div>

              <div className="toolbar-right">
                {/* Espacio para futuras opciones */}
              </div>
            </div>

            <div className="input-main">
              <textarea
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={file ? "Ask about the document..." : "Ask me anything..."}
                className="chat-input"
                rows={3}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleQuery();
                  }
                }}
              />

              <button
                onClick={handleQuery}
                disabled={!query.trim() || loading}
                className="send-btn"
              >
                {loading ? '⏳' : '📤'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;