'use client';

import { useState } from 'react';
import WalletConnect from '../components/WalletConnect';
import ProposalList from '../components/ProposalList';
import CreateProposal from '../components/CreateProposal';

export default function Home() {
  const [activeTab, setActiveTab] = useState('proposals');
  const [refreshKey, setRefreshKey] = useState(0);

  const handleProposalCreated = () => {
    setActiveTab('proposals');
    setRefreshKey(prev => prev + 1); // Force refresh of proposal list
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900">
      {/* Header */}
      <header className="bg-gray-800/50 backdrop-blur-sm border-b border-gray-700 sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-white">Governance Platform</h1>
              <p className="text-gray-400 text-sm mt-1">Decentralized On-Chain Voting</p>
            </div>
            <WalletConnect />
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="container mx-auto px-4 py-6">
        <div className="flex gap-4 mb-6">
          <button
            onClick={() => setActiveTab('proposals')}
            className={`px-6 py-3 rounded-lg font-semibold transition-colors ${
              activeTab === 'proposals'
                ? 'bg-primary-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
          >
            Proposals
          </button>
          <button
            onClick={() => setActiveTab('create')}
            className={`px-6 py-3 rounded-lg font-semibold transition-colors ${
              activeTab === 'create'
                ? 'bg-primary-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
          >
            Create Proposal
          </button>
        </div>

        {/* Content */}
        <div className="max-w-6xl mx-auto">
          {activeTab === 'proposals' ? (
            <ProposalList key={refreshKey} />
          ) : (
            <CreateProposal onSuccess={handleProposalCreated} />
          )}
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-gray-800/50 backdrop-blur-sm border-t border-gray-700 mt-12">
        <div className="container mx-auto px-4 py-6">
          <div className="text-center text-gray-400">
            <p>Built with Next.js, Hardhat, and OpenZeppelin</p>
            <p className="text-sm mt-2">Secure, Transparent, Decentralized</p>
          </div>
        </div>
      </footer>
    </main>
  );
}
