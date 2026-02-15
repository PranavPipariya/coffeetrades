// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script} from "forge-std/Script.sol";
import {console2} from "forge-std/console2.sol";
import {SwipePredictionMarket} from "../contracts/SwipePredictionMarket.sol";
import {MockUSDC} from "../contracts/MockUSDC.sol";

contract DeployScript is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");

        vm.startBroadcast(deployerPrivateKey);

        MockUSDC mock = new MockUSDC();
        SwipePredictionMarket market = new SwipePredictionMarket(msg.sender, mock);

        vm.stopBroadcast();

        console2.log("MockUSDC:", address(mock));
        console2.log("SwipePredictionMarket:", address(market));
    }
}
