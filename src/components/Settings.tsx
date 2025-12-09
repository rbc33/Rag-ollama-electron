import { useState } from 'react';
import Modal from 'react-modal';
import { ragService } from '../ragService';

interface SettingsProps {
  embeddingModel: string;
  setEmbeddingModel: (model: string) => void;
  llmModel: string;
  setLlmModel: (model: string) => void;
  availableModels: {
    embeddings: string[];
    llms: string[];
  };
  loadingModels: boolean;
  loadModels: () => void;
  historySize: number;
  setHistorySize: (size: number) => void;
}

const Settings = ({
  embeddingModel,
  setEmbeddingModel,
  llmModel,
  setLlmModel,
  availableModels,
  loadingModels,
  loadModels,
  historySize,
  setHistorySize,
}: SettingsProps) => {
  // const customStyles = {
  //   content: {
  //     top: "50%",
  //     left: "50%",
  //     right: "auto",
  //     bottom: "auto",
  //     marginRight: "-50%",
  //     transform: "translate(-50%, -50%)",
  //   },
  // };

  const [modalIsOpen, setIsOpen] = useState(false);
  const [baseUrl, setBaseUrl] = useState(ragService.getBaseUrl());
  const [numOfDocs, setNumOfDocs] = useState(ragService.getK());
  const [searchType, setSearchType] = useState(ragService.getSearchType());


  function openModal() {
    setIsOpen(true);
  }

  function afterOpenModal() {
    // references are now sync'd and can be accessed.
  }

  function closeModal() {
    setIsOpen(false);
  }
  const handleChangeK = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newK = parseInt(e.target.value);
    if (!isNaN(newK)) {
      ragService.setK(newK);
      setNumOfDocs(newK);
    }
  };
  const handleChangeSearchType = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newSearchType = e.target.value as 'mmr' | 'similarity';
    ragService.setSearchType(newSearchType);
    setSearchType(newSearchType);
  };

  const handleChangeBaseUrl = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newBaseUrl = e.target.value;
    ragService.setBaseUrl(newBaseUrl);
    setBaseUrl(newBaseUrl);
  }


  return (
    <div className="bg-white dark:bg-gray-800">
      <button className="text-xl ml-2" onClick={openModal}>
        ⚙️
      </button>
      <Modal
        className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[50vw] h-[50vh] bg-gray-400 dark:bg-gray-800 p-5 rounded-lg overflow-y-auto"
        isOpen={modalIsOpen}
        onAfterOpen={afterOpenModal}
        onRequestClose={closeModal}
        // style={customStyles}
        contentLabel="Example Modal"
      >
        <div className="flex justify-end">
          <button onClick={closeModal}>close</button>
        </div>
        <div className="flex flex-col justify-evenly">
          <form>
            <label>Base URL:</label>
            <br />
            <input
              className="input mt-2 bg-white dark:bg-[#1b2025]"
              value={baseUrl}
              onChange={handleChangeBaseUrl}
            />
            <div className="flex flex-col gap-2 mt-2">
              <label className="text-sm text-gray-900 dark:text-white font-medium whitespace-nowrap">
                Embedding:
              </label>
              <select
                value={embeddingModel}
                onChange={e => setEmbeddingModel(e.target.value)}
                className="bg-white dark:bg-[#1b2025] border border-gray-300 dark:border-gray-500 text-gray-900 dark:text-white text-sm cursor-pointer px-2.5 py-1.5 rounded-md transition-all duration-300 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/25 w-[50%] "
              >
                {availableModels.embeddings.map(model => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col">
              <label className="text-sm text-gray-900 dark:text-white font-medium whitespace-nowrap mt-2">
                LLM:
              </label>
              <div className="flex items-center gap-2">
                <select
                  value={llmModel}
                  onChange={e => setLlmModel(e.target.value)}
                  className="bg-white dark:bg-[#1b2025] border border-gray-300 dark:border-gray-500 text-gray-900 dark:text-white text-sm cursor-pointer px-2.5 py-1.5 rounded-md transition-all duration-300 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/25 w-[50%]"
                >
                  {availableModels.llms.map(model => (
                    <option key={model} value={model}>
                      {model}
                    </option>
                  ))}
                </select>
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    loadModels();
                  }}
                  disabled={loadingModels}
                  className="bg-transparent border border-gray-300 dark:border-gray-500 text-gray-900 dark:text-white cursor-pointer px-2.5 py-1.5 rounded-md transition-all duration-300 hover:bg-gray-200 dark:hover:bg-green-600 hover:border-green-500 hover:text-green-600 disabled:opacity-50 disabled:cursor-not-allowed text-base mt-2"
                  title="Refresh models"
                  type="button"
                >
                  {loadingModels ? '⟳' : '🔄'}
                </button>
              </div>
              <label className="text-sm text-gray-900 dark:text-white font-medium whitespace-nowrap mb-2">
                Number of Documents:
              </label>
              <input
                type="number"
                value={numOfDocs}
                onChange={handleChangeK}
                className="input mb-2 bg-white dark:bg-[#1b2025]"
              />
              <label className="text-sm text-gray-900 dark:text-white font-medium whitespace-nowrap mb-2">
                Type of Search:
              </label>
              <select
                value={searchType}
                onChange={handleChangeSearchType}
                className="bg-white dark:bg-[#1b2025] border border-gray-300 dark:border-gray-500 text-gray-900 dark:text-white text-sm cursor-pointer px-2.5 py-1.5 rounded-md transition-all duration-300 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/25 w-[50%]"
              >
                <option value="similarity">Similarity</option>
                <option value="mmr">MMR</option>
              </select>
              <label className="text-sm text-gray-900 dark:text-white font-medium whitespace-nowrap my-2">
                History Size:
              </label>
              <input
                type="number"
                value={historySize}
                onChange={e => setHistorySize(parseInt(e.target.value))}
                className="input  bg-white dark:bg-[#1b2025]"
              />
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
};

export default Settings;
