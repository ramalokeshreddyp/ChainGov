'use client';

import { useState, useEffect } from 'react';
import { useAccount, usePublicClient, useWalletClient } from 'wagmi';
import { ethers } from 'ethers';
import { GOVERNOR_ABI, GOVERNANCE_TOKEN_ABI } from '../contracts/abis';
import addresses from '../contracts/addresses.json';

const PROPOSAL_STATES = [
  'Pending',
  'Active',
  'Canceled',
  'Defeated',
  'Succeeded',
  'Queued',
  'Expired',
  'Executed'
];

const VOTING_TYPES = {
  0: 'Standard (1T1V)',
  1: 'Quadratic Voting'
};

export default function ProposalList() {
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();
  const [proposals, setProposals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [votingPower, setVotingPower] = useState('0');

  useEffect(() => {
    if (isConnected && publicClient) {
      fetchProposals();
      fetchVotingPower();
    }
  }, [isConnected, publicClient, address]);

  const fetchVotingPower = async () => {
    if (!address || !publicClient) return;

    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const tokenContract = new ethers.Contract(
        addresses.governanceToken,
        GOVERNANCE_TOKEN_ABI,
        provider
      );

      const votes = await tokenContract.getVotes(address);
      setVotingPower(ethers.formatEther(votes));
    } catch (error) {
      console.error('Error fetching voting power:', error);
    }
  };

  const fetchProposals = async () => {
    try {
      setLoading(true);
      const provider = new ethers.BrowserProvider(window.ethereum);
      const governorContract = new ethers.Contract(
        addresses.governor,
        GOVERNOR_ABI,
        provider
      );

      // Listen for ProposalCreated events
      const filter = governorContract.filters.ProposalCreated();
      const currentBlock = await provider.getBlockNumber();
      const events = await governorContract.queryFilter(filter, 0, currentBlock);

      const proposalPromises = events.map(async (event) => {
        const proposalId = event.args.proposalId;
        const state = await governorContract.state(proposalId);
        const votingType = await governorContract.proposalVotingType(proposalId);
        const votes = await governorContract.proposalVotes(proposalId);
        const snapshot = await governorContract.proposalSnapshot(proposalId);
        const deadline = await governorContract.proposalDeadline(proposalId);
        
        return {
          id: proposalId.toString(),
          proposer: event.args.proposer,
          description: event.args.description,
          state: Number(state),
          votingType: Number(votingType),
          votes: {
            for: ethers.formatEther(votes.forVotes),
            against: ethers.formatEther(votes.againstVotes),
            abstain: ethers.formatEther(votes.abstainVotes),
          },
          snapshot: Number(snapshot),
          deadline: Number(deadline),
          targets: event.args.targets,
          values: event.args.values,
          calldatas: event.args.calldatas,
        };
      });

      const proposalData = await Promise.all(proposalPromises);
      setProposals(proposalData.reverse()); // Show newest first
    } catch (error) {
      console.error('Error fetching proposals:', error);
    } finally {
      setLoading(false);
    }
  };

  const castVote = async (proposalId, support, votingType, votesToCast = null) => {
    if (!walletClient || !address) return;

    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const governorContract = new ethers.Contract(
        addresses.governor,
        GOVERNOR_ABI,
        signer
      );

      let tx;
      if (votingType === 1 && votesToCast) {
        // Quadratic voting with params
        const params = ethers.AbiCoder.defaultAbiCoder().encode(['uint256'], [votesToCast]);
        tx = await governorContract.castVoteWithReasonAndParams(
          proposalId,
          support,
          '',
          params
        );
      } else {
        // Standard voting
        tx = await governorContract.castVote(proposalId, support);
      }

      await tx.wait();
      alert('Vote cast successfully!');
      fetchProposals(); // Refresh proposals
    } catch (error) {
      console.error('Error casting vote:', error);
      alert('Error casting vote: ' + error.message);
    }
  };

  if (!isConnected) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-400 text-lg">Please connect your wallet to view proposals</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-400 text-lg">Loading proposals...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-gray-800 p-6 rounded-lg">
        <h3 className="text-xl font-semibold mb-2">Your Voting Power</h3>
        <p className="text-3xl font-bold text-primary-400">{votingPower} GOV</p>
      </div>

      <div className="space-y-4">
        {proposals.length === 0 ? (
          <p className="text-gray-400 text-center py-8">No proposals found</p>
        ) : (
          proposals.map((proposal) => (
            <ProposalCard
              key={proposal.id}
              proposal={proposal}
              onVote={castVote}
              userAddress={address}
            />
          ))
        )}
      </div>
    </div>
  );
}

