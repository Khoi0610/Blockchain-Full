import React, { createContext, useState } from "react";
import { ethers } from "ethers";
import contractABI from "../utils/abi.json";

export const Web3Context = createContext();

// Contract Sepolia
const CONTRACT_ADDRESS = "0x308c05c3Af358c16259A39424c66d9D9f22e3355";

export const Web3Provider = ({ children }) => {

  const [currentAccount, setCurrentAccount] = useState("");

  // ================================
  // KET NOI CONTRACT
  // ================================
  const getEthereumContract = async () => {

    if (!window.ethereum) {
      alert("Vui lòng cài MetaMask!");
      return null;
    }

    try {
      const provider = new ethers.BrowserProvider(window.ethereum);

      const signer = await provider.getSigner();

      const contract = new ethers.Contract(
        CONTRACT_ADDRESS,
        contractABI.abi,
        signer
      );

      return contract;

    } catch(error) {
      console.error("Lỗi kết nối contract:", error);
      throw error;
    }
  };


  // ================================
  // CONNECT WALLET
  // ================================
  const connectWallet = async () => {

    try {

      if (!window.ethereum) {
        return alert("Vui lòng cài MetaMask");
      }

      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts"
      });

      setCurrentAccount(accounts[0]);

      console.log("Connected:", accounts[0]);

    } catch(error) {

      console.error("Lỗi kết nối ví:", error);

    }

  };


  // ================================
  // VERIFY CERTIFICATE
  // ================================
  const verifyCertificateOnChain = async (hash) => {

    try {

      const contract = await getEthereumContract();

      if (!contract) return null;

      const result = await contract.verifyCertificate(hash);

      return result;

    } catch(error) {

      console.error("Lỗi verify:", error);

      throw error;

    }

  };


  // ================================
  // MINT CERTIFICATE
  // ================================
  const mintCertificateOnChain = async (
      certHash,
      studentId,
      studentName,
      major,
      ipfsHash
  ) => {

    try {

      const contract = await getEthereumContract();

      if (!contract) return null;

      const tx = await contract.mintCertificate(
        certHash,
        studentId,
        studentName,
        major,
        ipfsHash
      );

      return tx;

    } catch(error) {

      console.error("Lỗi mint:", error);

      throw error;

    }

  };


  // ================================
  // REVOKE CERTIFICATE (MOI THEM)
  // ================================
  const revokeCertificateOnChain = async (certHash) => {

    try {

      const contract = await getEthereumContract();

      if (!contract) return null;

      console.log("Đang revoke:", certHash);

      // Gọi hàm trong Solidity:
      // revokeCertificate(bytes32 _certHash)
      const tx = await contract.revokeCertificate(certHash);

      return tx;

    } catch(error) {

      console.error("Lỗi revoke:", error);

      throw error;

    }

  };


  // ================================
  // CHECK WALLET TU DONG
  // ================================
  React.useEffect(() => {

    const checkWalletConnected = async () => {

      if(!window.ethereum) return;

      try {

        const accounts = await window.ethereum.request({
          method: "eth_accounts"
        });

        if(accounts.length > 0){
          setCurrentAccount(accounts[0]);
        }

      } catch(err) {

        console.error(err);

      }

    };

    checkWalletConnected();

  },[]);



  return (

    <Web3Context.Provider
      value={{
        account: currentAccount,

        connectWallet,

        verifyCertificateOnChain,

        mintCertificateOnChain,

        revokeCertificateOnChain // <-- THEM VAO CONTEXT
      }}
    >

      {children}

    </Web3Context.Provider>

  );

};