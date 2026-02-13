// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/governance/Governor.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorSettings.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorCountingSimple.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorVotes.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorVotesQuorumFraction.sol";

/**
 * @title MyGovernor
 * @dev Governor contract with support for both standard and quadratic voting mechanisms
 * Extends OpenZeppelin's Governor framework with custom voting logic
 */
contract MyGovernor is 
    Governor, 
    GovernorSettings, 
    GovernorCountingSimple, 
    GovernorVotes, 
    GovernorVotesQuorumFraction 
{
    /// @dev Enum to define the voting mechanism type for each proposal
    enum VotingType { 
        Standard,   // 1 token = 1 vote
        Quadratic   // vote cost = votes^2
    }

    /// @dev Mapping from proposal ID to its voting type
    mapping(uint256 => VotingType) public proposalVotingType;
    
    /// @dev Mapping from proposal ID to mapping of voter to votes used (for quadratic voting)
    mapping(uint256 => mapping(address => uint256)) public quadraticVotesUsed;

    /// @dev Minimum token balance required to create a proposal
    uint256 private _proposalThreshold;

    /// @dev Event emitted when a vote is cast with quadratic mechanism
    event QuadraticVoteCast(
        address indexed voter,
        uint256 indexed proposalId,
        uint8 support,
        uint256 votes,
        uint256 tokensCost
    );

    /**
     * @dev Constructor to initialize the Governor
     * @param _token The governance token contract
     * @param _votingDelay Delay (in blocks) before voting starts after proposal creation
     * @param _votingPeriod Duration (in blocks) of the voting period
     * @param _quorumPercentage Percentage of total supply needed for quorum (e.g., 4 = 4%)
     * @param proposalThreshold_ Minimum tokens required to create a proposal
     */
    constructor(
        IVotes _token,
        uint48 _votingDelay,
        uint32 _votingPeriod,
        uint256 _quorumPercentage,
        uint256 proposalThreshold_
    )
        Governor("MyGovernor")
        GovernorSettings(_votingDelay, _votingPeriod, proposalThreshold_)
        GovernorVotes(_token)
        GovernorVotesQuorumFraction(_quorumPercentage)
    {
        _proposalThreshold = proposalThreshold_;
    }

    /**
     * @dev Override propose to include voting type selection and threshold enforcement
     * @param targets Array of target addresses for proposal calls
     * @param values Array of ETH values for proposal calls
     * @param calldatas Array of function call data for proposal calls
     * @param description Text description of the proposal
     * @param votingType Type of voting mechanism (Standard or Quadratic)
     * @return proposalId The ID of the created proposal
     */
    function propose(
        address[] memory targets,
        uint256[] memory values,
        bytes[] memory calldatas,
        string memory description,
        VotingType votingType
    ) public returns (uint256) {
        // Check proposal threshold
        require(
            getVotes(msg.sender, block.number - 1) >= proposalThreshold(),
            "Governor: proposer votes below proposal threshold"
        );

        uint256 proposalId = super.propose(targets, values, calldatas, description);
        proposalVotingType[proposalId] = votingType;
        
        return proposalId;
    }

    /**
     * @dev Cast a vote with a reason and optional parameters
     * For quadratic voting, params should encode the number of votes to cast
     * @param proposalId The ID of the proposal
     * @param support Vote type (0=Against, 1=For, 2=Abstain)
     * @param reason Reason for the vote
     * @param params Additional encoded parameters (votes for quadratic)
     * @return The voting weight that was cast
     */
    function castVoteWithReasonAndParams(
        uint256 proposalId,
        uint8 support,
        string calldata reason,
        bytes memory params
    ) public override returns (uint256) {
        address voter = msg.sender;
        
        if (proposalVotingType[proposalId] == VotingType.Quadratic) {
            return _castQuadraticVote(proposalId, voter, support, reason, params);
        } else {
            return super.castVoteWithReasonAndParams(proposalId, support, reason, params);
        }
    }

    /**
     * @dev Internal function to handle quadratic voting logic
     * @param proposalId The ID of the proposal
     * @param voter Address of the voter
     * @param support Vote type (0=Against, 1=For, 2=Abstain)
     * @param reason Reason for the vote
     * @param params Encoded number of votes to cast
     * @return The voting weight that was cast
     */
    function _castQuadraticVote(
        uint256 proposalId,
        address voter,
        uint8 support,
        string memory reason,
        bytes memory params
    ) internal returns (uint256) {
        // Decode the number of votes from params
        uint256 votesToCast = params.length > 0 ? abi.decode(params, (uint256)) : 1;
        
        // Calculate quadratic cost: cost = votes^2
        uint256 tokensCost = votesToCast * votesToCast;
        
        // Get voter's voting power at snapshot
        uint256 weight = _getVotes(voter, proposalSnapshot(proposalId), "");
        
        // Check if voter has already used votes
        uint256 alreadyUsed = quadraticVotesUsed[proposalId][voter];
        
        // Ensure voter has enough tokens for this vote
        require(
            alreadyUsed + tokensCost <= weight,
            "Governor: insufficient voting power for quadratic vote"
        );
        
        // Record the tokens used
        quadraticVotesUsed[proposalId][voter] = alreadyUsed + tokensCost;
        
        // Check if user has already voted
        require(!hasVoted(proposalId, voter), "Governor: vote already cast");
        
        // Mark as voted and count the votes
        _countVote(proposalId, voter, support, votesToCast, params);
        
        emit QuadraticVoteCast(voter, proposalId, support, votesToCast, tokensCost);
        
        if (params.length == 0) {
            emit VoteCast(voter, proposalId, support, votesToCast, reason);
        } else {
            emit VoteCastWithParams(voter, proposalId, support, votesToCast, reason, params);
        }
        
        return votesToCast;
    }

    /**
     * @dev Override _castVote to route quadratic votes through special logic
     */
    function _castVote(
        uint256 proposalId,
        address account,
        uint8 support,
        string memory reason,
        bytes memory params
    ) internal virtual override returns (uint256) {
        if (proposalVotingType[proposalId] == VotingType.Quadratic && params.length > 0) {
            return _castQuadraticVote(proposalId, account, support, reason, params);
        } else {
            return super._castVote(proposalId, account, support, reason, params);
        }
    }

    /**
     * @dev Get the voting power used by an account for a specific proposal (quadratic voting)
     * @param proposalId The proposal ID
     * @param account The account address
     * @return The amount of voting power (tokens) used
     */
    function getQuadraticVotesUsed(uint256 proposalId, address account) 
        public 
        view 
        returns (uint256) 
    {
        return quadraticVotesUsed[proposalId][account];
    }

    // Required overrides for Governor modules

    function votingDelay()
        public
        view
        override(Governor, GovernorSettings)
        returns (uint256)
    {
        return super.votingDelay();
    }

    function votingPeriod()
        public
        view
        override(Governor, GovernorSettings)
        returns (uint256)
    {
        return super.votingPeriod();
    }

    function quorum(uint256 blockNumber)
        public
        view
        override(Governor, GovernorVotesQuorumFraction)
        returns (uint256)
    {
        return super.quorum(blockNumber);
    }

    function proposalThreshold()
        public
        view
        override(Governor, GovernorSettings)
        returns (uint256)
    {
        return super.proposalThreshold();
    }
}