function ProposalCard({ proposal, onVote, userAddress }) {
  const [showVoteModal, setShowVoteModal] = useState(false);
  const [quadraticVotes, setQuadraticVotes] = useState('');
  const [hasVoted, setHasVoted] = useState(false);

  useEffect(() => {
    if (userAddress) {
      checkIfVoted();
    }
  }, [userAddress, proposal.id]);

  const checkIfVoted = async () => {
    if (!userAddress) return;
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const governorContract = new ethers.Contract(
        addresses.governor,
        GOVERNOR_ABI,
        provider
      );
      const voted = await governorContract.hasVoted(proposal.id, userAddress);
      setHasVoted(voted);
    } catch (error) {
      console.error('Error checking vote status:', error);
    }
  };

  const handleVote = (support) => {
    if (hasVoted) {
      alert('You have already voted on this proposal');
      return;
    }
    if (proposal.votingType === 1) {
      setShowVoteModal(true);
    } else {
      onVote(proposal.id, support, proposal.votingType);
    }
  };

  const handleQuadraticVote = (support) => {
    const votes = parseInt(quadraticVotes);
    if (!votes || votes <= 0) {
      alert('Please enter a valid number of votes');
      return;
    }
    onVote(proposal.id, support, proposal.votingType, votes);
    setShowVoteModal(false);
    setQuadraticVotes('');
  };

  const isActive = proposal.state === 1; // Active state
  const stateColor = {
    0: 'bg-yellow-500',
    1: 'bg-green-500',
    2: 'bg-gray-500',
    3: 'bg-red-500',
    4: 'bg-blue-500',
    5: 'bg-purple-500',
    6: 'bg-orange-500',
    7: 'bg-gray-700',
  }[proposal.state] || 'bg-gray-500';

  return (
    <div
      data-testid="proposal-list-item"
      className="bg-gray-800 p-6 rounded-lg border border-gray-700 hover:border-primary-500 transition-colors"
    >
      <div className="flex justify-between items-start mb-4">
        <div className="flex-1">
          <h3 className="text-xl font-semibold mb-2">{proposal.description}</h3>
          <div className="flex gap-3 items-center">
            <span className={`${stateColor} text-white px-3 py-1 rounded-full text-sm font-semibold`}>
              {PROPOSAL_STATES[proposal.state]}
            </span>
            <span className="bg-gray-700 text-gray-300 px-3 py-1 rounded-full text-sm">
              {VOTING_TYPES[proposal.votingType]}
            </span>
          </div>
        </div>
        <div className="text-right text-sm text-gray-400">
          <p>ID: {proposal.id}</p>
          <p className="mt-1">Snapshot: #{proposal.snapshot}</p>
          <p>Deadline: #{proposal.deadline}</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-4">
        <div className="bg-green-900/30 p-4 rounded-lg">
          <p className="text-green-400 text-sm mb-1">For</p>
          <p className="text-2xl font-bold">{proposal.votes.for}</p>
        </div>
        <div className="bg-red-900/30 p-4 rounded-lg">
          <p className="text-red-400 text-sm mb-1">Against</p>
          <p className="text-2xl font-bold">{proposal.votes.against}</p>
        </div>
        <div className="bg-blue-900/30 p-4 rounded-lg">
          <p className="text-blue-400 text-sm mb-1">Abstain</p>
          <p className="text-2xl font-bold">{proposal.votes.abstain}</p>
        </div>
      </div>

      {isActive && (
        <div className="flex gap-3">
          <button
            data-testid="vote-for-button"
            onClick={() => handleVote(1)}
            disabled={hasVoted}
            className={`flex-1 font-semibold py-3 rounded-lg transition-colors ${
              hasVoted
                ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                : 'bg-green-600 hover:bg-green-700 text-white'
            }`}
            title={hasVoted ? 'You have already voted on this proposal' : ''}
          >
            Vote For
          </button>
          <button
            data-testid="vote-against-button"
            onClick={() => handleVote(0)}
            disabled={hasVoted}
            className={`flex-1 font-semibold py-3 rounded-lg transition-colors ${
              hasVoted
                ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                : 'bg-red-600 hover:bg-red-700 text-white'
            }`}
            title={hasVoted ? 'You have already voted on this proposal' : ''}
          >
            Vote Against
          </button>
          <button
            data-testid="vote-abstain-button"
            onClick={() => handleVote(2)}
            disabled={hasVoted}
            className={`flex-1 font-semibold py-3 rounded-lg transition-colors ${
              hasVoted
                ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
            title={hasVoted ? 'You have already voted on this proposal' : ''}
          >
            Abstain
          </button>
        </div>
      )}

      {showVoteModal && proposal.votingType === 1 && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-gray-800 p-6 rounded-lg max-w-md w-full">
            <h3 className="text-xl font-bold mb-4">Quadratic Voting</h3>
            <p className="text-gray-300 mb-4">
              Enter the number of votes you want to cast. Cost = votes²
            </p>
            <input
              type="number"
              value={quadraticVotes}
              onChange={(e) => setQuadraticVotes(e.target.value)}
              placeholder="Number of votes"
              className="w-full bg-gray-700 text-white px-4 py-2 rounded-lg mb-2"
            />
            {quadraticVotes && (
              <p className="text-sm text-gray-400 mb-4">
                Cost: {parseInt(quadraticVotes) ** 2} tokens
              </p>
            )}
            <div className="flex gap-3">
              <button
                onClick={() => handleQuadraticVote(1)}
                className="flex-1 bg-green-600 hover:bg-green-700 text-white font-semibold py-2 rounded-lg"
              >
                Vote For
              </button>
              <button
                onClick={() => handleQuadraticVote(0)}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white font-semibold py-2 rounded-lg"
              >
                Vote Against
              </button>
              <button
                onClick={() => setShowVoteModal(false)}
                className="flex-1 bg-gray-600 hover:bg-gray-700 text-white font-semibold py-2 rounded-lg"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
