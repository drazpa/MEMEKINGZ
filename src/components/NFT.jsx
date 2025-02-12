import React, { useState, useEffect } from 'react';
import { Client } from 'xrpl';
import toast from 'react-hot-toast';
import { XRPScanLink } from './XRPScanLink';

export function NFT({ wallet, network }) {
  const [nfts, setNfts] = useState([]);
  const [nftOffers, setNftOffers] = useState([]);
  const [incomingNFTs, setIncomingNFTs] = useState([]);
  const [outgoingNFTs, setOutgoingNFTs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedNFT, setSelectedNFT] = useState(null);
  const [recipientAddress, setRecipientAddress] = useState('');
  const [showSendModal, setShowSendModal] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('nfts');

  useEffect(() => {
    if (wallet) {
      fetchNFTs();
      fetchIncomingNFTs();
      fetchOutgoingNFTs();
    }
  }, [wallet]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      if (activeTab === 'nfts') {
        await fetchNFTs();
      } else if (activeTab === 'offers') {
        await fetchNFTs();
      } else if (activeTab === 'incoming') {
        await fetchIncomingNFTs();
      } else if (activeTab === 'outgoing') {
        await fetchOutgoingNFTs();
      }
      toast.success('Refreshed successfully');
    } catch (error) {
      console.error('Error refreshing:', error);
      toast.error('Error refreshing: ' + error.message);
    } finally {
      setRefreshing(false);
    }
  };

  const fetchNFTs = async () => {
    if (!wallet) return;

    try {
      setRefreshing(true);
      const client = new Client(
        network === 'mainnet' 
          ? "wss://xrplcluster.com" 
          : "wss://s.altnet.rippletest.net:51233"
      );
      await client.connect();

      const nftResponse = await client.request({
        command: "account_nfts",
        account: wallet.address
      });

      const nftsWithMetadata = await Promise.all(
        nftResponse.result.account_nfts.map(async (nft) => {
          try {
            if (nft.URI) {
              const uriData = Buffer.from(nft.URI, 'hex').toString();
              if (uriData.startsWith('http')) {
                const response = await fetch(uriData);
                const metadata = await response.json();
                return { ...nft, metadata };
              }
            }
            return nft;
          } catch (error) {
            console.error('Error fetching NFT metadata:', error);
            return nft;
          }
        })
      );

      setNfts(nftsWithMetadata);

      const allOffers = [];
      for (const nft of nftsWithMetadata) {
        try {
          const buyOffersResponse = await client.request({
            command: "nft_buy_offers",
            nft_id: nft.NFTokenID
          });

          if (buyOffersResponse.result.offers) {
            allOffers.push(...buyOffersResponse.result.offers.map(offer => ({
              ...offer,
              nft_id: nft.NFTokenID,
              metadata: nft.metadata,
              type: 'buy'
            })));
          }
        } catch (error) {
          console.error(`Error fetching offers for NFT ${nft.NFTokenID}:`, error);
        }
      }

      setNftOffers(allOffers);
      await client.disconnect();
    } catch (error) {
      console.error('Error fetching NFTs:', error);
      toast.error('Error fetching NFTs: ' + error.message);
    } finally {
      setRefreshing(false);
    }
  };

  const fetchIncomingNFTs = async () => {
    if (!wallet) return;

    try {
      setRefreshing(true);
      const client = new Client(
        network === 'mainnet' 
          ? "wss://xrplcluster.com" 
          : "wss://s.altnet.rippletest.net:51233"
      );
      await client.connect();

      const response = await client.request({
        command: "account_objects",
        account: wallet.address,
        type: "nft_offer",
        ledger_index: "validated"
      });

      if (response.result.account_objects) {
        const incomingOffers = await Promise.all(
          response.result.account_objects
            .filter(obj => obj.Destination === wallet.address)
            .map(async (offer) => {
              try {
                const nftResponse = await client.request({
                  command: "nft_info",
                  nft_id: offer.NFTokenID
                });

                let metadata = {};
                if (nftResponse.result?.uri) {
                  const uriData = Buffer.from(nftResponse.result.uri, 'hex').toString();
                  if (uriData.startsWith('http')) {
                    try {
                      const metadataResponse = await fetch(uriData);
                      metadata = await metadataResponse.json();
                    } catch (error) {
                      console.error('Error fetching NFT metadata:', error);
                    }
                  }
                }

                return {
                  ...offer,
                  nft_id: offer.NFTokenID,
                  metadata,
                  type: 'incoming',
                  owner: offer.Owner,
                  amount: offer.Amount,
                  nft_offer_index: offer.index
                };
              } catch (error) {
                console.error('Error processing NFT offer:', error);
                return {
                  ...offer,
                  nft_id: offer.NFTokenID,
                  type: 'incoming',
                  owner: offer.Owner,
                  amount: offer.Amount,
                  nft_offer_index: offer.index
                };
              }
            })
        );

        setIncomingNFTs(incomingOffers);
      }

      await client.disconnect();
    } catch (error) {
      console.error('Error fetching incoming NFTs:', error);
      toast.error('Error fetching incoming NFTs: ' + error.message);
    } finally {
      setRefreshing(false);
    }
  };

  const fetchOutgoingNFTs = async () => {
    if (!wallet) return;

    try {
      setRefreshing(true);
      const client = new Client(
        network === 'mainnet' 
          ? "wss://xrplcluster.com" 
          : "wss://s.altnet.rippletest.net:51233"
      );
      await client.connect();

      const response = await client.request({
        command: "account_objects",
        account: wallet.address,
        type: "nft_offer",
        ledger_index: "validated"
      });

      if (response.result.account_objects) {
        const outgoingOffers = await Promise.all(
          response.result.account_objects
            .filter(obj => obj.Owner === wallet.address)
            .map(async (offer) => {
              try {
                const nftResponse = await client.request({
                  command: "nft_info",
                  nft_id: offer.NFTokenID
                });

                let metadata = {};
                if (nftResponse.result?.uri) {
                  const uriData = Buffer.from(nftResponse.result.uri, 'hex').toString();
                  if (uriData.startsWith('http')) {
                    try {
                      const metadataResponse = await fetch(uriData);
                      metadata = await metadataResponse.json();
                    } catch (error) {
                      console.error('Error fetching NFT metadata:', error);
                    }
                  }
                }

                return {
                  ...offer,
                  nft_id: offer.NFTokenID,
                  metadata,
                  type: 'outgoing',
                  destination: offer.Destination,
                  amount: offer.Amount,
                  nft_offer_index: offer.index
                };
              } catch (error) {
                console.error('Error processing NFT offer:', error);
                return {
                  ...offer,
                  nft_id: offer.NFTokenID,
                  type: 'outgoing',
                  destination: offer.Destination,
                  amount: offer.Amount,
                  nft_offer_index: offer.index
                };
              }
            })
        );

        setOutgoingNFTs(outgoingOffers);
      }

      await client.disconnect();
    } catch (error) {
      console.error('Error fetching outgoing NFTs:', error);
      toast.error('Error fetching outgoing NFTs: ' + error.message);
    } finally {
      setRefreshing(false);
    }
  };

  const acceptNFTOffer = async (offer) => {
    if (!wallet) return;

    try {
      setLoading(true);
      const client = new Client(
        network === 'mainnet' 
          ? "wss://xrplcluster.com" 
          : "wss://s.altnet.rippletest.net:51233"
      );
      await client.connect();

      const tx = {
        TransactionType: "NFTokenAcceptOffer",
        Account: wallet.address,
        NFTokenSellOffer: offer.nft_offer_index
      };

      const prepared = await client.autofill(tx);
      const signed = wallet.sign(prepared);
      const result = await client.submitAndWait(signed.tx_blob);

      if (result.result.meta.TransactionResult === "tesSUCCESS") {
        toast.success('NFT offer accepted successfully!');
        fetchNFTs();
        fetchIncomingNFTs();
      } else {
        throw new Error(result.result.meta.TransactionResult);
      }

      await client.disconnect();
    } catch (error) {
      toast.error('Error accepting NFT offer: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const cancelNFTOffer = async (offer) => {
    if (!wallet) return;

    try {
      setLoading(true);
      const client = new Client(
        network === 'mainnet' 
          ? "wss://xrplcluster.com" 
          : "wss://s.altnet.rippletest.net:51233"
      );
      await client.connect();

      const tx = {
        TransactionType: "NFTokenCancelOffer",
        Account: wallet.address,
        NFTokenOffers: [offer.nft_offer_index]
      };

      const prepared = await client.autofill(tx);
      const signed = wallet.sign(prepared);
      const result = await client.submitAndWait(signed.tx_blob);

      if (result.result.meta.TransactionResult === "tesSUCCESS") {
        toast.success('NFT offer cancelled successfully!');
        fetchOutgoingNFTs();
      } else {
        throw new Error(result.result.meta.TransactionResult);
      }

      await client.disconnect();
    } catch (error) {
      toast.error('Error cancelling NFT offer: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const sendNFT = async () => {
    if (!wallet || !selectedNFT || !recipientAddress) return;

    try {
      setLoading(true);
      const client = new Client(
        network === 'mainnet' 
          ? "wss://xrplcluster.com" 
          : "wss://s.altnet.rippletest.net:51233"
      );
      await client.connect();

      const tx = {
        TransactionType: "NFTokenCreateOffer",
        Account: wallet.address,
        NFTokenID: selectedNFT.NFTokenID,
        Destination: recipientAddress,
        Amount: "0",
        Flags: 1
      };

      const prepared = await client.autofill(tx);
      const signed = wallet.sign(prepared);
      const result = await client.submitAndWait(signed.tx_blob);

      if (result.result.meta.TransactionResult === "tesSUCCESS") {
        toast.success('NFT transfer offer created successfully!');
        setShowSendModal(false);
        setSelectedNFT(null);
        setRecipientAddress('');
        fetchNFTs();
      } else {
        throw new Error(result.result.meta.TransactionResult);
      }

      await client.disconnect();
    } catch (error) {
      toast.error('Error sending NFT: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const mintNFT = async (uri) => {
    if (!wallet) return;

    try {
      setLoading(true);
      const client = new Client(
        network === 'mainnet' 
          ? "wss://xrplcluster.com" 
          : "wss://s.altnet.rippletest.net:51233"
      );
      await client.connect();

      const uriHex = Buffer.from(uri).toString('hex').toUpperCase();

      const tx = {
        TransactionType: "NFTokenMint",
        Account: wallet.address,
        URI: uriHex,
        Flags: 8,
        NFTokenTaxon: 0
      };

      const prepared = await client.autofill(tx);
      const signed = wallet.sign(prepared);
      const result = await client.submitAndWait(signed.tx_blob);

      if (result.result.meta.TransactionResult === "tesSUCCESS") {
        toast.success('NFT minted successfully!');
        fetchNFTs();
      } else {
        throw new Error(result.result.meta.TransactionResult);
      }

      await client.disconnect();
    } catch (error) {
      toast.error('Error minting NFT: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-gray-900/50 backdrop-blur-lg rounded-lg border border-gray-700/50 p-4">
        <div className="flex justify-between items-center">
          <div className="flex space-x-4 border-b border-gray-700/50">
            {['nfts', 'offers', 'incoming', 'outgoing'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`pb-2 px-4 relative transition-all duration-200 ${
                  activeTab === tab
                    ? 'border-b-2 border-green-500 text-green-400'
                    : 'text-gray-400 hover:text-gray-300'
                }`}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
                {(tab === 'offers' && nftOffers.length > 0) && (
                  <span className="absolute -top-1 -right-1 px-2 py-0.5 bg-green-500 text-white text-xs rounded-full">
                    {nftOffers.length}
                  </span>
                )}
                {(tab === 'incoming' && incomingNFTs.length > 0) && (
                  <span className="absolute -top-1 -right-1 px-2 py-0.5 bg-green-500 text-white text-xs rounded-full">
                    {incomingNFTs.length}
                  </span>
                )}
                {(tab === 'outgoing' && outgoingNFTs.length > 0) && (
                  <span className="absolute -top-1 -right-1 px-2 py-0.5 bg-green-500 text-white text-xs rounded-full">
                    {outgoingNFTs.length}
                  </span>
                )}
              </button>
            ))}
          </div>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 bg-gray-800/50 hover:bg-gray-700/50 text-gray-300 px-4 py-2 rounded-lg transition-all duration-200 disabled:opacity-50"
          >
            <svg
              className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {activeTab === 'nfts' && (
        <div className="bg-gray-900/50 backdrop-blur-lg p-6 rounded-lg border border-gray-700/50">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-white">My NFTs</h2>
            <div className="flex gap-4">
              <button
                onClick={() => mintNFT('https://example.com/nft-metadata.json')}
                disabled={loading}
                className="bg-gradient-to-r from-green-600 to-green-500 text-white px-4 py-2 rounded-lg hover:from-green-500 hover:to-green-400 disabled:opacity-50 shadow-lg shadow-green-500/20 transition-all duration-300"
              >
                {loading ? 'Processing...' : 'Mint NFT'}
              </button>
            </div>
          </div>

          {nfts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {nfts.map((nft, index) => (
                <div key={index} className="bg-gray-800/50 backdrop-blur-lg rounded-lg border border-gray-700/50 overflow-hidden hover:border-green-500/30 transition-all duration-200">
                  {nft.metadata?.image && (
                    <img
                      src={nft.metadata.image}
                      alt={nft.metadata.name || 'NFT'}
                      className="w-full h-48 object-cover"
                    />
                  )}
                  <div className="p-4 space-y-4">
                    <div>
                      <h3 className="text-lg font-semibold text-white">
                        {nft.metadata?.name || `NFT #${index + 1}`}
                      </h3>
                      {nft.metadata?.description && (
                        <p className="text-sm text-gray-400 mt-1">
                          {nft.metadata.description}
                        </p>
                      )}
                      <p className="text-xs text-gray-500 mt-2 break-all">
                        Token ID: {nft.NFTokenID}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setSelectedNFT(nft);
                          setShowSendModal(true);
                        }}
                        className="flex-1 bg-gradient-to-r from-green-600 to-green-500 text-white px-3 py-2 rounded-lg hover:from-green-500 hover:to-green-400 shadow-lg shadow-green-500/20 transition-all duration-300"
                      >
                        Send
                      </button>
                      <button
                        onClick={() => burnNFT(nft)}
                        className="flex-1 bg-red-500 text-white px-3 py-2 rounded-lg hover:bg-red-600 transition-all duration-300"
                      >
                        Burn
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-400 bg-gray-800/50 rounded-lg">
              {refreshing ? 'Loading NFTs...' : 'No NFTs found'}
            </div>
          )}
        </div>
      )}

      {activeTab === 'offers' && (
        <div className="bg-gray-900/50 backdrop-blur-lg p-6 rounded-lg border border-gray-700/50">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-white">NFT Offers</h2>
          </div>

          {nftOffers.length > 0 ? (
            <div className="space-y-4">
              {nftOffers.map((offer, index) => (
                <div key={index} className="bg-gray-800/50 backdrop-blur-lg rounded-lg border border-gray-700/50 p-4 flex justify-between items-center">
                  <div>
                    <p className="text-sm text-gray-400">
                      From: <XRPScanLink type="address" value={offer.owner} network={network} />
                    </p>
                    <p className="text-sm text-gray-400">
                      NFT ID: {offer.nft_id}
                    </p>
                    {offer.metadata?.name && (
                      <p className="text-sm text-gray-400">
                        Name: {offer.metadata.name}
                      </p>
                    )}
                    <p className="text-sm text-gray-400">
                      Amount: {offer.amount} XRP
                    </p>
                  </div>
                  <button
                    onClick={() => acceptNFTOffer(offer)}
                    className="bg-gradient-to-r from-green-600 to-green-500 text-white px-4 py-2 rounded-lg hover:from-green-500 hover:to-green-400 shadow-lg shadow-green-500/20 transition-all duration-300"
                  >
                    Accept Offer
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-400 bg-gray-800/50 rounded-lg">
              No offers found
            </div>
          )}
        </div>
      )}

      {activeTab === 'incoming' && (
        <div className="bg-gray-900/50 backdrop-blur-lg p-6 rounded-lg border border-gray-700/50">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-white">Incoming NFTs</h2>
          </div>

          {incomingNFTs.length > 0 ? (
            <div className="space-y-4">
              {incomingNFTs.map((offer, index) => (
                <div key={index} className="bg-gray-800/50 backdrop-blur-lg rounded-lg border border-gray-700/50 p-4 flex justify-between items-center">
                  <div>
                    <p className="text-sm text-gray-400">
                      From: <XRPScanLink type="address" value={offer.owner} network={network} />
                    </p>
                    <p className="text-sm text-gray-400">
                      NFT ID: {offer.nft_id}
                    </p>
                    {offer.metadata?.name && (
                      <p className="text-sm text-gray-400">
                        Name: {offer.metadata.name}
                      </p>
                    )}
                    {offer.amount && (
                      <p className="text-sm text-gray-400">
                        Amount: {offer.amount} XRP
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => acceptNFTOffer(offer)}
                    className="bg-gradient-to-r from-green-600 to-green-500 text-white px-4 py-2 rounded-lg hover:from-green-500 hover:to-green-400 shadow-lg shadow-green-500/20 transition-all duration-300"
                  >
                    Accept Transfer
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-400 bg-gray-800/50 rounded-lg">
              No incoming NFTs found
            </div>
          )}
        </div>
      )}

      {activeTab === 'outgoing' && (
        <div className="bg-gray-900/50 backdrop-blur-lg p-6 rounded-lg border border-gray-700/50">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-white">Outgoing NFT Transfers</h2>
          </div>

          {outgoingNFTs.length > 0 ? (
            <div className="space-y-4">
              {outgoingNFTs.map((offer, index) => (
                <div key={index} className="bg-gray-800/50 backdrop-blur-lg rounded-lg border border-gray-700/50 p-4 flex justify-between items-center">
                  <div>
                    <p className="text-sm text-gray-400">
                      To: <XRPScanLink type="address" value={offer.destination} network={network} />
                    </p>
                    <p className="text-sm text-gray-400">
                      NFT ID: {offer.nft_id}
                    </p>
                    {offer.metadata?.name && (
                      <p className="text-sm text-gray-400">
                        Name: {offer.metadata.name}
                      </p>
                    )}
                    {offer.amount && offer.amount !== "0" && (
                      <p className="text-sm text-gray-400">
                        Amount: {offer.amount} XRP
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => cancelNFTOffer(offer)}
                    className="bg-red-500 text-white px-4 py-2 rounded-lg hover:bg-red-600 transition-all duration-300"
                  >
                    Cancel Transfer
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-400 bg-gray-800/50 rounded-lg">
              No outgoing NFT transfers found
            </div>
          )}
        </div>
      )}

      {showSendModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-gray-900/90 rounded-lg p-6 max-w-md w-full mx-4 border border-gray-700/50">
            <h3 className="text-lg font-semibold text-white mb-4">Send NFT</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300">
                  Recipient Address
                </label>
                <input
                  type="text"
                  value={recipientAddress}
                  onChange={(e) => setRecipientAddress(e.target.value)}
                  className="mt-1 block w-full rounded-lg bg-gray-800 border-gray-700 text-white focus:ring-green-500 focus:border-green-500"
                  placeholder="Enter recipient's XRP address"
                />
              </div>
              <div className="flex justify-end gap-4">
                <button
                  onClick={() => {
                    setShowSendModal(false);
                    setSelectedNFT(null);
                    setRecipientAddress('');
                  }}
                  className="px-4 py-2 text-gray-400 hover:text-gray-300 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={sendNFT}
                  disabled={loading || !recipientAddress}
                  className="bg-gradient-to-r from-green-600 to-green-500 text-white px-4 py-2 rounded-lg hover:from-green-500 hover:to-green-400 disabled:opacity-50 shadow-lg shadow-green-500/20 transition-all duration-300"
                >
                  {loading ? 'Sending...' : 'Send NFT'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}