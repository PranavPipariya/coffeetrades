// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {MerkleProof} from "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";

contract SwipePredictionMarket is Ownable {
    enum Outcome {
        Unset,
        Yes,
        No
    }

    struct Market {
        string question;
        uint64 createdAt;
        uint64 closesAt;
        bool resolved;
        Outcome outcome;
        uint128 yesPool;
        uint128 noPool;
        bytes32 merkleRoot;
    }

    IERC20 public immutable collateral;
    uint256 public nextMarketId;

    mapping(address => uint256) public walletBalance;
    mapping(uint256 => Market) public markets;
    mapping(uint256 => mapping(address => uint256)) public yesStake;
    mapping(uint256 => mapping(address => uint256)) public noStake;
    mapping(uint256 => mapping(address => bool)) public hasClaimed;

    event Deposited(address indexed user, uint256 amount);
    event Withdrawn(address indexed user, uint256 amount);
    event MarketCreated(uint256 indexed marketId, string question, uint64 closesAt);
    event PositionOpened(uint256 indexed marketId, address indexed user, Outcome side, uint256 amount);
    event MarketResolved(uint256 indexed marketId, Outcome outcome, bytes32 merkleRoot);
    event Claimed(uint256 indexed marketId, address indexed user, uint256 amount);

    error AmountIsZero();
    error InsufficientBalance();
    error MarketClosed();
    error MarketDoesNotExist();
    error AlreadyResolved();
    error NotResolved();
    error AlreadyClaimed();
    error InvalidProof();
    error InvalidOutcome();

    constructor(address owner_, IERC20 collateral_) Ownable(owner_) {
        collateral = collateral_;
    }

    function deposit(uint256 amount) external {
        if (amount == 0) revert AmountIsZero();

        walletBalance[msg.sender] += amount;
        bool ok = collateral.transferFrom(msg.sender, address(this), amount);
        require(ok, "TRANSFER_FROM_FAILED");

        emit Deposited(msg.sender, amount);
    }

    function withdraw(uint256 amount) external {
        if (amount == 0) revert AmountIsZero();
        if (walletBalance[msg.sender] < amount) revert InsufficientBalance();

        walletBalance[msg.sender] -= amount;
        bool ok = collateral.transfer(msg.sender, amount);
        require(ok, "TRANSFER_FAILED");

        emit Withdrawn(msg.sender, amount);
    }

    function createMarket(string calldata question, uint64 closesAt) external onlyOwner returns (uint256 marketId) {
        marketId = nextMarketId++;
        markets[marketId] = Market({
            question: question,
            createdAt: uint64(block.timestamp),
            closesAt: closesAt,
            resolved: false,
            outcome: Outcome.Unset,
            yesPool: 0,
            noPool: 0,
            merkleRoot: bytes32(0)
        });

        emit MarketCreated(marketId, question, closesAt);
    }

    function buyYes(uint256 marketId, uint256 amount) external {
        _buy(marketId, amount, Outcome.Yes);
    }

    function buyNo(uint256 marketId, uint256 amount) external {
        _buy(marketId, amount, Outcome.No);
    }

    function resolveMarket(uint256 marketId, Outcome outcome, bytes32 merkleRoot) external onlyOwner {
        Market storage m = markets[marketId];
        if (m.createdAt == 0 && bytes(m.question).length == 0) revert MarketDoesNotExist();
        if (m.resolved) revert AlreadyResolved();
        if (outcome != Outcome.Yes && outcome != Outcome.No) revert InvalidOutcome();

        m.resolved = true;
        m.outcome = outcome;
        m.merkleRoot = merkleRoot;

        emit MarketResolved(marketId, outcome, merkleRoot);
    }

    function claim(uint256 marketId, uint256 amount, bytes32[] calldata proof) external {
        Market storage m = markets[marketId];
        if (!m.resolved) revert NotResolved();
        if (hasClaimed[marketId][msg.sender]) revert AlreadyClaimed();

        bytes32 leaf = keccak256(abi.encodePacked(marketId, msg.sender, amount));
        bool ok = MerkleProof.verify(proof, m.merkleRoot, leaf);
        if (!ok) revert InvalidProof();

        hasClaimed[marketId][msg.sender] = true;

        bool transferOk = collateral.transfer(msg.sender, amount);
        require(transferOk, "TRANSFER_FAILED");

        emit Claimed(marketId, msg.sender, amount);
    }

    function _buy(uint256 marketId, uint256 amount, Outcome side) internal {
        if (amount == 0) revert AmountIsZero();
        if (walletBalance[msg.sender] < amount) revert InsufficientBalance();

        Market storage m = markets[marketId];
        if (m.createdAt == 0 && bytes(m.question).length == 0) revert MarketDoesNotExist();
        if (m.resolved || block.timestamp > m.closesAt) revert MarketClosed();

        walletBalance[msg.sender] -= amount;

        if (side == Outcome.Yes) {
            yesStake[marketId][msg.sender] += amount;
            m.yesPool += uint128(amount);
        } else {
            noStake[marketId][msg.sender] += amount;
            m.noPool += uint128(amount);
        }

        emit PositionOpened(marketId, msg.sender, side, amount);
    }
}
