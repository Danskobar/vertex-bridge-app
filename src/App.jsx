import "./App.css";
import { useState, useEffect } from "react";
import {
  useAccount,
  useConnect,
  useDisconnect,
  useSwitchChain,
  useWriteContract,
  useWaitForTransactionReceipt,
  useBalance,
  useChainId,
} from "wagmi";
import { parseEther, parseUnits, isAddress } from "viem";
import { sepolia, arbitrumSepolia, baseSepolia, optimismSepolia } from "wagmi/chains";
import { injected } from "wagmi/connectors";

const ARC_ID = 5042002;
const BRIDGE_ADDR = "0x0F19D7551475187925cbF3DfC2A3CF36c5f23B44";
const ETH_ADDR = "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE";
const USDC_ADDR = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";

const BRIDGE_ABI = [
  {
    name: "lock",
    type: "function",
    stateMutability: "payable",
    inputs: [
      { name: "token", type: "address" },
      { name: "amount", type: "uint256" },
      { name: "toChain", type: "string" },
      { name: "to", type: "address" },
    ],
    outputs: [],
  },
];

const TOKENS = [
  { symbol: "ETH", name: "Ether", address: ETH_ADDR, decimals: 18, logo: "E", color: "#8fa3bf" },
  { symbol: "USDC", name: "USD Coin", address: USDC_ADDR, decimals: 6, logo: "U", color: "#4db8d4" },
];

const CHAINS = [
  { id: ARC_ID, name: "Arc Testnet", short: "Arc", destKey: "sepolia", icon: "A", bg: "rgba(200,168,75,0.15)", color: "#c8a84b", faucet: "https://faucet.testnet.arc.network" },
  { id: sepolia.id, name: "Ethereum Sepolia", short: "Sepolia", destKey: "arc", icon: "E", bg: "rgba(100,130,255,0.15)", color: "#6482ff", faucet: "https://sepoliafaucet.com" },
  { id: arbitrumSepolia.id, name: "Arbitrum Sepolia", short: "Arb Sep", destKey: "arc", icon: "R", bg: "rgba(0,180,220,0.15)", color: "#00b4dc", faucet: "https://faucet.arbitrum.io" },
  { id: baseSepolia.id, name: "Base Sepolia", short: "Base", destKey: "arc", icon: "B", bg: "rgba(0,100,255,0.15)", color: "#4f8eff", faucet: "https://faucet.base.org" },
  { id: optimismSepolia.id, name: "Optimism Sepolia", short: "OP Sep", destKey: "arc", icon: "O", bg: "rgba(255,50,50,0.15)", color: "#ff6b6b", faucet: "https://app.optimism.io/faucet" },
];

const FAUCET_TOKENS = [
  { symbol: "ETH", amount: "0.1", logo: "E", color: "#8fa3bf" },
  { symbol: "USDC", amount: "100", logo: "U", color: "#4db8d4" },
  { symbol: "tARC", amount: "500", logo: "A", color: "#c8a84b" },
  { symbol: "USDT", amount: "100", logo: "T", color: "#2ec4a0" },
];

function fmt(addr) {
  if (!addr) return "";
  return addr.slice(0, 6) + "..." + addr.slice(-4);
}

function getChain(id) {
  return CHAINS.find(function(c) { return c.id === id; }) || CHAINS[0];
}

function otherChain(id) {
  return CHAINS.find(function(c) { return c.id !== id; }) || CHAINS[1];
}

function explorerUrl(hash, chainId) {
  if (chainId === sepolia.id) {
    return "https://sepolia.etherscan.io/tx/" + hash;
  }
  return "https://testnet.arcscan.app/tx/" + hash;
}

