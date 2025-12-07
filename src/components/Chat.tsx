import Markdown from 'react-markdown';

interface ChatProps {
  chatHistory: Array<{ question: string; answer: string; timestamp: Date }>;
  isLoading: boolean;
}

const Chat = ({ chatHistory, isLoading }: ChatProps) => {
  return (
    <>
      <div className="flex-1 flex flex-col max-w-[80vw] mx-auto w-full px-5 bg-white dark:bg-gray-800">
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
                  </div>
                </div>
                {entry.answer ? (
                  <div className="flex gap-3 max-w-[80%] self-start">
                    <div className="bg-gray-100 dark:bg-gray-700 rounded-2xl px-4 py-3 border border-gray-200 dark:border-gray-600">
                      <div className="leading-relaxed markdown-content text-black dark:text-white">
                        <Markdown>{entry.answer}</Markdown>
                      </div>
                      <div className="text-xs opacity-70 mt-1">
                        {entry.timestamp.toLocaleTimeString()}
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
