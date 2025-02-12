import React, { useState, useEffect, useRef } from 'react';
import { Client, xrpToDrops } from 'xrpl';
import { XRPScanLink } from './XRPScanLink';

export function MagicAI({ wallet, network }) {
  const [input, setInput] = useState('');
  const [chatHistory, setChatHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activityLog, setActivityLog] = useState([]);
  const [showActivityLog, setShowActivityLog] = useState(false);
  const [showCommands, setShowCommands] = useState(false);
  const [filteredCommands, setFilteredCommands] = useState([]);
  const chatEndRef = useRef(null);
  const inputRef = useRef(null);
  const dropdownRef = useRef(null);
  
  // Add response time tracking
  const [startTime, setStartTime] = useState(null);
  const [lastResponseTime, setLastResponseTime] = useState(null);

  // Auto-scroll to bottom when chat history updates
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatHistory]);

  // Add effect to handle clicking outside dropdown
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target) &&
          !inputRef.current.contains(event.target)) {
        setShowCommands(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Add effect to filter commands based on input
  useEffect(() => {
    if (input) {
      const filtered = Object.entries(commands)
        .filter(([cmd]) => cmd.startsWith(input.split(' ')[0]))
        .map(([cmd, details]) => ({
          command: cmd,
          description: details.description
        }));
      setFilteredCommands(filtered);
    } else {
      setFilteredCommands(Object.entries(commands).map(([cmd, details]) => ({
        command: cmd,
        description: details.description
      })));
    }
  }, [input]);

  // Add effect to maintain focus
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, [chatHistory]); // Re-focus after chat history updates

  const handleCommandSelect = (command) => {
    setInput(command);
    setShowCommands(false);
    inputRef.current.focus();
  };

  const addToActivityLog = (activity) => {
    setActivityLog(prev => [{
      id: Date.now(),
      timestamp: new Date().toISOString(),
      ...activity
    }, ...prev]);
  };

  const formatActivityMessage = (activity) => {
    if (activity.hash) {
      return (
        <div className="flex flex-col gap-1">
          <span>{activity.message}</span>
          <div className="text-sm">
            <XRPScanLink 
              type="tx" 
              value={activity.hash} 
              network={network}
              className="text-green-400 hover:text-green-300" 
            />
          </div>
        </div>
      );
    }
    return activity.message;
  };

  const addToChatHistory = (message, type = 'user') => {
    setChatHistory(prev => [...prev, {
      id: Date.now(),
      type,
      message,
      timestamp: new Date().toISOString()
    }]);
  };

  const commands = {
    help: {
      description: 'Show available commands',
      execute: async () => {
        return `✨ Magic AI Commands\n\n` +
               `🔍 Account & Balance\n` +
               `• balance\n  Check wallet balance\n` +
               `• account\n  Show account information\n` +
               `• transactions\n  Show recent transactions\n\n` +
               
               `💱 Payments & Transfers\n` +
               `• send <amount> <currency> <destination>\n` +
               `  Send XRP or tokens (e.g., send 100 XRP rNe...123)\n` +
               `  Supported tokens: XRP, MINT, MAGIC, MAGICIAN, WIZARD, SHAMAN\n\n` +
               
               `🌐 Network & Server\n` +
               `• server\n  Show server information\n` +
               `• channels\n  Show payment channels\n` +
               `• bridge\n  Show cross-chain bridge status\n\n` +
               
               `💱 Trading & Finance\n` +
               `• amm\n  Show AMM (Automated Market Maker) information\n` +
               `• swap\n  Show DEX swap information\n` +
               `• stake\n  Show staking information\n\n` +
               
               `🎨 NFTs & Tokens\n` +
               `• mint\n  Mint a new NFT token\n` +
               `• checks\n  Show account checks\n` +
               `• tickets\n  Show account tickets\n\n` +
               
               `🔐 Security & Access\n` +
               `• hooks\n  Show account hooks\n` +
               `• signers\n  Show account signers\n\n` +
               
               `⚙️ Chat Controls\n` +
               `• help\n  Show this help message\n` +
               `• clear\n  Clear chat history`;
      }
    },

    clear: {
      description: 'Clear chat history',
      execute: async () => {
        setChatHistory([]);
        return '🧹 Chat history cleared!';
      }
    },

    balance: {
      description: 'Show wallet balance',
      execute: async () => {
        const client = new Client(
          network === 'mainnet' 
            ? "wss://xrplcluster.com" 
            : "wss://s.altnet.rippletest.net:51233"
        );
        await client.connect();
        const balance = await client.getXrpBalance(wallet.address);
        await client.disconnect();
        
        addToActivityLog({
          type: 'BALANCE_CHECK',
          message: `Checked balance: ${balance} XRP`
        });

        return `💰 Wallet Balance\n\n• Amount: ${balance} XRP\n• Network: ${network}\n• Status: Active`;
      }
    },

    account: {
      description: 'Show account information',
      execute: async () => {
        const client = new Client(
          network === 'mainnet' 
            ? "wss://xrplcluster.com" 
            : "wss://s.altnet.rippletest.net:51233"
        );
        await client.connect();
        const response = await client.request({
          command: 'account_info',
          account: wallet.address,
          ledger_index: 'validated'
        });
        await client.disconnect();
        
        const info = response.result.account_data;
        
        addToActivityLog({
          type: 'ACCOUNT_INFO',
          message: 'Retrieved account information'
        });

        return `🏦 Account Information\n\n` +
          `• Address\n  ${info.Account}\n\n` +
          `• Balance\n  ${info.Balance / 1000000} XRP\n\n` +
          `• Sequence\n  ${info.Sequence}\n\n` +
          `• Owner Count\n  ${info.OwnerCount}`;
      }
    },

    transactions: {
      description: 'Show recent transactions',
      execute: async () => {
        const client = new Client(
          network === 'mainnet' 
            ? "wss://xrplcluster.com" 
            : "wss://s.altnet.rippletest.net:51233"
        );
        await client.connect();
        const response = await client.request({
          command: 'account_tx',
          account: wallet.address,
          limit: 5
        });
        await client.disconnect();

        const transactions = response.result.transactions;
        
        addToActivityLog({
          type: 'TRANSACTIONS',
          message: 'Retrieved recent transactions'
        });

        return `📝 Recent Transactions\n\n${
          transactions.map((tx, i) => 
            `• Transaction ${i + 1}\n` +
            `  ◦ Type: ${tx.tx.TransactionType}\n` +
            `  ◦ Hash: ${tx.tx.hash}\n` +
            `  ◦ Result: ${tx.meta.TransactionResult}\n` +
            `  ◦ Date: ${new Date(tx.tx.date).toLocaleString()}\n`
          ).join('\n')
        }`;
      }
    },

    server: {
      description: 'Show server information',
      execute: async () => {
        const client = new Client(
          network === 'mainnet' 
            ? "wss://xrplcluster.com" 
            : "wss://s.altnet.rippletest.net:51233"
        );
        await client.connect();
        const response = await client.request({
          command: 'server_info'
        });
        await client.disconnect();
        
        const info = response.result.info;
        
        addToActivityLog({
          type: 'SERVER_INFO',
          message: 'Retrieved server information'
        });

        return `🖥️ Server Information\n\n` +
          `• Build Version\n  ${info.build_version}\n\n` +
          `• Complete Ledgers\n  ${info.complete_ledgers}\n\n` +
          `• Network\n  ${network}\n\n` +
          `• Validated Ledger\n` +
          `  ◦ Sequence: ${info.validated_ledger.seq}\n` +
          `  ◦ Age: ${info.validated_ledger.age} seconds\n` +
          `  ◦ Base Fee: ${info.validated_ledger.base_fee_xrp} XRP`;
      }
    },

    mint: {
      description: 'Mint a new NFT token',
      execute: async () => {
        const client = new Client(
          network === 'mainnet' 
            ? "wss://xrplcluster.com" 
            : "wss://s.altnet.rippletest.net:51233"
        );
        await client.connect();

        const tx = {
          TransactionType: "NFTokenMint",
          Account: wallet.address,
          URI: Buffer.from("https://example.com/nft.json").toString('hex').toUpperCase(),
          Flags: 8,
          NFTokenTaxon: 0
        };

        const prepared = await client.autofill(tx);
        const signed = wallet.sign(prepared);
        const result = await client.submitAndWait(signed.tx_blob);
        
        await client.disconnect();

        addToActivityLog({
          type: 'NFT_MINT',
          message: 'Minted new NFT token'
        });

        return `🎨 NFT Minted Successfully\n\n` +
               `• Transaction Hash\n  ${result.result.hash}\n\n` +
               `• Status\n  ${result.result.meta.TransactionResult}\n\n` +
               `• Token ID\n  ${result.result.meta.nftoken_id}`;
      }
    },

    amm: {
      description: 'Show AMM (Automated Market Maker) information',
      execute: async () => {
        const client = new Client(
          network === 'mainnet' 
            ? "wss://xrplcluster.com" 
            : "wss://s.altnet.rippletest.net:51233"
        );
        await client.connect();

        const response = await client.request({
          command: "amm_info",
          asset: { currency: "XRP" },
          asset2: {
            currency: "USD",
            issuer: "rvYAfWj5gh67oV6fW32ZzP3Aw4Eubs59B"
          }
        });

        await client.disconnect();

        addToActivityLog({
          type: 'AMM_INFO',
          message: 'Retrieved AMM information'
        });

        const info = response.result;
        return `💱 AMM Information\n\n` +
               `• Pool\n  ◦ Asset 1: XRP\n  ◦ Asset 2: USD\n\n` +
               `• Liquidity\n  ◦ XRP: ${info.amount}\n  ◦ USD: ${info.amount2}\n\n` +
               `• Trading Fee\n  ${info.trading_fee}%`;
      }
    },

    bridge: {
      description: 'Show cross-chain bridge status',
      execute: async () => {
        const client = new Client(
          network === 'mainnet' 
            ? "wss://xrplcluster.com" 
            : "wss://s.altnet.rippletest.net:51233"
        );
        await client.connect();

        const response = await client.request({
          command: "gateway_balances",
          account: "rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh",
          strict: true
        });

        await client.disconnect();

        addToActivityLog({
          type: 'BRIDGE_STATUS',
          message: 'Retrieved bridge status'
        });

        return `🌉 Bridge Status\n\n` +
               `• Obligations\n${
                 Object.entries(response.result.obligations || {})
                   .map(([currency, amount]) => 
                     `  ◦ ${currency}: ${amount}`)
                   .join('\n')
               }`;
      }
    },

    stake: {
      description: 'Show staking information',
      execute: async () => {
        const client = new Client(
          network === 'mainnet' 
            ? "wss://xrplcluster.com" 
            : "wss://s.altnet.rippletest.net:51233"
        );
        await client.connect();

        const hooks = await client.request({
          command: "account_objects",
          account: wallet.address,
          type: "hook"
        });

        await client.disconnect();

        addToActivityLog({
          type: 'STAKE_INFO',
          message: 'Retrieved staking information'
        });

        return `🔒 Staking Information\n\n` +
               `• Active Stakes\n${
                 hooks.result.account_objects
                   .map((hook, i) => 
                     `• Stake ${i + 1}\n` +
                     `  ◦ Amount: ${hook.Amount} XRP\n` +
                     `  ◦ Duration: ${hook.Duration} seconds`)
                   .join('\n\n')
               }`;
      }
    },

    'send': {
      description: 'Send XRP or tokens to an address',
      execute: async (args) => {
        if (!args || args.length < 3) {
          return `❌ Usage: send <amount> <currency> <destination>\n` +
                 `Example: send 100 XRP rNe...123\n` +
                 `Example: send 50 MINT rNe...123\n` +
                 `Example: send 25 MAGIC rNe...123`;
        }

        const [amount, currency, destination] = args;
        
        try {
          const client = new Client(
            network === 'mainnet' 
              ? "wss://xrplcluster.com" 
              : "wss://s.altnet.rippletest.net:51233"
          );
          await client.connect();

          // Get currency info
          const currencyInfo = getCurrencyInfo(
            Buffer.from(currency).toString('hex').toUpperCase().padEnd(40, '0'),
            KNOWN_ISSUERS[currency]
          );

          // Create payment transaction
          const tx = {
            TransactionType: "Payment",
            Account: wallet.address,
            Destination: destination,
            Amount: currency === 'XRP' 
              ? xrpToDrops(amount)
              : {
                  currency: currency,
                  issuer: currencyInfo.issuer || KNOWN_ISSUERS[currency],
                  value: amount.toString()
                }
          };

          const prepared = await client.autofill(tx);
          const signed = wallet.sign(prepared);
          const result = await client.submitAndWait(signed.tx_blob);

          await client.disconnect();

          if (result.result.meta.TransactionResult === "tesSUCCESS") {
            // Add to activity log with transaction hash
            addToActivityLog({
              type: 'PAYMENT_SENT',
              message: `Sent ${amount} ${currency} to ${destination}`,
              hash: result.result.hash,
              amount,
              currency,
              destination
            });

            return `🔄 Transaction Details\n\n` +
                   `📤 Sent ${amount} ${currency}\n` +
                   `📥 To ${destination}\n\n` +
                   `✅ Status: Confirmed\n` +
                   `🔗 Hash: ${result.result.hash}\n` +
                   `⏰ ${new Date().toLocaleString()}`;
          } else {
            throw new Error(result.result.meta.TransactionResult);
          }
        } catch (error) {
          throw new Error(`Transaction failed: ${error.message}`);
        }
      }
    },

    'swap': {
      description: 'Swap between tokens',
      execute: async (args) => {
        if (!args || args.length < 4) {
          return `❌ Usage: swap <amount> <from_currency> to <to_currency>\n` +
                 `Example: swap 100 XRP to USD\n` +
                 `Example: swap 50 USD to XRP`;
        }

        const [amount, fromCurrency, _, toCurrency] = args;

        // Simulate a swap transaction
        return `🔄 Swap Details\n\n` +
               `📤 ${amount} ${fromCurrency} to\n` +
               `📥 ${amount} ${toCurrency}\n\n` +
               `⏳ Status: Pending\n` +
               `⚡ Rate: 1 ${fromCurrency} = 1 ${toCurrency}\n` +
               `⏰ ${new Date().toLocaleString()}`;
      }
    },

    hooks: {
      description: 'Show account hooks',
      execute: async () => {
        const client = new Client(
          network === 'mainnet' 
            ? "wss://xrplcluster.com" 
            : "wss://s.altnet.rippletest.net:51233"
        );
        await client.connect();

        const response = await client.request({
          command: "account_objects",
          account: wallet.address,
          type: "hook"
        });

        await client.disconnect();

        addToActivityLog({
          type: 'HOOKS',
          message: 'Retrieved account hooks'
        });

        return `🪝 Account Hooks\n\n${
          response.result.account_objects
            .map((hook, i) => 
              `• Hook ${i + 1}\n` +
              `  ◦ Name: ${hook.HookNamespace}\n` +
              `  ◦ Parameters: ${hook.HookParameters}\n` +
              `  ◦ State: ${hook.HookState}`)
            .join('\n\n')
        }`;
      }
    },

    channels: {
      description: 'Show payment channels',
      execute: async () => {
        const client = new Client(
          network === 'mainnet' 
            ? "wss://xrplcluster.com" 
            : "wss://s.altnet.rippletest.net:51233"
        );
        await client.connect();

        const response = await client.request({
          command: "account_channels",
          account: wallet.address
        });

        await client.disconnect();

        addToActivityLog({
          type: 'CHANNELS',
          message: 'Retrieved payment channels'
        });

        return `📡 Payment Channels\n\n${
          response.result.channels
            .map((channel, i) => 
              `• Channel ${i + 1}\n` +
              `  ◦ Destination: ${channel.destination}\n` +
              `  ◦ Amount: ${channel.amount} XRP\n` +
              `  ◦ Balance: ${channel.balance} XRP`)
            .join('\n\n')
        }`;
      }
    }
  };

  const handleCommand = async (input) => {
    const [command, ...args] = input.split(' ');
    setStartTime(Date.now());
    
    if (commands[command]) {
      setLoading(true);
      try {
        const result = await commands[command].execute(args);
        const endTime = Date.now();
        const responseTime = endTime - startTime;
        setLastResponseTime(responseTime);
        
        addToChatHistory(result, 'system');
      } catch (error) {
        addToChatHistory(`❌ Error: ${error.message}`, 'error');
      } finally {
        setLoading(false);
      }
    } else {
      addToChatHistory('❌ Unknown command. Type "help" to see available commands.', 'error');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    // Close the dropdown when submitting
    setShowCommands(false);
    
    addToChatHistory(input);
    const currentInput = input;
    setInput('');
    await handleCommand(currentInput);
    
    // Focus input after submission
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  return (
    <div className="bg-gray-900/50 backdrop-blur-lg rounded-lg border border-gray-700/50 shadow-lg">
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-white">Magic AI Terminal</h2>
          <div className="flex items-center gap-4">
            {lastResponseTime && (
              <span className="text-sm text-gray-400">
                Last response: {(lastResponseTime / 1000).toFixed(2)}s
              </span>
            )}
            <button
              onClick={() => setShowActivityLog(!showActivityLog)}
              className="text-gray-400 hover:text-gray-300 transition-colors"
            >
              {showActivityLog ? 'Hide Activity' : 'Show Activity'}
            </button>
          </div>
        </div>

        <div className="flex gap-6">
          {/* Main Chat Window */}
          <div className={`flex-1 transition-all duration-300 ${showActivityLog ? 'w-2/3' : 'w-full'}`}>
            <div className="h-[500px] bg-gray-800/50 backdrop-blur-lg rounded-lg p-4 mb-4 overflow-y-auto font-mono border border-gray-700/50">
              {chatHistory.map((msg) => (
                <div
                  key={msg.id}
                  className={`mb-4 ${
                    msg.type === 'user'
                      ? 'text-green-400'
                      : msg.type === 'error'
                      ? 'text-red-400'
                      : 'text-gray-300'
                  }`}
                >
                  {msg.type === 'user' ? (
                    <div className="flex items-center gap-2 text-sm">
                      <span className="text-gray-500">❯</span>
                      <span className="text-green-400">{msg.message}</span>
                    </div>
                  ) : (
                    <div className="bg-gray-900/50 rounded-lg p-3 border border-gray-700/30">
                      <pre className="whitespace-pre-wrap">{msg.message}</pre>
                      <div className="mt-2 text-xs text-gray-500">
                        {new Date(msg.timestamp).toLocaleString()}
                      </div>
                    </div>
                  )}
                </div>
              ))}
              {loading && (
                <div className="flex items-center gap-2 text-gray-400">
                  <div className="animate-spin">⚡</div>
                  <span>Processing...</span>
                </div>
              )}
              {/* Invisible element for auto-scrolling */}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={handleSubmit} className="relative">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowCommands(!showCommands)}
                  className="absolute left-2 top-1/2 -translate-y-1/2 p-2 text-gray-400 hover:text-gray-300 transition-colors"
                >
                  <svg 
                    className={`w-4 h-4 transition-transform duration-200 ${showCommands ? 'rotate-180' : ''}`} 
                    fill="none" 
                    stroke="currentColor" 
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    setShowCommands(true);
                  }}
                  onFocus={() => setShowCommands(true)}
                  placeholder="Enter a command (type 'help' for commands)..."
                  className="w-full bg-gray-800/50 border border-gray-700/50 rounded-lg pl-12 pr-16 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-green-500/50 focus:ring-1 focus:ring-green-500/20 font-mono"
                />

                <button
                  type="submit"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-gray-400 hover:text-gray-300 transition-colors"
                >
                  <svg 
                    className="w-4 h-4" 
                    fill="none" 
                    stroke="currentColor" 
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 5l7 7-7 7M5 5l7 7-7 7" />
                  </svg>
                </button>
              </div>

              {showCommands && filteredCommands.length > 0 && (
                <div 
                  ref={dropdownRef}
                  className="absolute bottom-full left-0 right-0 mb-2 bg-gray-800/95 backdrop-blur-lg rounded-lg border border-gray-700/50 shadow-lg max-h-48 overflow-y-auto"
                >
                  {filteredCommands.map(({ command, description }) => (
                    <button
                      key={command}
                      type="button"
                      onClick={() => handleCommandSelect(command)}
                      className="w-full px-4 py-2 text-left hover:bg-gray-700/50 focus:bg-gray-700/50 focus:outline-none"
                    >
                      <span className="text-green-400">{command}</span>
                      <span className="text-gray-400 ml-2">{description}</span>
                    </button>
                  ))}
                </div>
              )}
            </form>
          </div>

          {/* Activity Log */}
          {showActivityLog && (
            <div className="w-1/3 h-[500px] bg-gray-800/50 backdrop-blur-lg rounded-lg p-4 overflow-y-auto border border-gray-700/50">
              <h3 className="text-lg font-semibold text-white mb-4">Activity Log</h3>
              {activityLog.map((activity) => (
                <div key={activity.id} className="mb-4">
                  <div className="text-gray-300">
                    {formatActivityMessage(activity)}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    {new Date(activity.timestamp).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}