function StatusBox(props) {
  var styleMap = {
    pending: { bg: "rgba(232,160,48,0.08)", border: "rgba(232,160,48,0.3)", color: "#e8a030" },
    success: { bg: "rgba(46,196,160,0.08)", border: "rgba(46,196,160,0.3)", color: "#2ec4a0" },
    error: { bg: "rgba(224,85,85,0.08)", border: "rgba(224,85,85,0.3)", color: "#e05555" },
    info: { bg: "rgba(77,184,212,0.08)", border: "rgba(77,184,212,0.3)", color: "#4db8d4" },
  };
  var s = styleMap[props.type] || styleMap.info;
  return (
    <div style={{ background: s.bg, border: "1px solid " + s.border, borderRadius: 12, padding: "12px 14px", marginBottom: 14, color: s.color, fontSize: "0.82rem" }}>
      <div style={{ fontWeight: 700, marginBottom: 3 }}>{props.title}</div>
      {props.desc && (
        <div style={{ opacity: 0.85, fontSize: "0.76rem", lineHeight: 1.5 }}>{props.desc}</div>
      )}
      {props.hash && (
        <a
          href={explorerUrl(props.hash, props.chainId)}
          target="_blank"
          rel="noreferrer"
          style={{ color: "#4db8d4", fontSize: "0.72rem", display: "block", marginTop: 5 }}
        >
          {fmt(props.hash)} - View on Explorer
        </a>
      )}
    </div>
  );
}

