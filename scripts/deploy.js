const { ethers } = require("hardhat");

async function main() {
  console.log("Deploying VertexBridge...");

  const Bridge = await ethers.getContractFactory("VertexBridge");
  const bridge = await Bridge.deploy();

  await bridge.waitForDeployment();

  const address = await bridge.getAddress();
  console.log("VertexBridge deployed to:", address);
  console.log("Copy this address into your App.jsx BRIDGE_ADDR");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});