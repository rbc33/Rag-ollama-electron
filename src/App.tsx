import React, { useEffect, useState } from 'react';
import Modal from 'react-modal';
import Chat from './components/Chat';
import Settings from './components/Settings';
import ToggleTheme from './components/ToggleTheme';
import { ragService } from './ragService';

Modal.setAppElement('#root');

function App() {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [isUrlModalOpen, setIsUrlModalOpen] = useState(false);
  const [urlInput, setUrlInput] = useState('');

  const [promt, setPromt] = useState('');
  const [loading, setLoading] = useState(false);
  const [embeddingModel, setEmbeddingModel] = useState('nomic-embed-text');
  const [llmModel, setLlmModel] = useState('llama2');
  const [availableModels, setAvailableModels] = useState<{
    embeddings: string[];
    llms: string[];
  }>({ embeddings: [], llms: [] });
  const [historySize, setHistorySize] = useState(5);
  const [loadingModels, setLoadingModels] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem('darkMode');
    return saved ? JSON.parse(saved) : false;
  });
  const [chatHistory, setChatHistory] = useState<
    Array<{ question: string; answer: string; timestamp: Date }>
  >(() => {
    const saved = localStorage.getItem('chatHistory');
    return saved
      ? JSON.parse(saved).map((item: any) => ({
          ...item,
          timestamp: new Date(item.timestamp),
        }))
      : [];
  });

  const loadModels = async () => {
    setLoadingModels(true);
    try {
      const models = await ragService.getAvailableModels();
      setAvailableModels(models);

      // Set default models if available
      if (
        models.embeddings.length > 0 &&
        !models.embeddings.includes(embeddingModel)
      ) {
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
    // Aplicar la clase dark al html para que Tailwind funcione correctamente
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  useEffect(() => {
    localStorage.setItem('chatHistory', JSON.stringify(chatHistory));
  }, [chatHistory]);

  useEffect(() => {
    const handleBeforeUnload = () => {
      handleStop();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setUrl(null);
      ragService.reset();
    }
  };

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (urlInput.trim()) {
      setUrl(urlInput.trim());
      setFile(null);
      ragService.reset();
      setIsUrlModalOpen(false);
      setUrlInput('');
    }
  };

  const abortControllerRef = React.useRef<AbortController | null>(null);

  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setLoading(false);

      // Explicitly mark the last message as stopped so it doesn't show as loading later
      setChatHistory(prev =>
        prev.map((entry, index) => {
          if (index === prev.length - 1 && !entry.answer) {
            return { ...entry, answer: 'Stopped by user.' };
          }
          return entry;
        })
      );
    }
  };

  const handleQuery = async () => {
    const currentQuery = promt;
    if (!currentQuery.trim()) return;

    setPromt('');
    setLoading(true);

    // Create new AbortController
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    // Add pending entry
    setChatHistory(prev => [
      ...prev,
      { question: currentQuery, answer: '', timestamp: new Date() },
    ]);

    try {
      let result: string;

      if (file || url) {
        // Usar RAG si hay archivo cargado
        if (!ragService.isReady()) {
          if (file) {
            await ragService.loadDocument(file);
          } else if (url) {
            await ragService.loadUrl(url);
          }
        }
        // Check abort after long operation
        if (controller.signal.aborted)
          throw new DOMException('Aborted', 'AbortError');

        // TODO: Pass signal to ragService if supported
        result = await ragService.query(currentQuery);
      } else {
        // Usar Ollama directamente sin RAG, manteniendo el contexto de la conversación
        const conversationContext = chatHistory
          .slice(-1 * historySize) // Mantener solo las últimas 5 interacciones para no sobrecargar
          .map(entry => `Human: ${entry.question}\nAssistant: ${entry.answer}`)
          .join('\n\n');

        const fullPrompt = conversationContext
          ? `${conversationContext}\n\nHuman: ${currentQuery}\nAssistant:`
          : currentQuery;

        const url = `${ragService.getBaseUrl()}/api/generate`;
        const options = {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: llmModel,
            prompt: fullPrompt,
            stream: false,
          }),
        };

        if (window.electronAPI?.fetch) {
          const response = await window.electronAPI.fetch(url, options);
          if (!response.ok) {
            throw new Error(
              response.error || 'Failed to get response from Ollama'
            );
          }
          result = response.data.response;
        } else {
          const ollamaResponse = await fetch(url, {
            ...options,
            signal: controller.signal,
          });
          if (!ollamaResponse.ok) {
            throw new Error('Failed to get response from Ollama');
          }
          const data = await ollamaResponse.json();
          result = data.response;
        }
      }

      // Check abort before updating state
      if (controller.signal.aborted) return;

      // Update the last entry with the answer
      setChatHistory(prev =>
        prev.map((entry, index) => {
          if (index === prev.length - 1) {
            return { ...entry, answer: result };
          }
          return entry;
        })
      );
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        // Request was aborted, do update history with "Stopped" message or just leave it
        setChatHistory(prev =>
          prev.map((entry, index) => {
            if (index === prev.length - 1 && !entry.answer) {
              return { ...entry, answer: 'Stopped by user.' };
            }
            return entry;
          })
        );
      } else {
        // Check if this error belongs to the current request
        if (abortControllerRef.current !== controller) return;

        const errorMessage = `Error: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`;
        setChatHistory(prev =>
          prev.map((entry, index) => {
            if (index === prev.length - 1) {
              return { ...entry, answer: errorMessage };
            }
            return entry;
          })
        );
      }
    } finally {
      if (abortControllerRef.current === controller) {
        // Only clear loading if we are the current controller (race condition check)
        setLoading(false);
        abortControllerRef.current = null;
      }
    }
  };

  const toggleDarkMode = () => {
    setIsDarkMode(!isDarkMode);
    console.log('Dark mode toggled:', !isDarkMode);
    console.log('HTML classes:', document.documentElement.className);
  };

  return (
    <div className="min-h-screen flex flex-col transition-colors duration-300">
      <div className="flex justify-between items-center p-4 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
        <h1 className="text-xl font-semibold text-gray-900 dark:text-white m-0">
          RAG Chat
        </h1>
        <div className="flex gap-2">
          <Settings
            availableModels={availableModels}
            loadingModels={loadingModels}
            loadModels={loadModels}
            embeddingModel={embeddingModel}
            setEmbeddingModel={setEmbeddingModel}
            llmModel={llmModel}
            setLlmModel={setLlmModel}
            historySize={historySize}
            setHistorySize={setHistorySize}
          />
          <ToggleTheme onChange={() => toggleDarkMode()} checked={isDarkMode} />
        </div>
      </div>

      <Chat chatHistory={chatHistory} isLoading={loading} />

      <Modal
        isOpen={isUrlModalOpen}
        onRequestClose={() => setIsUrlModalOpen(false)}
        className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white dark:bg-gray-800 p-6 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 w-96 max-w-[90vw]"
        overlayClassName="fixed inset-0 bg-black bg-opacity-50 z-50 transition-opacity"
        contentLabel="Add URL Modal"
      >
        <h2 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">
          Add Web Page Link
        </h2>
        <form onSubmit={handleUrlSubmit} className="flex flex-col gap-4">
          <input
            type="url"
            placeholder="https://example.com"
            value={urlInput}
            onChange={e => setUrlInput(e.target.value)}
            className="input bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            autoFocus
            required
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsUrlModalOpen(false)}
              className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm text-white bg-blue-500 hover:bg-blue-600 rounded transition"
            >
              Add Link
            </button>
          </div>
        </form>
      </Modal>

      <div className="border-t border-gray-200 dark:border-gray-700 py-5 bg-white dark:bg-gray-800 px-5">
        <div className="max-w-full mx-auto">
          <div className="flex items-center justify-between p-4 bg-gray-100 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl mb-4">
            <div className="flex items-center gap-3">
              <button
                className="bg-transparent border border-gray-300 dark:border-gray-500 rounded-lg px-3 py-2 cursor-pointer text-lg transition-all duration-300 hover:bg-gray-200 dark:hover:bg-gray-600"
                onClick={() => document.getElementById('file-input')?.click()}
                title="Attach document"
              >
                📎
              </button>
              <button
                className="bg-transparent border border-gray-300 dark:border-gray-500 rounded-lg px-3 py-2 cursor-pointer text-lg transition-all duration-300 hover:bg-gray-200 dark:hover:bg-gray-600"
                onClick={() => setIsUrlModalOpen(true)}
                title="Add link"
              >
                🔗
              </button>
              <input
                id="file-input"
                type="file"
                onChange={handleFileUpload}
                accept=".pdf,.txt,.docx"
                className="hidden"
              />
              {file && (
                <div className="flex items-center gap-2 bg-white dark:bg-gray-600 border border-gray-300 dark:border-gray-500 rounded-2xl px-3 py-1.5 text-sm text-gray-900 dark:text-white">
                  <span className="max-w-48 overflow-hidden text-ellipsis whitespace-nowrap">
                    {file.name}
                  </span>
                  <button
                    className="bg-transparent border-none text-red-500 cursor-pointer text-lg w-5 h-5 rounded-full flex items-center justify-center transition-colors duration-300 hover:bg-red-500 hover:text-white"
                    onClick={() => {
                      setFile(null);
                      ragService.reset();
                    }}
                    title="Remove file"
                  >
                    ×
                  </button>
                </div>
              )}
              {url && (
                <div className="flex items-center gap-2 bg-white dark:bg-gray-600 border border-gray-300 dark:border-gray-500 rounded-2xl px-3 py-1.5 text-sm text-gray-900 dark:text-white">
                  <span className="max-w-48 overflow-hidden text-ellipsis whitespace-nowrap">
                    {url}
                  </span>
                  <button
                    className="bg-transparent border-none text-red-500 cursor-pointer text-lg w-5 h-5 rounded-full flex items-center justify-center transition-colors duration-300 hover:bg-red-500 hover:text-white"
                    onClick={() => {
                      setUrl(null);
                      ragService.reset();
                    }}
                    title="Remove link"
                  >
                    ×
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <label className="text-sm text-gray-900 dark:text-white font-medium whitespace-nowrap">
                  LLM:
                </label>
                <select
                  value={llmModel}
                  onChange={e => setLlmModel(e.target.value)}
                  className="bg-white dark:bg-gray-600 border border-gray-300 dark:border-gray-500 text-gray-900 dark:text-white text-sm cursor-pointer px-2.5 py-1.5 rounded-md transition-all duration-300 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/25 min-w-48"
                >
                  {availableModels.llms.map(model => (
                    <option key={model} value={model}>
                      {model}
                    </option>
                  ))}
                </select>
              </div>
              <button
                onClick={loadModels}
                disabled={loadingModels}
                className="bg-transparent border border-gray-300 dark:border-gray-500 text-gray-900 dark:text-white cursor-pointer px-2.5 py-1.5 rounded-md transition-all duration-300 hover:bg-gray-200 dark:hover:bg-green-600 hover:border-green-500 hover:text-green-600 disabled:opacity-50 disabled:cursor-not-allowed text-base ml-2"
                title="Refresh models"
              >
                {loadingModels ? '⟳' : '🔄'}
              </button>
            </div>
          </div>

          <div className="flex items-end gap-3 bg-gray-100 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl p-4 min-h-20">
            <textarea
              value={promt}
              onChange={e => setPromt(e.target.value)}
              placeholder={
                file ? 'Ask about the document...' : 'Ask me anything...'
              }
              className="flex-1 bg-transparent border-none text-gray-900 dark:text-white font-sans text-base resize-none outline-none min-h-12 max-h-80 overflow-y-auto leading-relaxed"
              rows={3}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleQuery();
                }
              }}
            />

            <button
              onClick={loading ? handleStop : handleQuery}
              disabled={!promt.trim() && !loading}
              className="bg-blue-500 text-white border-none rounded-full w-12 h-12 cursor-pointer flex items-center justify-center transition-all duration-300 hover:bg-blue-600 hover:scale-105 disabled:bg-gray-400 disabled:cursor-not-allowed disabled:scale-100 text-lg shrink-0"
              title={loading ? 'Stop generation' : 'Send message'}
            >
              {loading ? '🟥' : '📤'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
