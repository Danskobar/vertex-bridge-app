// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract VertexBridge {

    event Locked(
        address indexed token,
        uint256 amount,
        string  toChain,
        address indexed to,
        address indexed from
    );

    function lock(
        address token,
        uint256 amount,
        string calldata toChain,
        address to
    ) external payable {

        if (token == 0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE) {
            require(msg.value == amount, "ETH amount mismatch");
        } else {
            require(msg.value == 0, "No ETH for token bridge");
            (bool ok, ) = token.call(
                abi.encodeWithSignature(
                    "transferFrom(address,address,uint256)",
                    msg.sender,
                    address(this),
                    amount
                )
            );
            require(ok, "Token transfer failed");
        }

        emit Locked(token, amount, toChain, to, msg.sender);
    }

    receive() external payable {}
}