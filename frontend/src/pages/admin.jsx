import { useState, useContext, useEffect } from "react";
import { Web3Context } from "../context/Web3Context";

const uploadToIPFS = async (data) => {
  await new Promise((r) => setTimeout(r, 800));
  return "QmExample" + Math.random().toString(36).slice(2, 8);
};

const hashData = (data) => {
  let hash = 0;
  const str = JSON.stringify(data);
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return "0x" + Math.abs(hash).toString(16).padStart(64, "0");
};

export default function AdminPage() {
  const { account, connectWallet, mintCertificateOnChain, revokeCertificateOnChain } =
    useContext(Web3Context) || {};

  const [form, setForm] = useState({
    studentId: "", fullName: "", degree: "", major: "", graduationYear: "", gpa: "",
  });
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState(null);
  const [txHash, setTxHash] = useState("");
  const [certHash, setCertHash] = useState("");
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);

  // ── Revoke modal state ──
  const [revokeTarget, setRevokeTarget] = useState(null); // item đang chọn để revoke
  const [revokeReason, setRevokeReason] = useState("");
  const [revokeLoading, setRevokeLoading] = useState(false);
  const [revokeSearch, setRevokeSearch] = useState("");   // tìm theo certHash hoặc mã SV

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem("mintHistory") || "[]");
    setHistory(saved);
  }, []);

  const saveHistory = (newEntry) => {
    const saved = JSON.parse(localStorage.getItem("mintHistory") || "[]");
    const updated = [newEntry, ...saved];
    localStorage.setItem("mintHistory", JSON.stringify(updated));
    setHistory(updated);
  };

  const clearHistory = () => {
    localStorage.removeItem("mintHistory");
    setHistory([]);
  };

  const updateHistoryItem = (certHash, patch) => {
    const saved = JSON.parse(localStorage.getItem("mintHistory") || "[]");
    const updated = saved.map((item) =>
      item.certHash === certHash ? { ...item, ...patch } : item
    );
    localStorage.setItem("mintHistory", JSON.stringify(updated));
    setHistory(updated);
  };

  const addLog = (msg, type = "info") =>
    setLogs((prev) => [
      { id: Date.now(), msg, time: new Date().toLocaleTimeString(), type },
      ...prev,
    ]);

  const handleChange = (e) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  // ──────────── MINT ────────────
  const handleSubmit = async () => {
    const required = ["studentId", "fullName", "degree", "major", "graduationYear"];
    if (required.some((k) => !form[k].trim())) {
      addLog("Vui lòng điền đầy đủ thông tin bắt buộc.", "error");
      return;
    }
    if (!account) {
      addLog("Vui lòng kết nối ví MetaMask trước.", "error");
      return;
    }
    try {
      setStatus("loading");
      setLoading(true);
      setTxHash("");
      setCertHash("");

      addLog("Đang tải tệp lên IPFS...", "info");
      const ipfsHash = await uploadToIPFS({ ...form, file: file?.name });
      addLog(`IPFS Hash: ${ipfsHash}`, "success");

      addLog("Đang tạo mã băm chứng chỉ...", "info");
      const generated = hashData({ ...form, ipfsHash });
      setCertHash(generated);
      addLog(`Mã băm: ${generated.slice(0, 20)}...`, "success");

      addLog("Đang ghi lên Blockchain Sepolia...", "info");
      const tx = await mintCertificateOnChain(
        generated, form.studentId, form.fullName, form.major, ipfsHash
      );
      await tx.wait();

      setTxHash(tx.hash);
      addLog(`Thành công! TX: ${tx.hash.slice(0, 20)}...`, "success");
      setStatus("success");
      setLoading(false);

      saveHistory({
        studentId: form.studentId,
        fullName: form.fullName,
        major: form.major,
        graduationYear: form.graduationYear,
        certHash: generated,
        txHash: tx.hash,
        mintedAt: new Date().toLocaleString("vi-VN"),
        revoked: false,
        revokedAt: null,
        revokeReason: null,
        revokeTxHash: null,
      });
    } catch (err) {
      addLog("Lỗi: " + (err.message || "Không xác định"), "error");
      setStatus("error");
      setLoading(false);
    }
  };

  // ──────────── REVOKE ────────────
  const openRevoke = (item) => {
    setRevokeTarget(item);
    setRevokeReason("");
  };

  const closeRevoke = () => {
    setRevokeTarget(null);
    setRevokeReason("");
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    if (!account) {
      addLog("Vui lòng kết nối ví MetaMask trước.", "error");
      return;
    }
    if (!revokeReason.trim()) {
      addLog("Vui lòng nhập lý do thu hồi.", "error");
      return;
    }

    try {
      setRevokeLoading(true);
      addLog(`Đang thu hồi chứng chỉ của ${revokeTarget.fullName}...`, "info");

      // Gọi smart contract revoke
      const tx = await revokeCertificateOnChain(revokeTarget.certHash, revokeReason);
      await tx.wait();

      addLog(`Thu hồi thành công! TX: ${tx.hash.slice(0, 20)}...`, "success");

      // Cập nhật localStorage + state
      updateHistoryItem(revokeTarget.certHash, {
        revoked: true,
        revokedAt: new Date().toLocaleString("vi-VN"),
        revokeReason: revokeReason.trim(),
        revokeTxHash: tx.hash,
      });

      closeRevoke();
    } catch (err) {
      addLog("Lỗi revoke: " + (err.message || "Không xác định"), "error");
    } finally {
      setRevokeLoading(false);
    }
  };

  const handleReset = () => {
    setForm({ studentId: "", fullName: "", degree: "", major: "", graduationYear: "", gpa: "" });
    setFile(null);
    setStatus(null);
    setTxHash("");
    setCertHash("");
    setLogs([]);
    setLoading(false);
  };

  // ── Lọc lịch sử theo certHash hoặc mã SV ──
  const filteredHistory = history.filter((item) => {
    if (!revokeSearch.trim()) return true;
    const q = revokeSearch.toLowerCase();
    return (
      item.certHash?.toLowerCase().includes(q) ||
      item.studentId?.toLowerCase().includes(q) ||
      item.fullName?.toLowerCase().includes(q)
    );
  });

  return (
    <>
      <style>{`
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { background: #0f0f1a; color: #e0e0e0; font-family: 'Segoe UI', sans-serif; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes modalIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
        input:focus { border-color: #6366f1 !important; outline: none; }
        input::placeholder { color: #444; }
        textarea:focus { border-color: #6366f1 !important; outline: none; }
        .hist-row:hover { background: rgba(99,102,241,0.08) !important; }
        .revoke-btn:hover { background: rgba(239,68,68,0.25) !important; }
      `}</style>

      <div style={s.page}>
        {/* ── Navbar ── */}
        <nav style={s.nav}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 22 }}>🎓</span>
            <span style={s.navTitle}>CertChain</span>
            <span style={s.navTag}>Admin</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <a href="/" style={s.navLink}>← Trang tra cứu</a>
            {account ? (
              <div style={s.walletBadge}>
                <div style={s.walletDot} />
                {account.slice(0, 6)}...{account.slice(-4)}
              </div>
            ) : (
              <button style={s.connectBtn} onClick={connectWallet}>Kết nối Ví</button>
            )}
          </div>
        </nav>

        <div style={s.container}>
          <div style={s.pageHeader}>
            <h1 style={s.pageTitle}>Quản lý Chứng chỉ</h1>
            <p style={s.pageSub}>Cấp phát & ghi nhận chứng chỉ lên Blockchain Sepolia</p>
          </div>

          <div style={s.body}>
            {/* ── Form Mint ── */}
            <div style={s.card}>
              <div style={s.cardHeader}>
                <span style={s.cardIcon}>📋</span>
                <h2 style={s.cardTitle}>Thông tin Sinh viên</h2>
              </div>
              <div style={s.grid}>
                {[
                  { label: "Mã sinh viên *", name: "studentId", placeholder: "VD: SV2024001" },
                  { label: "Họ và tên *", name: "fullName", placeholder: "Nguyễn Văn A" },
                  { label: "Bằng cấp *", name: "degree", placeholder: "Cử nhân / Thạc sĩ..." },
                  { label: "Ngành học *", name: "major", placeholder: "Công nghệ Thông tin" },
                  { label: "Năm tốt nghiệp *", name: "graduationYear", placeholder: "2024" },
                  { label: "GPA", name: "gpa", placeholder: "3.5 / 4.0" },
                ].map(({ label, name, placeholder }) => (
                  <div key={name} style={s.field}>
                    <label style={s.label}>{label}</label>
                    <input
                      name={name}
                      value={form[name]}
                      onChange={handleChange}
                      placeholder={placeholder}
                      style={s.input}
                    />
                  </div>
                ))}
              </div>

              <div style={{ marginTop: 20 }}>
                <label style={s.label}>Tệp đính kèm (PDF / Ảnh)</label>
                <label style={s.fileLabel}>
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    onChange={(e) => setFile(e.target.files[0] || null)}
                    style={{ display: "none" }}
                  />
                  <span style={s.fileBtn}>Chọn tệp</span>
                  <span style={{ fontSize: 13, color: "#555" }}>
                    {file ? file.name : "Chưa chọn tệp"}
                  </span>
                </label>
              </div>

              <div style={s.actions}>
                <button style={s.resetBtn} onClick={handleReset}>Làm mới</button>
                <button
                  style={{ ...s.mintBtn, opacity: loading ? 0.7 : 1 }}
                  onClick={handleSubmit}
                  disabled={loading}
                >
                  {loading ? "⏳ Đang xử lý..." : "🚀 Mint lên Blockchain"}
                </button>
              </div>

              {status === "success" && (
                <div style={{ ...s.banner, ...s.bannerSuccess, animation: "fadeIn 0.4s ease" }}>
                  <div style={{ fontWeight: 700, marginBottom: 8 }}>🎓 Cấp chứng chỉ thành công!</div>
                  {certHash && (
                    <div style={s.hashBox}>
                      <div style={s.hashLabel}>Mã băm chứng chỉ (dùng để tra cứu)</div>
                      <div style={s.hashRow}>
                        <code style={s.hashVal}>{certHash}</code>
                        <button style={s.copyBtn} onClick={() => navigator.clipboard.writeText(certHash)}>Copy</button>
                      </div>
                    </div>
                  )}
                  {txHash && (
                    <div style={s.hashBox}>
                      <div style={s.hashLabel}>TX Hash</div>
                      <div style={s.hashRow}>
                        <code style={s.hashVal}>{txHash}</code>
                        <button style={s.copyBtn} onClick={() => navigator.clipboard.writeText(txHash)}>Copy</button>
                      </div>
                    </div>
                  )}
                </div>
              )}
              {status === "error" && (
                <div style={{ ...s.banner, ...s.bannerError }}>
                  Có lỗi xảy ra. Kiểm tra log bên phải.
                </div>
              )}
            </div>

            {/* ── Log Panel ── */}
            <div style={s.logPanel}>
              <div style={s.cardHeader}>
                <span style={s.cardIcon}>📟</span>
                <h2 style={{ ...s.cardTitle, color: "#e0e0e0" }}>Nhật ký xử lý</h2>
              </div>
              {logs.length === 0 ? (
                <p style={{ color: "#444", fontSize: 13, marginTop: 8 }}>Chưa có hoạt động nào.</p>
              ) : (
                <div style={s.logList}>
                  {logs.map((log) => (
                    <div
                      key={log.id}
                      style={{
                        ...s.logItem,
                        borderLeftColor:
                          log.type === "success" ? "#22c55e"
                          : log.type === "error" ? "#ef4444"
                          : "#6366f1",
                        animation: "fadeIn 0.3s ease",
                      }}
                    >
                      <span style={s.logTime}>{log.time}</span>
                      <span style={{
                        fontSize: 13,
                        color:
                          log.type === "success" ? "#86efac"
                          : log.type === "error" ? "#fca5a5"
                          : "#c0c0e0",
                      }}>
                        {log.msg}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ──────────── LỊCH SỬ + REVOKE ──────────── */}
          <div style={s.historySection}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 18 }}>📜</span>
                <h2 style={s.cardTitle}>Lịch sử cấp chứng chỉ</h2>
                <span style={s.badge}>{history.length}</span>
                <span style={{ ...s.badge, background: "rgba(239,68,68,0.15)", color: "#ef4444" }}>
                  {history.filter((i) => i.revoked).length} đã thu hồi
                </span>
              </div>
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                {/* Thanh tìm kiếm */}
                <input
                  value={revokeSearch}
                  onChange={(e) => setRevokeSearch(e.target.value)}
                  placeholder="Tìm theo tên, mã SV, certHash..."
                  style={{ ...s.input, width: 260, padding: "7px 12px", fontSize: 13 }}
                />
                {history.length > 0 && (
                  <button style={s.clearBtn} onClick={clearHistory}>Xóa lịch sử</button>
                )}
              </div>
            </div>

            {filteredHistory.length === 0 ? (
              <div style={s.emptyHistory}>
                <div style={{ fontSize: 32, marginBottom: 8, opacity: 0.3 }}>📭</div>
                <p style={{ color: "#444", fontSize: 13 }}>
                  {history.length === 0 ? "Chưa có chứng chỉ nào được cấp phát." : "Không tìm thấy kết quả."}
                </p>
              </div>
            ) : (
              <div style={s.tableWrap}>
                <table style={s.table}>
                  <thead>
                    <tr>
                      {["#", "Họ và tên", "Mã SV", "Ngành học", "Năm", "Ngày cấp", "Mã băm", "TX Hash", "Trạng thái", "Hành động"].map((h) => (
                        <th key={h} style={s.th}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredHistory.map((item, idx) => (
                      <tr
                        key={idx}
                        className="hist-row"
                        style={{
                          background: idx % 2 === 0 ? "#16162a" : "#1a1a30",
                          opacity: item.revoked ? 0.65 : 1,
                        }}
                      >
                        <td style={s.td}>{history.length - history.indexOf(item)}</td>
                        <td style={{ ...s.td, fontWeight: 600, color: item.revoked ? "#888" : "#e0e0e0" }}>
                          {item.fullName}
                        </td>
                        <td style={s.td}>{item.studentId}</td>
                        <td style={s.td}>{item.major}</td>
                        <td style={s.td}>{item.graduationYear}</td>
                        <td style={s.td}>{item.mintedAt}</td>
                        <td style={s.td}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <code style={s.hashShort}>{item.certHash?.slice(0, 10)}...</code>
                            <button style={s.copyBtnSm} onClick={() => navigator.clipboard.writeText(item.certHash)}>Copy</button>
                          </div>
                        </td>
                        <td style={s.td}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <code style={s.hashShort}>{item.txHash?.slice(0, 10)}...</code>
                            <a
                              href={`https://sepolia.etherscan.io/tx/${item.txHash}`}
                              target="_blank"
                              rel="noreferrer"
                              style={s.etherscanBtn}
                            >
                              View
                            </a>
                          </div>
                        </td>

                        {/* Trạng thái */}
                        <td style={s.td}>
                          {item.revoked ? (
                            <div>
                              <span style={s.revokedBadge}> Đã thu hồi</span>
                              <div style={{ fontSize: 11, color: "#888", marginTop: 3 }}>
                                {item.revokedAt}
                              </div>
                              {item.revokeReason && (
                                <div style={{ fontSize: 11, color: "#ef4444", marginTop: 2, maxWidth: 160 }}>
                                  Lý do: {item.revokeReason}
                                </div>
                              )}
                              {item.revokeTxHash && (
                                <a
                                  href={`https://sepolia.etherscan.io/tx/${item.revokeTxHash}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  style={{ ...s.etherscanBtn, display: "inline-block", marginTop: 4 }}
                                >
                                  Revoke TX
                                </a>
                              )}
                            </div>
                          ) : (
                            <span style={s.activeBadge}>✅ Hợp lệ</span>
                          )}
                        </td>

                        {/* Hành động */}
                        <td style={s.td}>
                          {item.revoked ? (
                            <span style={{ fontSize: 12, color: "#555" }}>—</span>
                          ) : (
                            <button
                              className="revoke-btn"
                              style={s.revokeActionBtn}
                              onClick={() => openRevoke(item)}
                            >
                               Thu hồi
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ──────────── REVOKE MODAL ──────────── */}
      {revokeTarget && (
        <div style={s.modalOverlay} onClick={closeRevoke}>
          <div style={s.modalBox} onClick={(e) => e.stopPropagation()}>
            <div style={s.modalHeader}>
              <span style={{ fontSize: 20 }}>🚫</span>
              <h3 style={s.modalTitle}>Thu hồi chứng chỉ</h3>
            </div>

            <div style={s.modalInfo}>
              <div style={s.modalInfoRow}>
                <span style={s.modalInfoLabel}>Sinh viên</span>
                <span style={s.modalInfoVal}>{revokeTarget.fullName}</span>
              </div>
              <div style={s.modalInfoRow}>
                <span style={s.modalInfoLabel}>Mã SV</span>
                <span style={s.modalInfoVal}>{revokeTarget.studentId}</span>
              </div>
              <div style={s.modalInfoRow}>
                <span style={s.modalInfoLabel}>Ngành</span>
                <span style={s.modalInfoVal}>{revokeTarget.major}</span>
              </div>
              <div style={s.modalInfoRow}>
                <span style={s.modalInfoLabel}>CertHash</span>
                <code style={{ ...s.hashShort, fontSize: 11 }}>
                  {revokeTarget.certHash?.slice(0, 20)}...
                </code>
              </div>
            </div>

            <div style={{ marginTop: 16 }}>
              <label style={{ ...s.label, marginBottom: 8, display: "block" }}>
                Lý do thu hồi <span style={{ color: "#ef4444" }}>*</span>
              </label>
              <textarea
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                placeholder="VD: Phát hiện gian lận trong hồ sơ xét tốt nghiệp..."
                rows={3}
                style={s.textarea}
              />
            </div>

            <div style={s.modalWarning}>
              ⚠️ Hành động này sẽ ghi lên Blockchain và <strong>không thể hoàn tác</strong>.
            </div>

            <div style={s.modalActions}>
              <button style={s.cancelBtn} onClick={closeRevoke} disabled={revokeLoading}>
                Hủy
              </button>
              <button
                style={{ ...s.confirmRevokeBtn, opacity: revokeLoading ? 0.7 : 1 }}
                onClick={handleRevoke}
                disabled={revokeLoading}
              >
                {revokeLoading ? "⏳ Đang xử lý..." : " Xác nhận Thu hồi"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const s = {
  page: { minHeight: "100vh", background: "#0f0f1a" },
  nav: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 40px", borderBottom: "1px solid #1e1e2e", background: "rgba(15,15,26,0.9)", backdropFilter: "blur(10px)", position: "sticky", top: 0, zIndex: 10 },
  navTitle: { fontSize: 18, fontWeight: 700, color: "#fff" },
  navTag: { background: "rgba(99,102,241,0.2)", color: "#818cf8", fontSize: 11, padding: "2px 8px", borderRadius: 10, fontWeight: 600 },
  navLink: { color: "#6366f1", fontSize: 14, textDecoration: "none" },
  walletBadge: { display: "flex", alignItems: "center", gap: 6, background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.3)", color: "#22c55e", padding: "6px 14px", borderRadius: 20, fontSize: 13, fontWeight: 500 },
  walletDot: { width: 8, height: 8, borderRadius: "50%", background: "#22c55e" },
  connectBtn: { padding: "8px 18px", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 600, fontSize: 14 },
  container: { maxWidth: 1100, margin: "0 auto", padding: "32px 20px" },
  pageHeader: { marginBottom: 28 },
  pageTitle: { fontSize: 28, fontWeight: 800, color: "#fff", marginBottom: 6 },
  pageSub: { fontSize: 14, color: "#666" },
  body: { display: "grid", gridTemplateColumns: "1fr 300px", gap: 20 },
  card: { background: "#16162a", border: "1px solid #2a2a4a", borderRadius: 16, padding: 24 },
  cardHeader: { display: "flex", alignItems: "center", gap: 10, marginBottom: 20 },
  cardIcon: { fontSize: 18 },
  cardTitle: { fontSize: 16, fontWeight: 700, color: "#fff" },
  grid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px 20px" },
  field: { display: "flex", flexDirection: "column", gap: 6 },
  label: { fontSize: 13, color: "#888", fontWeight: 500 },
  input: { padding: "10px 14px", background: "#0f0f1a", border: "1px solid #2a2a4a", borderRadius: 8, fontSize: 14, color: "#e0e0e0", outline: "none", transition: "border 0.2s" },
  fileLabel: { display: "flex", alignItems: "center", gap: 12, marginTop: 6 },
  fileBtn: { padding: "7px 16px", border: "1px solid #2a2a4a", borderRadius: 8, cursor: "pointer", fontSize: 13, background: "#0f0f1a", color: "#888" },
  actions: { display: "flex", justifyContent: "flex-end", gap: 12, marginTop: 22 },
  resetBtn: { padding: "10px 20px", background: "transparent", border: "1px solid #2a2a4a", borderRadius: 8, cursor: "pointer", fontSize: 14, color: "#888" },
  mintBtn: { padding: "10px 24px", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "#fff", border: "none", borderRadius: 8, fontWeight: 700, fontSize: 14, cursor: "pointer" },
  banner: { marginTop: 16, padding: "16px", borderRadius: 10, fontSize: 14 },
  bannerSuccess: { background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.3)", color: "#22c55e" },
  bannerError: { background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", color: "#ef4444" },
  hashBox: { marginTop: 10 },
  hashLabel: { fontSize: 12, color: "#86efac", marginBottom: 6, fontWeight: 600 },
  hashRow: { display: "flex", gap: 8, alignItems: "center" },
  hashVal: { flex: 1, fontSize: 11, fontFamily: "monospace", color: "#22c55e", background: "rgba(0,0,0,0.3)", padding: "6px 10px", borderRadius: 6, wordBreak: "break-all" },
  copyBtn: { padding: "6px 10px", background: "#6366f1", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, whiteSpace: "nowrap" },
  logPanel: { background: "#16162a", border: "1px solid #2a2a4a", borderRadius: 16, padding: 20 },
  logList: { display: "flex", flexDirection: "column", gap: 8, marginTop: 8 },
  logItem: { padding: "8px 12px", background: "rgba(255,255,255,0.03)", borderRadius: 6, borderLeft: "3px solid #6366f1", display: "flex", flexDirection: "column", gap: 2 },
  logTime: { fontSize: 11, color: "#444" },
  // History
  historySection: { marginTop: 32, background: "#16162a", border: "1px solid #2a2a4a", borderRadius: 16, padding: 24 },
  badge: { background: "rgba(99,102,241,0.2)", color: "#818cf8", fontSize: 12, padding: "2px 8px", borderRadius: 10, fontWeight: 600 },
  clearBtn: { padding: "6px 14px", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", color: "#ef4444", borderRadius: 8, cursor: "pointer", fontSize: 12 },
  emptyHistory: { textAlign: "center", padding: "40px 0" },
  tableWrap: { overflowX: "auto" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
  th: { padding: "10px 14px", textAlign: "left", color: "#888", fontWeight: 600, fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5, borderBottom: "1px solid #2a2a4a" },
  td: { padding: "10px 14px", color: "#aaa", borderBottom: "1px solid #1e1e2e", verticalAlign: "middle" },
  hashShort: { fontFamily: "monospace", fontSize: 12, color: "#818cf8" },
  copyBtnSm: { padding: "3px 8px", background: "#6366f1", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 11 },
  etherscanBtn: { padding: "3px 8px", background: "rgba(34,197,94,0.15)", color: "#22c55e", border: "1px solid rgba(34,197,94,0.3)", borderRadius: 4, cursor: "pointer", fontSize: 11, textDecoration: "none" },
  activeBadge: { background: "rgba(34,197,94,0.12)", color: "#22c55e", border: "1px solid rgba(34,197,94,0.25)", padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" },
  revokedBadge: { background: "rgba(239,68,68,0.12)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.25)", padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" },
  revokeActionBtn: { padding: "5px 12px", background: "rgba(239,68,68,0.12)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.3)", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 600, transition: "background 0.2s" },
  // Modal
  modalOverlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", backdropFilter: "blur(4px)", zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 },
  modalBox: { background: "#16162a", border: "1px solid #2a2a4a", borderRadius: 16, padding: 28, width: "100%", maxWidth: 480, animation: "modalIn 0.25s ease" },
  modalHeader: { display: "flex", alignItems: "center", gap: 10, marginBottom: 20 },
  modalTitle: { fontSize: 18, fontWeight: 700, color: "#fff" },
  modalInfo: { background: "#0f0f1a", borderRadius: 10, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 10 },
  modalInfoRow: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  modalInfoLabel: { fontSize: 12, color: "#666" },
  modalInfoVal: { fontSize: 13, color: "#e0e0e0", fontWeight: 600 },
  textarea: { width: "100%", padding: "10px 14px", background: "#0f0f1a", border: "1px solid #2a2a4a", borderRadius: 8, fontSize: 13, color: "#e0e0e0", resize: "vertical", fontFamily: "inherit", outline: "none" },
  modalWarning: { marginTop: 14, padding: "10px 14px", background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: 8, fontSize: 12, color: "#fca5a5" },
  modalActions: { display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 20 },
  cancelBtn: { padding: "10px 20px", background: "transparent", border: "1px solid #2a2a4a", borderRadius: 8, cursor: "pointer", fontSize: 14, color: "#888" },
  confirmRevokeBtn: { padding: "10px 22px", background: "linear-gradient(135deg, #ef4444, #dc2626)", color: "#fff", border: "none", borderRadius: 8, fontWeight: 700, fontSize: 14, cursor: "pointer" },
};
