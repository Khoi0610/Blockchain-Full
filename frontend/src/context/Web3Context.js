import React, { createContext, useState } from "react";
import { ethers } from "ethers";
import contractABI from "../utils/abi.json"; // Goi file ABI

export const Web3Context = createContext();

// Dia chi Smart Contract da deploy len Sepolia
const CONTRACT_ADDRESS = "0x308c05c3Af358c16259A39424c66d9D9f22e3355";

export const Web3Provider = ({ children }) => {
  const [currentAccount, setCurrentAccount] = useState("");

  // Ham goi Smart Contract - tra ve instance contract de tuong tac
  const getEthereumContract = async () => {
    if (!window.ethereum) {
      alert("Vui long cai dat MetaMask!");
      return null;
    }
    // Ket noi voi MetaMask qua BrowserProvider (Ethers v6)
    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    // Tao instance contract tu address + ABI + signer
    return new ethers.Contract(CONTRACT_ADDRESS, contractABI.abi, signer);
  };

  // Ham ket noi vi MetaMask
  const connectWallet = async () => {
    try {
      if (!window.ethereum) return alert("Vui long cai MetaMask.");
      // Yeu cau nguoi dung cho phep ket noi vi
      const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
      // Luu dia chi vi vao state
      setCurrentAccount(accounts[0]);
    } catch (error) {
      console.error(error);
    }
  };

  // Ham Tra cuu (Verify) - bat ky ai cung co the goi
  const verifyCertificateOnChain = async (hash) => {
    try {
      const contract = await getEthereumContract();
      if (!contract) return null;
      // Goi ham verifyCertificate tren Smart Contract
      // Tra ve: [studentId, studentName, major, ipfsHash, issueDate, isValid]
      const result = await contract.verifyCertificate(hash);
      return result;
    } catch (error) {
      console.error("Loi tra cuu:", error);
      throw error;
    }
  };

  // Ham Cap bang (Mint) - chi Admin moi duoc goi
  const mintCertificateOnChain = async (certHash, studentId, studentName, major, ipfsHash) => {
    try {
      const contract = await getEthereumContract();
      if (!contract) return null;
      // Truyen du 5 tham so theo dung thu tu trong file .sol
      const tx = await contract.mintCertificate(
        certHash,
        studentId,
        studentName,
        major,
        ipfsHash
      );
      // Tra ve transaction de frontend co the goi tx.wait() cho xac nhan
      return tx;
    } catch (error) {
      console.error("Loi mint:", error);
      throw error;
    }
  };

  return (
    // Cung cap cac ham va state cho toan bo ung dung
    <Web3Context.Provider value={{
      account: currentAccount,       // Dia chi vi dang ket noi
      connectWallet,                 // Ham ket noi MetaMask
      verifyCertificateOnChain,      // Ham tra cuu chung chi
      mintCertificateOnChain,        // Ham cap bang len blockchain
    }}>
      {children}
    </Web3Context.Provider>
  );
};