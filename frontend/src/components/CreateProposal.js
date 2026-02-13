'use client';

import { useState } from 'react';
import { useAccount, useWalletClient } from 'wagmi';
import { ethers } from 'ethers';
import { GOVERNOR_ABI } from '../contracts/abis';
import addresses from '../contracts/addresses.json';

export default function CreateProposal({ onSuccess }) {
  const { address, isConnected } = useAccount();
  const { data: walletClient } = useWalletClient();
  const [formData, setFormData] = useState({
    description: '',
    targetAddress: addresses.governanceToken,
    functionSignature: 'mint(address,uint256)',
    argumentsStr: '',
    votingType: '0',
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!walletClient || !address) {
      alert('Please connect your wallet');
      return;
    }

    try {
      setLoading(true);

      // Parse function arguments
      let functionArgs = [];
      if (formData.argumentsStr) {
        try {
          functionArgs = JSON.parse(`[${formData.argumentsStr}]`);
        } catch (error) {
          alert('Invalid arguments format. Use comma-separated values like: "0x123...", "1000000000000000000"');
          setLoading(false);
          return;
        }
      }

      // Encode the function call
      const iface = new ethers.Interface([`function ${formData.functionSignature}`]);
      const calldata = iface.encodeFunctionData(
        formData.functionSignature.split('(')[0],
        functionArgs
      );

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const governorContract = new ethers.Contract(
        addresses.governor,
        GOVERNOR_ABI,
        signer
      );

      // Create proposal
      const tx = await governorContract.propose(
        [formData.targetAddress],
        [0],
        [calldata],
        formData.description,
        parseInt(formData.votingType)
      );

      await tx.wait();
      alert('Proposal created successfully!');
      
      // Reset form
      setFormData({
        description: '',
        targetAddress: addresses.governanceToken,
        functionSignature: 'mint(address,uint256)',
        argumentsStr: '',
        votingType: '0',
      });

      if (onSuccess) onSuccess();
    } catch (error) {
      console.error('Error creating proposal:', error);
      alert('Error creating proposal: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isConnected) {
    return (
      <div className="bg-gray-800 p-6 rounded-lg">
        <p className="text-gray-400 text-center">Connect your wallet to create proposals</p>
      </div>
    );
  }

  return (
    <div className="bg-gray-800 p-6 rounded-lg">
      <h2 className="text-2xl font-bold mb-6">Create New Proposal</h2>
      
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-2">Description</label>
          <textarea
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Describe your proposal..."
            rows={3}
            required
            className="w-full bg-gray-700 text-white px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Voting Type</label>
          <select
            value={formData.votingType}
            onChange={(e) => setFormData({ ...formData, votingType: e.target.value })}
            className="w-full bg-gray-700 text-white px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="0">Standard (1 Token = 1 Vote)</option>
            <option value="1">Quadratic Voting</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Target Contract Address</label>
          <input
            type="text"
            value={formData.targetAddress}
            onChange={(e) => setFormData({ ...formData, targetAddress: e.target.value })}
            placeholder="0x..."
            required
            className="w-full bg-gray-700 text-white px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Function Signature</label>
          <input
            type="text"
            value={formData.functionSignature}
            onChange={(e) => setFormData({ ...formData, functionSignature: e.target.value })}
            placeholder="mint(address,uint256)"
            required
            className="w-full bg-gray-700 text-white px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <p className="text-sm text-gray-400 mt-1">e.g., mint(address,uint256)</p>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Function Arguments (comma-separated)</label>
          <input
            type="text"
            value={formData.argumentsStr}
            onChange={(e) => setFormData({ ...formData, argumentsStr: e.target.value })}
            placeholder='"0x123...", "1000000000000000000"'
            className="w-full bg-gray-700 text-white px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <p className="text-sm text-gray-400 mt-1">
            For addresses use quotes: "0x123...". For numbers: "1000000000000000000"
          </p>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-primary-600 hover:bg-primary-700 disabled:bg-gray-600 text-white font-semibold py-3 rounded-lg transition-colors"
        >
          {loading ? 'Creating Proposal...' : 'Create Proposal'}
        </button>
      </form>
    </div>
  );
}