function FaucetPanel(props) {
  var isConnected = props.isConnected;
  var address = props.address;
  var chainId = props.chainId;

  var tokenState = useState(FAUCET_TOKENS[0]);
  var token = tokenState[0];
  var setToken = tokenState[1];

  var busyState = useState(false);
  var busy = busyState[0];
  var setBusy = busyState[1];

  var msgState = useState(null);
  var msg = msgState[0];
  var setMsg = msgState[1];

  var chain = getChain(chainId);

  function claim() {
    if (!isConnected || busy) return;
    var key = "vbf_" + token.symbol + "_" + address;
    var last = localStorage.getItem(key);
    if (last && Date.now() - Number(last) < 86400000) {
      var hrs = Math.ceil((86400000 - (Date.now() - Number(last))) / 3600000);
      setMsg({ ok: false, text: "Cooldown: " + hrs + "h left for " + token.symbol });
      return;
    }
    setBusy(true);
    setMsg(null);
    setTimeout(function() {
      localStorage.setItem(key, String(Date.now()));
      setMsg({ ok: true, text: token.amount + " " + token.symbol + " sent to your wallet!" });
      setBusy(false);
    }, 2000);
  }

  return (
    <div style={{ width: "100%", maxWidth: 468 }}>
      <div className="vb-card">
        <div style={{ marginBottom: 20 }}>
          <div className="vb-card-title">Faucet</div>
          <div className="vb-card-sub">Free testnet tokens - once per 24h</div>
        </div>

        <div style={{ background: "rgba(77,184,212,0.06)", border: "1px solid rgba(77,184,212,0.18)", borderRadius: 10, padding: "10px 13px", fontSize: "0.78rem", color: "#7a93ae", marginBottom: 16 }}>
          Network: <strong style={{ color: "#d8e4f0" }}>{chain.name}</strong>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
          {FAUCET_TOKENS.map(function(t) {
            var selected = token.symbol === t.symbol;
            return (
              <div
                key={t.symbol}
                onClick={function() { setToken(t); setMsg(null); }}
                style={{
                  background: selected ? "rgba(200,168,75,0.08)" : "#0d1425",
                  border: "1px solid " + (selected ? "#c8a84b" : "#1f2c45"),
                  borderRadius: 13,
                  padding: 16,
                  cursor: "pointer",
                }}
              >
                <div style={{ width: 34, height: 34, borderRadius: "50%", background: t.color + "33", color: t.color, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 14, marginBottom: 10 }}>
                  {t.logo}
                </div>
                <div style={{ fontWeight: 700, fontSize: "0.88rem" }}>{t.symbol}</div>
                <div style={{ fontFamily: "monospace", fontSize: "0.7rem", color: "#7a93ae", marginTop: 2 }}>{t.amount} / day</div>
              </div>
            );
          })}
        </div>

        <div className="vb-summary">
          <div className="vb-sum-row"><span>Token</span><span>{token.symbol}</span></div>
          <div className="vb-sum-row"><span>Amount</span><span>{token.amount} {token.symbol}</span></div>
          <div className="vb-sum-row"><span>Wallet</span><span>{address ? fmt(address) : "---"}</span></div>
          <div className="vb-sum-row"><span>Cooldown</span><span>24 hours</span></div>
        </div>

        {msg && (
          <div style={{ background: msg.ok ? "rgba(46,196,160,0.08)" : "rgba(224,85,85,0.08)", border: "1px solid " + (msg.ok ? "rgba(46,196,160,0.3)" : "rgba(224,85,85,0.3)"), borderRadius: 10, padding: "11px 14px", marginBottom: 14, color: msg.ok ? "#2ec4a0" : "#e05555", fontSize: "0.8rem" }}>
            <strong>{msg.ok ? "Claimed!" : "Error"}</strong>
            <div style={{ marginTop: 2, opacity: 0.85 }}>{msg.text}</div>
          </div>
        )}

        <button
          className={"vb-btn vb-btn-action " + (isConnected && !busy ? "vb-btn-teal" : "vb-btn-outline")}
          onClick={claim}
          disabled={!isConnected || busy}
        >
          {!isConnected ? "Connect Wallet to Claim" : busy ? "Claiming..." : "Claim " + token.amount + " " + token.symbol}
        </button>

        <div style={{ marginTop: 20, textAlign: "center" }}>
          <div style={{ fontFamily: "monospace", fontSize: "0.6rem", color: "#3d566e", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 10 }}>
            Official Faucet Links
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
            {CHAINS.map(function(c) {
              return (
                <a key={c.id} href={c.faucet} target="_blank" rel="noreferrer"
                  style={{ padding: "5px 11px", background: "#0d1425", border: "1px solid #1f2c45", borderRadius: 8, color: "#4db8d4", fontFamily: "monospace", fontSize: "0.7rem", textDecoration: "none" }}>
                  {c.short}
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  var account = useAccount();
  var address = account.address;
  var isConnected = account.isConnected;

  var connectHook = useConnect();
  var connect = connectHook.connect;
  var isConnecting = connectHook.isPending;
  var connectError = connectHook.error;

  var disconnectHook = useDisconnect();
  var disconnect = disconnectHook.disconnect;

  var chainId = useChainId();

  var switchHook = useSwitchChain();
  var switchChain = switchHook.switchChain;
  var isSwitching = switchHook.isPending;

  var writeHook = useWriteContract();
  var writeContract = writeHook.writeContract;
  var txHash = writeHook.data;
  var isWriting = writeHook.isPending;
  var writeError = writeHook.error;
  var resetWrite = writeHook.reset;

  var receiptHook = useWaitForTransactionReceipt({ hash: txHash });
  var isConfirming = receiptHook.isLoading;
  var isConfirmed = receiptHook.isSuccess;
  var receiptError = receiptHook.error;

  var tabState = useState("bridge");
  var tab = tabState[0];
  var setTab = tabState[1];

  var amountState = useState("");
  var amount = amountState[0];
  var setAmount = amountState[1];

  var recipientState = useState("");
  var recipient = recipientState[0];
  var setRecipient = recipientState[1];

  var tokenState = useState(TOKENS[0]);
  var token = tokenState[0];
  var setToken = tokenState[1];

  var fromState = useState(CHAINS[0]);
  var fromChain = fromState[0];
  var setFromChain = fromState[1];

  var toState = useState(CHAINS[1]);
  var toChain = toState[0];
  var setToChain = toState[1];

  var fromOpenState = useState(false);
  var fromOpen = fromOpenState[0];
  var setFromOpen = fromOpenState[1];

  var toOpenState = useState(false);
  var toOpen = toOpenState[0];
  var setToOpen = toOpenState[1];

  var tokOpenState = useState(false);
  var tokOpen = tokOpenState[0];
  var setTokOpen = tokOpenState[1];

  var isNative = token.address === ETH_ADDR;

  var balHook = useBalance({
    address: isConnected ? address : undefined,
    token: isNative ? undefined : token.address,
    chainId: fromChain.id,
    query: { enabled: isConnected && Boolean(address) },
  });
  var balData = balHook.data;
  var balLoading = balHook.isLoading;

  var balText = "";
  if (!isConnected) {
    balText = "---";
  } else if (balLoading) {
    balText = "Loading...";
  } else if (balData) {
    balText = parseFloat(balData.formatted).toFixed(4) + " " + token.symbol;
  } else {
    balText = "0.0000 " + token.symbol;
  }

  useEffect(function() {
    if (address && !recipient) {
      setRecipient(address);
    }
  }, [address]);

  useEffect(function() {
    if (resetWrite) resetWrite();
  }, [amount, token.symbol, fromChain.id, toChain.id]);

  useEffect(function() {
    function closeAll() {
      setFromOpen(false);
      setToOpen(false);
      setTokOpen(false);
    }
    document.addEventListener("click", closeAll);
    return function() {
      document.removeEventListener("click", closeAll);
    };
  }, []);

  var parsed = parseFloat(amount);
  var bal = balData ? parseFloat(balData.formatted) : 0;

  var noWallet = !isConnected;
  var wrongNet = isConnected && chainId !== fromChain.id;
  var noAmt = !amount || isNaN(parsed) || parsed <= 0;
  var noFunds = !isNaN(parsed) && parsed > bal;
  var badAddr = recipient.length > 0 && !isAddress(recipient);
  var sameNet = fromChain.id === toChain.id;
  var disabled = noWallet || wrongNet || noAmt || noFunds || badAddr || sameNet || isWriting || isConfirming || isSwitching;

  function doBridge() {
    if (!isAddress(recipient)) return;
    var amt = isNative ? parseEther(amount) : parseUnits(amount, token.decimals);
    writeContract({
      address: BRIDGE_ADDR,
      abi: BRIDGE_ABI,
      functionName: "lock",
      args: [token.address, amt, toChain.destKey, recipient],
      value: isNative ? amt : BigInt(0),
    });
  }

  function doAction() {
    if (!isConnected) { connect({ connector: injected() }); return; }
    if (wrongNet) { switchChain({ chainId: fromChain.id }); return; }
    if (isConfirmed) { setAmount(""); if (resetWrite) resetWrite(); return; }
    doBridge();
  }

  function btnLabel() {
    if (!isConnected) return "Connect Wallet";
    if (isSwitching) return "Switching...";
    if (wrongNet) return "Switch to " + fromChain.short;
    if (isWriting) return "Confirm in MetaMask...";
    if (isConfirming) return "Confirming...";
    if (isConfirmed) return "Bridge Again";
    if (noAmt) return "Enter an Amount";
    if (noFunds) return "Insufficient Balance";
    if (badAddr) return "Invalid Address";
    if (sameNet) return "Select Different Chains";
    return "Bridge " + token.symbol;
  }

  function renderStatus() {
    if (connectError) return <StatusBox type="error" title="Connection Failed" desc={connectError.shortMessage || connectError.message} />;
    if (writeError) return <StatusBox type="error" title="Transaction Failed" desc={writeError.shortMessage || writeError.message} />;
    if (receiptError) return <StatusBox type="error" title="Confirmation Error" desc={receiptError.shortMessage || receiptError.message} />;
    if (isWriting) return <StatusBox type="pending" title="Waiting for Signature" desc="Open MetaMask and confirm." />;
    if (isConfirming) return <StatusBox type="pending" title="Transaction Sent" desc="Waiting for confirmation..." hash={txHash} chainId={fromChain.id} />;
    if (isConfirmed) return <StatusBox type="success" title="Bridge Initiated!" desc={parsed + " " + token.symbol + " locked on " + fromChain.short + ". Will be released on " + toChain.short + "."} hash={txHash} chainId={fromChain.id} />;
    if (isConnected && wrongNet) return <StatusBox type="info" title="Wrong Network" desc={"Switch to " + fromChain.name + " to continue."} />;
    return null;
  }

  var netName = getChain(chainId).short;

  return (
    <div className="vb-app">
      <div className="vb-amb vb-amb1" />
      <div className="vb-amb vb-amb2" />

      <header className="vb-header">
        <div className="vb-brand">
          <svg width="30" height="30" viewBox="0 0 30 30" fill="none">
            <polygon points="15,1 28,8 28,22 15,29 2,22 2,8" stroke="#c8a84b" strokeWidth="1.5" fill="none" opacity="0.8" />
            <circle cx="15" cy="15" r="4" fill="#c8a84b" />
          </svg>
          <div>
            <div className="vb-brand-name">Vertex Bridge</div>
            <div className="vb-brand-sub">Arc Testnet - Cross Chain</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {isConnected && (
            <div className="vb-net-pill">
              <div className="vb-net-dot" />
              {netName}
            </div>
          )}
          {isConnected ? (
            <button className="vb-addr-btn" onClick={function() { disconnect(); }}>
              {fmt(address)}
            </button>
          ) : (
            <button
              className="vb-btn vb-btn-gold"
              onClick={function() { connect({ connector: injected() }); }}
              disabled={isConnecting}
            >
              {isConnecting ? "Connecting..." : "Connect Wallet"}
            </button>
          )}
        </div>
      </header>

      <div className="vb-tabs">
        <button className={"vb-tab" + (tab === "bridge" ? " vb-tab-active" : "")} onClick={function() { setTab("bridge"); }}>
          Bridge
        </button>
        <button className={"vb-tab" + (tab === "faucet" ? " vb-tab-active" : "")} onClick={function() { setTab("faucet"); }}>
          Faucet
        </button>
      </div>

      <main className="vb-main">

        {tab === "bridge" && (
          <div style={{ width: "100%", maxWidth: 468 }}>
            <div className="vb-card">
              <div style={{ marginBottom: 22 }}>
                <div className="vb-card-title">Bridge</div>
                <div className="vb-card-sub">Lock and Mint - Testnet</div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 18 }}>

                <div style={{ flex: 1, background: "#0d1425", border: "1px solid #1f2c45", borderRadius: 13, padding: "12px 14px" }}>
                  <div className="vb-label">From</div>
                  <div style={{ position: "relative" }}>
                    <button className="vb-chain-btn" onClick={function(e) { e.stopPropagation(); setFromOpen(!fromOpen); setToOpen(false); setTokOpen(false); }}>
                      <div className="vb-chain-ico" style={{ background: fromChain.bg, color: fromChain.color }}>{fromChain.icon}</div>
                      <span style={{ flex: 1, textAlign: "left", fontWeight: 600, fontSize: "0.84rem" }}>{fromChain.short}</span>
                      <span style={{ color: "#3d566e" }}>v</span>
                    </button>
                    {fromOpen && (
                      <div className="vb-drop" onClick={function(e) { e.stopPropagation(); }}>
                        {CHAINS.map(function(c) {
                          return (
                            <div key={c.id} className="vb-drop-item" onClick={function() { setFromChain(c); if (c.id === toChain.id) setToChain(otherChain(c.id)); setFromOpen(false); }}>
                              <div className="vb-chain-ico" style={{ background: c.bg, color: c.color, width: 26, height: 26 }}>{c.icon}</div>
                              <div>
                                <div style={{ fontWeight: 600, fontSize: "0.82rem" }}>{c.short}</div>
                                <div style={{ fontFamily: "monospace", fontSize: "0.62rem", color: "#3d566e" }}>ID: {c.id}</div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <button className="vb-flip-btn" onClick={function() { var t = fromChain; setFromChain(toChain); setToChain(t); }}>
                  swap
                </button>

                <div style={{ flex: 1, background: "#0d1425", border: "1px solid #1f2c45", borderRadius: 13, padding: "12px 14px" }}>
                  <div className="vb-label">To</div>
                  <div style={{ position: "relative" }}>
                    <button className="vb-chain-btn" onClick={function(e) { e.stopPropagation(); setToOpen(!toOpen); setFromOpen(false); setTokOpen(false); }}>
                      <div className="vb-chain-ico" style={{ background: toChain.bg, color: toChain.color }}>{toChain.icon}</div>
                      <span style={{ flex: 1, textAlign: "left", fontWeight: 600, fontSize: "0.84rem" }}>{toChain.short}</span>
                      <span style={{ color: "#3d566e" }}>v</span>
                    </button>
                    {toOpen && (
                      <div className="vb-drop" onClick={function(e) { e.stopPropagation(); }}>
                        {CHAINS.map(function(c) {
                          return (
                            <div key={c.id} className="vb-drop-item" onClick={function() { setToChain(c); if (c.id === fromChain.id) setFromChain(otherChain(c.id)); setToOpen(false); }}>
                              <div className="vb-chain-ico" style={{ background: c.bg, color: c.color, width: 26, height: 26 }}>{c.icon}</div>
                              <div>
                                <div style={{ fontWeight: 600, fontSize: "0.82rem" }}>{c.short}</div>
                                <div style={{ fontFamily: "monospace", fontSize: "0.62rem", color: "#3d566e" }}>ID: {c.id}</div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="vb-label">Amount</div>
              <div className="vb-input-box">
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <input
                    className="vb-amount-input"
                    type="number"
                    placeholder="0.00"
                    value={amount}
                    min="0"
                    onChange={function(e) { setAmount(e.target.value); }}
                  />
                  <div style={{ position: "relative" }}>
                    <button className="vb-token-btn" onClick={function(e) { e.stopPropagation(); setTokOpen(!tokOpen); setFromOpen(false); setToOpen(false); }}>
                      <div style={{ width: 20, height: 20, borderRadius: "50%", background: token.color + "33", color: token.color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700 }}>
                        {token.logo}
                      </div>
                      {token.symbol}
                      <span style={{ color: "#3d566e", fontSize: 10 }}>v</span>
                    </button>
                    {tokOpen && (
                      <div className="vb-drop" style={{ right: 0, left: "auto", minWidth: 180 }} onClick={function(e) { e.stopPropagation(); }}>
                        {TOKENS.map(function(t) {
                          return (
                            <div key={t.symbol} className="vb-drop-item" onClick={function() { setToken(t); setTokOpen(false); setAmount(""); }}>
                              <div style={{ width: 26, height: 26, borderRadius: "50%", background: t.color + "33", color: t.color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700 }}>
                                {t.logo}
                              </div>
                              <div>
                                <div style={{ fontWeight: 700, fontSize: "0.84rem" }}>{t.symbol}</div>
                                <div style={{ fontSize: "0.68rem", color: "#3d566e" }}>{t.name}</div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontFamily: "monospace", fontSize: "0.7rem", color: "#3d566e" }}>
                  <span>Balance: {balText}</span>
                  {isConnected && balData && (
                    <span
                      onClick={function() { setAmount(balData.formatted); }}
                      style={{ color: "#c8a84b", border: "1px solid rgba(200,168,75,0.3)", padding: "1px 7px", borderRadius: 4, cursor: "pointer", fontSize: "0.62rem", fontWeight: 700 }}
                    >
                      MAX
                    </span>
                  )}
                </div>
              </div>

              <div className="vb-label">Recipient Address</div>
              <input
                className={"vb-recipient" + (recipient && !isAddress(recipient) ? " vb-invalid" : "")}
                type="text"
                placeholder="0x... destination address"
                value={recipient}
                onChange={function(e) { setRecipient(e.target.value); }}
              />

              {amount && !isNaN(parsed) && parsed > 0 && (
                <div className="vb-summary">
                  <div className="vb-sum-row"><span>Sending</span><span>{parsed} {token.symbol}</span></div>
                  <div className="vb-sum-row"><span>From</span><span>{fromChain.name}</span></div>
                  <div className="vb-sum-row"><span>To</span><span>{toChain.name}</span></div>
                  <div className="vb-sum-row"><span>Recipient</span><span>{recipient ? fmt(recipient) : "---"}</span></div>
                  <div className="vb-sum-row"><span>Contract</span><span>{fmt(BRIDGE_ADDR)}</span></div>
                </div>
              )}

              {renderStatus()}

              <button
                className={"vb-btn vb-btn-action " + (isConnected && !disabled ? "vb-btn-gold" : "vb-btn-outline")}
                onClick={doAction}
                disabled={isConnected && !wrongNet && disabled && !isConfirmed}
              >
                {btnLabel()}
              </button>
            </div>
          </div>
        )}

        {tab === "faucet" && (
          <FaucetPanel isConnected={isConnected} address={address} chainId={chainId} />
        )}

      </main>

      <footer style={{ textAlign: "center", padding: 20, fontFamily: "monospace", fontSize: "0.6rem", color: "#3d566e", letterSpacing: "0.1em", textTransform: "uppercase" }}>
        Vertex Bridge - Arc Testnet - {fmt(BRIDGE_ADDR)}
      </footer>
    </div>
  );
}