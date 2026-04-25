// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract Bridge {
    event Locked(address token, uint amount, string toChain, address to);

    function lock(
        address token,
        uint amount,
        string memory toChain,
        address to
    ) external payable {
        emit Locked(token, amount, toChain, to);
    }
}