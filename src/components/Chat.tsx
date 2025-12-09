import { useState } from 'react';
import Markdown from 'react-markdown';

interface ChatProps {
  chatHistory: Array<{ question: string; answer: string; timestamp: Date }>;
  isLoading: boolean;
}

  const Chat = ({ chatHistory, isLoading }: ChatProps) => {
  const [copiedIndex, setCopiedIndex] = useState<string | null>(null);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(id);
    setTimeout(() => setCopiedIndex(null), 4000);
  };
  return (
    <>
      <div className="flex-1 flex flex-col max-w-[90vw] mx-auto w-full px-5 bg-white dark:bg-gray-800">
        <div className="flex-1 py-5 flex flex-col gap-5">
          {chatHistory.length === 0 ? (
            <div className="text-center py-10 px-5 text-gray-900 dark:text-white">
              <h2 className="text-3xl mb-2.5">Welcome to RAG Chat! 🤖</h2>
              <p className="text-base mb-10 opacity-80">
                Upload a document or start chatting directly with Ollama models.
              </p>
              <div className="flex justify-center gap-10 flex-wrap">
                <div className="flex flex-col items-center gap-2">
                  <span className="text-3xl">📄</span>
                  <span>Document Q&A</span>
                </div>
                <div className="flex flex-col items-center gap-2">
                  <span className="text-3xl">💬</span>
                  <span>Direct Chat</span>
                </div>
                <div className="flex flex-col items-center gap-2">
                  <span className="text-3xl">🧠</span>
                  <span>Context Memory</span>
                </div>
              </div>
            </div>
          ) : (
            chatHistory.map((entry, index) => (
              <div key={index} className="flex flex-col gap-4 px-5">
                <div className="flex gap-3 max-w-[80%] self-end">
                  <div className="bg-blue-500 text-white rounded-2xl px-4 py-3 border border-gray-200 dark:border-gray-600">
                    <div className="leading-relaxed whitespace-pre-wrap wrap-break-word">
                      {entry.question}
                    </div>
                  <div className="text-xs opacity-70 mt-1 flex gap-2 justify-end">
                        <p>{entry.timestamp.toLocaleTimeString()}</p>
                         <button
                    className="bg-transparent border-none cursor-pointer text-sm flex items-center justify-center transition-colors duration-300"
                    onClick={() => handleCopy(entry.question, `q-${index}`)}
                    title="Copy question"
                  >
                    {copiedIndex === `q-${index}` ? (
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" className="w-4 h-4 fill-white">
                        <path d="M 173 407 L 67 301 L 67 301 Q 53 287 53 267 Q 53 247 67 233 Q 81 219 101 219 Q 121 219 135 233 L 173 271 L 377 67 L 377 67 Q 391 53 411 53 Q 431 53 445 67 Q 459 81 459 101 Q 459 121 445 135 L 211 407 L 211 407 Q 197 421 173 421 Q 159 421 173 407 L 173 407 Z" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" className="w-4 h-4 fill-white hover:fill-gray-700">
                        <path d="M 416 336 L 224 336 L 416 336 L 224 336 Q 209 335 208 320 L 208 64 L 208 64 Q 209 49 224 48 L 364 48 L 364 48 L 432 116 L 432 116 L 432 320 L 432 320 Q 431 335 416 336 L 416 336 Z M 224 384 L 416 384 L 224 384 L 416 384 Q 443 383 461 365 Q 479 347 480 320 L 480 116 L 480 116 Q 480 96 466 82 L 398 14 L 398 14 Q 384 0 364 0 L 224 0 L 224 0 Q 197 1 179 19 Q 161 37 160 64 L 160 320 L 160 320 Q 161 347 179 365 Q 197 383 224 384 L 224 384 Z M 96 128 Q 69 129 51 147 L 51 147 L 51 147 Q 33 165 32 192 L 32 448 L 32 448 Q 33 475 51 493 Q 69 511 96 512 L 288 512 L 288 512 Q 315 511 333 493 Q 351 475 352 448 L 352 416 L 352 416 L 304 416 L 304 416 L 304 448 L 304 448 Q 303 463 288 464 L 96 464 L 96 464 Q 81 463 80 448 L 80 192 L 80 192 Q 81 177 96 176 L 128 176 L 128 176 L 128 128 L 128 128 L 96 128 L 96 128 Z" />
                      </svg>
                    )}
                  </button>
                      </div>
                  </div>
                </div>
                {entry.answer ? (
                  <div className="flex gap-3 max-w-[80%] self-start">
                    <div className="bg-gray-100 dark:bg-gray-700 rounded-2xl px-4 py-3 border border-gray-200 dark:border-gray-600">
                      <div className="leading-relaxed markdown-content text-black dark:text-white">
                        <Markdown>{entry.answer}</Markdown>
                      </div>
                      <div className="text-xs opacity-70 mt-1 flex gap-2">
                        <p>{entry.timestamp.toLocaleTimeString()}</p>
                         <button
                    className="bg-transparent border-none cursor-pointer text-sm flex items-center justify-center transition-colors duration-300"
                    onClick={() => handleCopy(entry.answer, `a-${index}`)}
                    title="Copy answer"
                  >
                    {copiedIndex === `a-${index}` ? (
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" className="w-4 h-4 fill-gray-500 dark:fill-gray-400">
                        <path d="M 173 407 L 67 301 L 67 301 Q 53 287 53 267 Q 53 247 67 233 Q 81 219 101 219 Q 121 219 135 233 L 173 271 L 377 67 L 377 67 Q 391 53 411 53 Q 431 53 445 67 Q 459 81 459 101 Q 459 121 445 135 L 211 407 L 211 407 Q 197 421 173 421 Q 159 421 173 407 L 173 407 Z" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" className="w-4 h-4 fill-gray-500 dark:fill-gray-400 hover:fill-blue-500">
                        <path d="M 416 336 L 224 336 L 416 336 L 224 336 Q 209 335 208 320 L 208 64 L 208 64 Q 209 49 224 48 L 364 48 L 364 48 L 432 116 L 432 116 L 432 320 L 432 320 Q 431 335 416 336 L 416 336 Z M 224 384 L 416 384 L 224 384 L 416 384 Q 443 383 461 365 Q 479 347 480 320 L 480 116 L 480 116 Q 480 96 466 82 L 398 14 L 398 14 Q 384 0 364 0 L 224 0 L 224 0 Q 197 1 179 19 Q 161 37 160 64 L 160 320 L 160 320 Q 161 347 179 365 Q 197 383 224 384 L 224 384 Z M 96 128 Q 69 129 51 147 L 51 147 L 51 147 Q 33 165 32 192 L 32 448 L 32 448 Q 33 475 51 493 Q 69 511 96 512 L 288 512 L 288 512 Q 315 511 333 493 Q 351 475 352 448 L 352 416 L 352 416 L 304 416 L 304 416 L 304 448 L 304 448 Q 303 463 288 464 L 96 464 L 96 464 Q 81 463 80 448 L 80 192 L 80 192 Q 81 177 96 176 L 128 176 L 128 176 L 128 128 L 128 128 L 96 128 L 96 128 Z" />
                      </svg>
                    )}
                  </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-3 max-w-[80%] self-start">
                    <div className="bg-gray-100 dark:bg-gray-700 rounded-2xl px-4 py-3 border border-gray-200 dark:border-gray-600">
                      {isLoading ? (
                        <div className="flex gap-1 py-2">
                          <span className="w-2 h-2 rounded-full bg-gray-900 dark:bg-white opacity-60 animate-bounce"></span>
                          <span
                            className="w-2 h-2 rounded-full bg-gray-900 dark:bg-white opacity-60 animate-bounce"
                            style={{ animationDelay: '0.2s' }}
                          ></span>
                          <span
                            className="w-2 h-2 rounded-full bg-gray-900 dark:bg-white opacity-60 animate-bounce"
                            style={{ animationDelay: '0.4s' }}
                          ></span>
                        </div>
                      ) : (
                        <div className="leading-relaxed whitespace-pre-wrap wrap-break-word">
                          Stopped by user
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
};

export default Chat;