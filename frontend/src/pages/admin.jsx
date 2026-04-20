import { useState, useContext } from "react";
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
  const { account, connectWallet, mintCertificateOnChain } = useContext(Web3Context) || {};
  const [form, setForm] = useState({ studentId: "", fullName: "", degree: "", major: "", graduationYear: "", gpa: "" });
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState(null);
  const [txHash, setTxHash] = useState("");
  const [certHash, setCertHash] = useState("");
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);

  const addLog = (msg, type = "info") =>
    setLogs((prev) => [{ id: Date.now(), msg, time: new Date().toLocaleTimeString(), type }, ...prev]);

  const handleChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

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
      const tx = await mintCertificateOnChain(generated, form.studentId, form.fullName, form.major, ipfsHash);
      await tx.wait();

      setTxHash(tx.hash);
      addLog(`Thành công! TX: ${tx.hash.slice(0, 20)}...`, "success");
      setStatus("success");
      setLoading(false);
    } catch (err) {
      addLog("Lỗi: " + (err.message || "Không xác định"), "error");
      setStatus("error");
      setLoading(false);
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

  return (
    <>
      <style>{`
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { background: #0f0f1a; color: #e0e0e0; font-family: 'Segoe UI', sans-serif; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        input:focus { border-color: #6366f1 !important; }
        input::placeholder { color: #444; }
      `}</style>
      <div style={s.page}>
        {/* Navbar */}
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
            {/* Form */}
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
                    <input name={name} value={form[name]} onChange={handleChange} placeholder={placeholder} style={s.input} />
                  </div>
                ))}
              </div>

              <div style={{ marginTop: 20 }}>
                <label style={s.label}>Tệp đính kèm (PDF / Ảnh)</label>
                <label style={s.fileLabel}>
                  <input type="file" accept=".pdf,image/*" onChange={(e) => setFile(e.target.files[0] || null)} style={{ display: "none" }} />
                  <span style={s.fileBtn}>Chọn tệp</span>
                  <span style={{ fontSize: 13, color: "#555" }}>{file ? file.name : "Chưa chọn tệp"}</span>
                </label>
              </div>

              <div style={s.actions}>
                <button style={s.resetBtn} onClick={handleReset}>Làm mới</button>
                <button style={{ ...s.mintBtn, opacity: loading ? 0.7 : 1 }} onClick={handleSubmit} disabled={loading}>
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
                <div style={{ ...s.banner, ...s.bannerError }}>Có lỗi xảy ra. Kiểm tra log bên phải.</div>
              )}
            </div>

            {/* Log Panel */}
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
                    <div key={log.id} style={{
                      ...s.logItem,
                      borderLeftColor: log.type === "success" ? "#22c55e" : log.type === "error" ? "#ef4444" : "#6366f1",
                      animation: "fadeIn 0.3s ease",
                    }}>
                      <span style={s.logTime}>{log.time}</span>
                      <span style={{ fontSize: 13, color: log.type === "success" ? "#86efac" : log.type === "error" ? "#fca5a5" : "#c0c0e0" }}>{log.msg}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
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
  container: { maxWidth: 960, margin: "0 auto", padding: "32px 20px" },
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
};
